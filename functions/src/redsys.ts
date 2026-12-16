/**
 * Redsys payment integration.
 *
 * Two Cloud Functions:
 *
 *   1. `createRedsysPaymentLink` (callable, auth) — given a
 *      `paymentId`, builds a Redsys-compliant POST form with the
 *      `Ds_MerchantParameters` (Base64-encoded JSON), computes the
 *      `Ds_Signature` using HMAC-SHA256 against the
 *      `REDSYS_SECRET_KEY` (kept as a Firebase Secret), and stores
 *      the order/amount/transaction metadata on the payment doc.
 *      Returns the gateway URL + the form fields the frontend must
 *      POST to start the payment.
 *
 *   2. `redsysNotificationWebhook` (public HTTPS endpoint) —
 *      receives the asynchronous notification Redsys sends when a
 *      payment completes (or fails).  It validates the signature
 *      using the same `REDSYS_SECRET_KEY`, parses the
 *      `Ds_MerchantParameters` (Base64-JSON), updates the matching
 *      payment (status, paidAmount, authorization code, response
 *      code), and re-derives the reservation's payment summary if
 *      the payment is linked to a reservation.
 *
 * Required secrets / env vars (configured with
 *   firebase functions:secrets:set <NAME>
 *   firebase functions:config set <NAME>=<VALUE>):
 *   REDSYS_SECRET_KEY      (secret)
 *   REDSYS_MERCHANT_CODE   (env)
 *   REDSYS_TERMINAL        (env)
 *   REDSYS_ENVIRONMENT     (test | live, defaults to test)
 *   REDSYS_CURRENCY        (default 978 = EUR)
 *   REDSYS_TRANSACTION_TYPE (default 0 = authorization)
 *   REDSYS_NOTIFICATION_URL (the public URL of the webhook CF)
 *   REDSYS_URL_OK          (frontend URL to redirect on success)
 *   REDSYS_URL_KO          (frontend URL to redirect on failure)
 *
 * SECURITY:
 *   - The secret key never leaves the Cloud Function runtime.
 *   - The webhook validates the signature BEFORE touching Firestore.
 *   - The webhook is idempotent: re-processing a notification with
 *     the same Ds_Order + Ds_Response is a no-op once the payment
 *     is already `paid`.
 */

import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';
import { defineSecret } from 'firebase-functions/params';
import { FUNCTIONS_REGION } from './global-options';
import { firestore } from './admin-guard';
import { companyConfig } from './company-config';
import { publicBaseUrl, webBaseUrl } from './public-url';
import { paymentConceptI18nKey, paymentConceptText } from './payment-concept';
import {
  appliedPaidAmount,
  chargeAccepted,
  cobroYaAplicado,
  estadoAlEmitirFormulario,
  eurosDeDsAmount,
  isRefundNotification,
  outstandingAmount,
  problemaParaCobrar
} from './redsys-charge-core';
import { createCipheriv, createHmac, randomBytes, timingSafeEqual } from 'crypto';

// ----- Secrets / config -----
const REDSYS_SECRET_KEY = defineSecret('REDSYS_SECRET_KEY');

/**
 * El bot que avisa de que ha entrado dinero.
 *
 * ⚠️ **Declararlo aquí no basta: hay que MONTARLO en la function.** Un secret
 * que existe en Secret Manager y no aparece en el `secrets: [...]` de su
 * callable no llega al runtime, así que `.value()` sale vacío y el código se va
 * por la rama del «no está configurado» — en silencio desde fuera. Es F-12, y
 * va montado en `redsysNotificationWebhook`, que es el único que lo usa.
 *
 * ⚠️ **Y el chat NO es un secreto**: es un identificador, cambia entre
 * entornos y vive en `functions/.env.<proyecto>`, que es donde van las cosas
 * que se pueden enseñar. Esa es además la ventaja que costó descubrir: las
 * variables del `.env` llegan a `process.env` sin declararse en ninguna parte.
 */
const TELEGRAM_BOT_TOKEN = defineSecret('TELEGRAM_BOT_TOKEN');

interface CreateRedsysLinkRequest {
  paymentId: string;
}

interface CreateRedsysLinkResponse {
  paymentUrl?: string;
  formData?: { [key: string]: string };
  reference: string;
}

// ---------------------------------------------------------------------------
// createRedsysPaymentLink — callable
// ---------------------------------------------------------------------------

/**
 * Prepara el pago en Redsys y devuelve el formulario firmado.
 *
 * Compartido por las dos entradas —la del operador, con sesión, y la pública
 * que abre el cliente en su móvil— porque la operación es exactamente la misma
 * y duplicarla sería duplicar la firma, el formato del pedido y la URL del
 * webhook. Tres cosas que ya han estado mal alguna vez.
 */
/**
 * Un pedido nuevo para Redsys.
 *
 * La pasarela exige entre 4 y 12 caracteres con **los cuatro primeros
 * numéricos** y el resto alfanuméricos; un prefijo tipo `VEL…` lo rechaza.
 * Salen exactamente 12: 4 dígitos de la cola del epoch y 32 bits de azar en
 * hexadecimal.
 */
export function newOrder(): string {
  return `${Date.now().toString().slice(-4)}${randomBytes(4).toString('hex').toUpperCase()}`;
}

/**
 * ⚠️ **Aquí vivía `resolveOrder()`, y era la causa del «pedido repetido».**
 *
 * Decidía si reutilizar el pedido mirando `redsys.responseCode`, o sea **si
 * había llegado un aviso del banco**. Y ese centinela es falso: Redsys consume
 * el pedido en cuanto acepta el formulario de `realizarPago`, y hay desenlaces
 * que lo consumen y **no notifican nunca** — un fallo de autenticación 3-D
 * Secure no llega a autorización (medido el 9 de noviembre de 2026 y escrito en
 * `docs/tpv-bbva.md` § 3 bis: «ni un aviso en el webhook y la ficha sin
 * cambiar»), y lo mismo pasa si el cliente abandona la pasarela o si caduca la
 * sesión.
 *
 * En esos casos `responseCode` se quedaba vacío, se volvía a firmar el **mismo**
 * pedido y la pasarela lo rechazaba con `SIS0051`. **Cada reintento, siempre.**
 * Y no se veía en ningún log: el rechazo lo da la pasarela antes de crear la
 * operación, así que no hay aviso al webhook ni línea nuestra — todo el síntoma
 * vive en la pantalla del banco.
 *
 * La regla a partir de aquí: **un pedido nuevo por cada formulario entregado.**
 * Lo que sostiene F-32 —que el aviso encuentre su pago— no es conservar el
 * pedido, es `redsys.issuedOrders` y la búsqueda `array-contains` del webhook.
 *
 * ⚠️ Y por eso `redsys.order` y `redsys.chargedOrder` son campos distintos:
 * aquél es **lo que se está ofreciendo** y rota libremente; éste, **lo que el
 * banco autorizó**, y es el que leen las devoluciones.
 */
async function prepareRedsysCheckout(
  ref: FirebaseFirestore.DocumentReference,
  secret: string
): Promise<CreateRedsysLinkResponse & { payment: any }> {
  const MERCHANT_CODE = process.env.REDSYS_MERCHANT_CODE;
  const TERMINAL = process.env.REDSYS_TERMINAL;
  const ENVIRONMENT = process.env.REDSYS_ENVIRONMENT || 'test';
  const CURRENCY = process.env.REDSYS_CURRENCY || '978';
  const TRANSACTION_TYPE = process.env.REDSYS_TRANSACTION_TYPE || '0';

  if (!MERCHANT_CODE || !TERMINAL || !secret) {
    throw new HttpsError(
      'failed-precondition',
      'Redsys no está configurado. Configura las variables de entorno / secrets.'
    );
  }

  /**
   * El pedido se acuña **FUERA de la transacción**, y a propósito.
   *
   * Firestore reintenta una transacción que choca, y la vuelve a ejecutar
   * entera: acuñándolo dentro, cada reintento quemaría un pedido más. Fuera se
   * acuña una vez y el reintento reutiliza el mismo, que todavía no se ha
   * entregado a nadie.
   */
  const order = newOrder();

  /**
   * ⚠️ **La lectura, la comprobación y la escritura van en UNA transacción.**
   *
   * Antes se leía el pago fuera y se escribía después, y el comentario de aquí
   * solo estrechaba la carrera en vez de cerrarla: se leía `pending`, el
   * webhook escribía `paid` un instante más tarde y esta actualización lo
   * devolvía a `pending` **con el dinero ya cobrado**. Releyendo dentro, esa
   * escritura no llega a salir.
   */
  const payment = await firestore().runTransaction(async tx => {
    const snap = await tx.get(ref);
    const p = snap.exists ? (snap.data() as any) : null;
    if (!p) throw new HttpsError('not-found', 'Pago no encontrado');

    /**
     * ⚠️ **La guarda va aquí dentro y la decide un util puro**, que es el
     * mismo que usa `getPaymentCheckout` para saber qué enseñar. Dos capas,
     * una autoridad: la pantalla esconde el botón y esto se niega a escribir
     * venga la llamada por donde venga.
     */
    const problema = problemaParaCobrar(p);
    if (problema) {
      const claves: Record<string, string> = {
        paid: 'payments.errors.alreadyPaid',
        cancelled: 'payments.errors.chargeCancelled',
        'nothing-due': 'payments.errors.nothingDue'
      };
      throw new HttpsError('failed-precondition', claves[problema]);
    }

    const nuevoEstado = estadoAlEmitirFormulario(p.status);
    tx.update(ref, {
      // Lo que se está OFRECIENDO. Rota con cada formulario entregado.
      'redsys.order': order,
      // Todos los pedidos emitidos para este pago. El webhook busca aquí
      // cuando el del aviso ya no es el vigente, que es lo que convierte una
      // carrera en un cobro registrado y no en un cobro perdido (F-32).
      'redsys.issuedOrders': admin.firestore.FieldValue.arrayUnion(order),
      'redsys.merchantCode': MERCHANT_CODE,
      'redsys.terminal': TERMINAL,
      'redsys.transactionType': TRANSACTION_TYPE,
      'redsys.paymentUrl':
        ENVIRONMENT === 'live'
          ? 'https://sis.redsys.es/sis/realizarPago'
          : 'https://sis-t.redsys.es:25443/sis/realizarPago',
      externalReference: order,
      ...(nuevoEstado ? { status: nuevoEstado } : {}),
      method: 'redsys',
      source: 'redsys',
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    });

    return p;
  });

  /**
   * ⚠️ **Lo PENDIENTE, no el total.** Ver `outstandingAmount`: con el total, un
   * concepto de 50 € del que ya se cobraron 20 € en efectivo generaba un enlace
   * de 50 € y el cliente pagaba 70 € por algo que valía 50.
   *
   * ⚠️ **Y sale del pago leído DENTRO de la transacción**, que es el mismo con
   * el que `getPaymentCheckout` compone lo que enseña. Con dos lecturas
   * distintas, la pantalla podía decir una cifra y el formulario llevar otra —
   * y la que manda es la del formulario, porque es la que se carga.
   */
  const amount = Math.round(outstandingAmount(payment) * 100).toString();

  const paymentUrl =
    ENVIRONMENT === 'live'
      ? 'https://sis.redsys.es/sis/realizarPago'
      : 'https://sis-t.redsys.es:25443/sis/realizarPago';

  /**
   * A dónde vuelve el cliente al terminar.
   *
   * Va a la misma página de pago, que consulta el estado y enseña el resultado.
   * Una ruta aparte por cada desenlace obligaría a mantener dos pantallas para
   * decir «bien» o «mal», y el que manda no es este retorno: es el webhook.
   *
   * Sin `VELTO_PUBLIC_BASE_URL` se quedan vacías, que es lo que hacían siempre:
   * el cliente se queda en la pantalla de Redsys. Funciona, pero es peor.
   */
  const base = (process.env.VELTO_PUBLIC_BASE_URL || '').replace(/\/$/, '');
  const returnUrl = base ? `${base}/pay/${ref.id}` : '';

  const params: { [k: string]: string } = {
    Ds_Merchant_Amount: amount,
    Ds_Merchant_Currency: CURRENCY,
    Ds_Merchant_Order: order,
    Ds_Merchant_MerchantCode: MERCHANT_CODE,
    Ds_Merchant_Terminal: TERMINAL,
    Ds_Merchant_TransactionType: TRANSACTION_TYPE,
    // Gen-2 Cloud Functions URLs are {region}-{project}, not
    // {project}-{region}. Getting this backwards points Redsys at a
    // host that does not resolve, so the payment silently never
    // reaches the webhook.
    // El respaldo usa FUNCTIONS_REGION, no un literal: las functions se
    // movieron a europe-west1 el 28 de agosto de 2026 y este fallback se
    // habría quedado apuntando a us-central1, a un host que ya no resuelve.
    Ds_Merchant_MerchantURL:
      process.env.REDSYS_NOTIFICATION_URL ||
      `https://${process.env.GCLOUD_REGION || FUNCTIONS_REGION}-${process.env.GCLOUD_PROJECT}.cloudfunctions.net/redsysNotificationWebhook`,
    Ds_Merchant_UrlOK: process.env.REDSYS_URL_OK || returnUrl,
    Ds_Merchant_UrlKO: process.env.REDSYS_URL_KO || returnUrl,
    // ⚠️ **Esto es lo que el cliente lee en la pantalla del banco y lo que
    // acaba en el extracto de su tarjeta**, así que no puede llevar un
    // identificador de código. El concepto de una fila sembrada es el propio
    // tipo (`initial_payment`), a propósito para que cada quien lo lea en su
    // idioma; aquí no hay idioma del cliente que valga, así que se resuelve al
    // español, que es el del comercio.
    Ds_Merchant_ProductDescription: paymentConceptText(payment, 'es', 'Cobro Velto').slice(0, 125),
    /**
     * ⚠️ **El nombre del cliente NO viaja aquí.**
     *
     * Este bloque se serializa en base64 y se le entrega **al navegador** para
     * que lo publique en el formulario, así que todo lo que lleve dentro lo
     * puede leer cualquiera que tenga el enlace: `atob()` y ya está. Iba
     * `Ds_Merchant_Titular` con el nombre completo del arrendatario, de modo que
     * un `/pay/:id` reenviado —a un grupo de WhatsApp, a quien sea— revelaba a
     * nombre de quién está la reserva.
     *
     * Y contradecía lo que `getPaymentCheckout` se cuida de cumplir por el otro
     * lado: devuelve importe, moneda, concepto y marca «y nada más» justamente
     * para que un enlace reenviado no diga con quién trabajamos. La firma tapaba
     * el agujero de la manipulación, no el de la lectura.
     *
     * El campo es opcional para Redsys: solo se enseña en la pasarela, y el
     * titular real lo pone la tarjeta.
     */
    Ds_Merchant_ConsumerLanguage: '001'
  };

  const dsMerchantParameters = Buffer.from(JSON.stringify(params)).toString('base64');
  const signature = signRedsysParameters(dsMerchantParameters, order, secret);

  return {
    payment,
    paymentUrl,
    formData: {
      Ds_SignatureVersion: 'HMAC_SHA256_V1',
      Ds_MerchantParameters: dsMerchantParameters,
      Ds_Signature: signature
    },
    reference: order
  };
}

export const createRedsysPaymentLink = onCall(
  {
    secrets: [REDSYS_SECRET_KEY]
  },
  async (request): Promise<CreateRedsysLinkResponse> => {
    const data = request.data as CreateRedsysLinkRequest;
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Debes iniciar sesión');
    }
    // The frontend only ever calls this from authenticated pages;
    // the existing isAuthorized() check is enforced by Firestore
    // rules, which the admin SDK bypasses.  We trust the auth state.

    if (!data.paymentId) {
      throw new HttpsError('invalid-argument', 'paymentId es requerido');
    }

    /**
     * ⚠️ **No se lee aquí: la transacción de dentro lo lee y lo comprueba.**
     * Leyendo fuera habría dos lecturas del mismo documento y la de fuera
     * podría estar vieja — y sobre todo, la guarda («no se emite formulario
     * para un cobro ya pagado, anulado o sin nada pendiente») tiene que
     * decidirse con el valor transaccional o no sirve de nada.
     */
    const ref = firestore().collection('payments').doc(data.paymentId);
    const { payment: _p, ...checkout } = await prepareRedsysCheckout(
      ref,
      REDSYS_SECRET_KEY.value()
    );
    return checkout;
  }
);

// ---------------------------------------------------------------------------
// getPaymentCheckout — PÚBLICA. La abre el cliente en su móvil.
// ---------------------------------------------------------------------------

interface PublicCheckoutResponse {
  /** `pending` se puede pagar; el resto solo se muestra. */
  state: 'pending' | 'paid' | 'unavailable';
  amount: number;
  currency: string;
  concept: string;
  /** Marca de la empresa, para que el cliente sepa a quién paga. */
  brandName: string;
  /**
   * Razón social y NIF de quien cobra.
   *
   * ⚠️ **Lo exige el BANCO, y es la excepción a la regla de la marca.** El
   * manual del TPV Virtual pide que «el nombre del comercio y el de la persona
   * propietaria, física o jurídica, aparezcan en la página principal **y en la
   * página de pago**». Esta es la página de pago.
   *
   * ⚠️ **Y no contradice la regla de la casa, la cumple.** `brandName` manda
   * en todo lo que le habla al cliente y la razón social solo aparece «donde
   * la empresa comparece como persona jurídica, es decir acompañada del NIF»:
   * cobrar dinero es exactamente eso. Por eso van los dos juntos y nunca el
   * `legalName` suelto.
   */
  legalName: string;
  taxId: string;
  /**
   * La política de cancelaciones y devoluciones, en la web pública.
   *
   * ⚠️ **Vacía mientras el dominio no sirva, y entonces no se pinta el
   * enlace.** Un enlace muerto en la pantalla donde alguien va a meter su
   * tarjeta es peor que no ofrecerlo: se lee como que la empresa no tiene esa
   * política. Se enciende poniendo `VELTO_WEB_BASE_URL` en
   * `functions/.env.<proyecto>` el día que `veltomobility.com` responda.
   *
   * ⚠️ **Y la sirve la FUNCTION, no `brand.config.ts`.** Aquel se compila
   * dentro del bundle y vale lo mismo en los dos entornos — es exactamente lo
   * que hizo que la pantalla de firma enseñara el correo de desarrollo a un
   * cliente real (F-33).
   */
  termsUrl: string;
  /**
   * Si este cobro es la **señal** de una pre-reserva de la web.
   *
   * ⚠️ **La pantalla tiene que decir qué pasa con ese dinero, y solo aquí.**
   * Una señal se descuenta del alquiler y no se devuelve si el cliente anula
   * la reserva después; una fianza, un resto o un cargo extra **no** funcionan
   * así. Enseñar esa letra en todos los cobros sería falso en la mayoría —y
   * alarmante en una fianza, que es justo el dinero que sí se devuelve—.
   *
   * ⚠️ **Es un booleano y no el `bookingRequestId`.** El id de una solicitud no
   * se publica: la referencia se dicta por teléfono y esta respuesta la lee
   * cualquiera que tenga el enlace. Lo que la pantalla necesita saber es qué
   * clase de dinero es, no de qué documento salió.
   */
  isBookingSignal: boolean;
  /** Solo cuando `state` es `pending`. */
  paymentUrl?: string;
  formData?: { [key: string]: string };
}

/**
 * Datos mínimos para que el cliente pague desde su teléfono, sin cuenta.
 *
 * **Pública a propósito**, como la pantalla de firma del contrato: pedirle a un
 * cliente que inicie sesión para pagar es pedirle que no pague. El secreto es
 * el id del pago, igual que en los enlaces `/d/…` de presupuestos — un id de
 * Firestore de 20 caracteres aleatorios.
 *
 * ⚠️ **Devuelve lo mínimo y nada más.** Importe, concepto y marca. Nunca el
 * nombre del pagador, su email, el cliente, el vehículo ni la reserva: quien
 * abre el enlace puede no ser su destinatario, y un enlace reenviado no debe
 * filtrar con quién trabajas.
 *
 * Un pago ya cobrado **no genera formulario**: devuelve `paid` y la pantalla lo
 * dice. Sin eso, reenviar el enlace después de pagar cobraría dos veces.
 */
export const getPaymentCheckout = onCall(
  {
    secrets: [REDSYS_SECRET_KEY]
  },
  async (request): Promise<PublicCheckoutResponse> => {
    const data = request.data as { paymentId?: string; emitirFormulario?: boolean };
    if (!data?.paymentId) {
      throw new HttpsError('invalid-argument', 'paymentId es requerido');
    }

    const db = firestore();
    const paymentSnap = await db.collection('payments').doc(data.paymentId).get();
    const payment = paymentSnap.exists ? (paymentSnap.data() as any) : null;

    // Un id que no existe y uno cancelado responden lo mismo: no se confirma
    // desde fuera si un identificador es real.
    if (!payment || payment.status === 'cancelled') {
      throw new HttpsError('not-found', 'Pago no encontrado');
    }

    const company = companyConfig();
    const base = {
      // ⚠️ Lo que le queda por pagar, no el total del concepto: es el importe
      // que se le va a cargar, y la pantalla que lo enseña tiene que decir esa
      // cifra y no otra. Con el total, un cliente que ya dejó 20 € a cuenta veía
      // «50,00 €» y pagaba 50 más.
      amount: outstandingAmount(payment),
      currency: payment.currency || 'EUR',
      // ⚠️ **Una CLAVE i18n, no el texto guardado.** Esta pantalla la abre el
      // cliente y elige su idioma allí, así que el backend no puede resolverla:
      // manda la clave y la traduce la plantilla. Devolviéndolo en crudo, un
      // cobro sembrado le enseñaba `initial_payment` donde tenía que leer
      // «Señal de la reserva». El texto que escribe el operador sale intacto,
      // porque `translate()` devuelve tal cual lo que no es clave.
      concept: paymentConceptI18nKey(payment),
      brandName: company.brandName,
      legalName: company.legalName,
      taxId: company.taxId,
      // Vacío = no se pinta el enlace. Ver `webBaseUrl()`, que es el único
      // sitio que lee esa variable desde el 19 de octubre de 2026.
      termsUrl: webBaseUrl() ? `${webBaseUrl()}/devoluciones` : '',
      // Lo es si salió de una solicitud de la web. No se publica cuál.
      isBookingSignal: Boolean(payment.bookingRequestId)
    };

    /**
     * ⚠️ **Lo decide `problemaParaCobrar()`, el mismo util que la transacción
     * de emisión.** Antes había dos condiciones sueltas aquí —`status==='paid'`
     * y `base.amount <= 0`— y la transacción no comprobaba nada: la pantalla
     * sabía que no se podía cobrar y el backend escribía igual.
     *
     * ⚠️ Y el ORDEN importa, por eso vive en el util: una fila cerrada contesta
     * `'paid'` y no `'nothing-due'`. Al cliente se le enseña «Pago recibido»,
     * no «Pago no disponible».
     */
    const problema = problemaParaCobrar(payment);

    if (problema === 'paid') {
      /**
       * ⚠️ **Cobrado se enseña lo PAGADO, no lo pendiente — que es cero.**
       * `outstandingAmount()` contesta lo que falta, y lo que falta en un pago
       * cerrado son 0,00 €: la pantalla decía «Pago recibido» con un **0,00 €**
       * enorme debajo, al cliente que acababa de pagar 50 €. Se lee como que el
       * pago no ha contado.
       *
       * Venía de antes y no se veía porque esta pantalla casi no se visitaba
       * después de pagar; desde que la señal se paga desde la web es la
       * pantalla de confirmación de **todos** los clientes, así que sale
       * siempre. Lo encontró la prueba de punta a punta del 19 de octubre de
       * 2026 — mirando lo que ve el cliente, no leyendo el código.
       *
       * ⚠️ **Y se lee `paidAmount`, no `amount`.** Son cosas distintas: aquel
       * es lo que entró de verdad y éste lo que se pedía. En un cobro cerrado
       * por corrección —se pedían 50 y entraron 30, y el operador ajustó el
       * importe— el que dice la verdad es el primero.
       */
      return { ...base, amount: Number(payment.paidAmount) || 0, state: 'paid' };
    }

    /**
     * ⚠️ **Una denegación NO cierra el enlace, y antes sí lo cerraba.** Un
     * `status: 'failed'` devolvía `unavailable`, así que al cliente al que el
     * banco le rechazaba la tarjeta le salía «Pago no disponible, ponte en
     * contacto con nosotros» y el enlace que tenía en el WhatsApp **se moría
     * ahí**: no podía probar con otra tarjeta, tenía que llamar. Y lo normal
     * tras una denegación es justo eso, probar con otra.
     *
     * Decisión de Dorel del 3 de octubre de 2026: «se debe poder reintentar
     * realizar el pago, claro que sí».
     *
     * ⚠️ **Y aquello decía que no hacía falta tocar nada más, lo cual era
     * FALSO.** Confiaba en que `resolveOrder()` emitiera un pedido nuevo «en
     * cuanto el anterior recibió aviso», y hay desenlaces que consumen el
     * pedido **sin avisar jamás** —el fallo de 3-D Secure, el abandono—: ahí el
     * reintento chocaba con `SIS0051` para siempre. Hoy cada formulario lleva
     * un pedido recién acuñado.
     *
     * ⚠️ **El tope es lo PENDIENTE, no el importe del concepto**, y lo decide
     * `problemaParaCobrar()` con `outstandingAmount()`: un cobro de 50 € con
     * 20 € ya entrados en efectivo no puede volver a ofrecer 50.
     */
    if (problema) {
      return { ...base, state: 'unavailable' };
    }

    /**
     * ⚠️ **Solo se entrega formulario si lo piden, y el DEFECTO es entregarlo.**
     *
     * Esa polaridad es deliberada y es lo que hace el cambio compatible hacia
     * atrás: un bundle ya cargado en el móvil de quien abrió el enlace ayer
     * llama sin la bandera, y tiene que seguir recibiendo su formulario — si
     * no, se encontraría un botón muerto con la tarjeta en la mano, en un
     * enlace de WhatsApp que se abre una vez. El frontend nuevo manda
     * `emitirFormulario: false` al cargar y `true` al pulsar «Pagar».
     *
     * Lo que se gana: consultar el estado deja de acuñar un pedido y deja de
     * escribir en el documento. Antes, cada carga y cada pulsación de «Ya he
     * pagado, actualizar» —el botón que el cliente más usa— quemaba uno.
     */
    if (data.emitirFormulario === false) {
      return { ...base, state: 'pending' };
    }

    const { payment: _p, ...checkout } = await prepareRedsysCheckout(
      paymentSnap.ref,
      REDSYS_SECRET_KEY.value()
    );
    return {
      ...base,
      state: 'pending',
      paymentUrl: checkout.paymentUrl,
      formData: checkout.formData
    };
  }
);

// ---------------------------------------------------------------------------
// redsysNotificationWebhook — public HTTPS endpoint
// ---------------------------------------------------------------------------

export const redsysNotificationWebhook = onRequest(
  {
    secrets: [REDSYS_SECRET_KEY, TELEGRAM_BOT_TOKEN]
  },
  async (req, res) => {
    if (req.method !== 'POST') {
      res.status(405).send('Method Not Allowed');
      return;
    }

    const SECRET = REDSYS_SECRET_KEY.value();
    if (!SECRET) {
      console.error('REDSYS_SECRET_KEY not configured');
      res.status(500).send('Redsys no configurado');
      return;
    }

    // Redsys sends the fields in the POST body.  We accept either
    // application/x-www-form-urlencoded or JSON-encoded bodies.
    const body: any = (req.body && Object.keys(req.body).length > 0) ? req.body : req.query;
    const dsParams = body.Ds_MerchantParameters || body['Ds_MerchantParameters'];
    const dsSignature = body.Ds_Signature || body['Ds_Signature'];

    if (!dsParams || !dsSignature) {
      console.warn('Webhook missing required fields', { hasParams: !!dsParams, hasSig: !!dsSignature });
      res.status(400).send('Bad Request');
      return;
    }

    // Parse the params to extract the order first: the order is what
    // diversifies the signing key, so we cannot verify the signature
    // without it. Redsys base64url-encodes this field.
    let parsed: any;
    try {
      parsed = JSON.parse(Buffer.from(dsParams, 'base64url').toString('utf8'));
    } catch (err) {
      console.error('Failed to decode Ds_MerchantParameters', err);
      res.status(400).send('Invalid parameters');
      return;
    }

    const order: string = parsed.Ds_Order || parsed.Ds_MerchantOrder;
    if (!order) {
      console.error('Missing Ds_Order in parameters');
      res.status(400).send('Missing order');
      return;
    }

    // Verify the signature BEFORE touching Firestore, using the same
    // per-order key derivation the gateway uses (see
    // signRedsysParameters).
    const expected = signRedsysParameters(dsParams, order, SECRET);
    if (!signaturesMatch(expected, dsSignature)) {
      console.warn('Invalid signature', { order });
      res.status(403).send('Invalid signature');
      return;
    }

    // Localizar el pago por el pedido. Idempotente: si ya está `paid`, se
    // confirma y se sale.
    //
    // ⚠️ **Se busca por dos sitios, y el segundo no es un adorno.** El pedido
    // vigente puede haber cambiado entre que el cliente se fue a pagar y que
    // llegó el aviso —basta con que alguien abra otra vez la pantalla de
    // pago—, así que si el vigente no cuadra se busca entre todos los que se
    // han emitido. Sin esto el aviso caía en «No payment found» y el cobro,
    // hecho y cargado en la tarjeta, no llegaba nunca a la aplicación.
    const db = firestore();
    const paymentsRef = db.collection('payments');
    let snap = await paymentsRef.where('redsys.order', '==', order).limit(1).get();
    if (snap.empty) {
      snap = await paymentsRef
        .where('redsys.issuedOrders', 'array-contains', order)
        .limit(1)
        .get();
      if (!snap.empty) {
        console.warn('Payment found by a superseded order', { order, paymentId: snap.docs[0].id });
      }
    }
    if (snap.empty) {
      /**
       * Un aviso sin pago al que aplicarlo.
       *
       * Se guarda en vez de descartarse: puede ser dinero cobrado de verdad y,
       * si no queda rastro, no hay forma de saberlo después. Es exactamente lo
       * que faltó el 4 de septiembre de 2026 — el log dijo «No payment found»
       * y ni el código de respuesta ni el de autorización se conservaron.
       *
       * El id es el pedido, así que un reenvío de Redsys sobrescribe en vez de
       * acumular.
       */
      console.warn('No payment found for order', { order });
      try {
        await db.collection('redsysOrphanNotifications').doc(order).set({
          order,
          responseCode: parsed.Ds_Response || '',
          authorizationCode: parsed.Ds_AuthorisationCode || '',
          amount: parsed.Ds_Amount || '',
          currency: parsed.Ds_Currency || '',
          raw: parsed,
          receivedAt: admin.firestore.FieldValue.serverTimestamp()
        });
      } catch (err) {
        console.error('Failed to record orphan notification', err);
      }

      /**
       * Y se avisa, que es lo que faltaba.
       *
       * ⚠️ **Guardarlo no es enterarse.** `redsysOrphanNotifications` existe
       * desde F-32 precisamente para que un cobro así deje rastro, pero es una
       * colección sin pantalla: solo la mira quien ya sospecha que falta
       * dinero, y para entonces el cliente ha llamado. De todos los caminos de
       * este webhook, éste es el único en el que puede haber un cargo real en
       * una tarjeta **sin nada en la aplicación que lo cuente**.
       *
       * ⚠️ **Solo si el banco APROBÓ.** Un huérfano denegado no mueve un
       * céntimo y no pide ninguna acción; avisar de él sería el aviso que
       * enseña a no leer los demás. Y la pregunta se hace aquí porque la rama
       * se va con un `return` mucho antes de donde se calcula `isApproved`.
       */
      if (!isRefundNotification(parsed) && chargeAccepted(parsed.Ds_Response)) {
        try {
          const { mensajeCobroHuerfano, avisarPorTelegram } = await import('./alerts/telegram');
          const importe = eurosDeDsAmount(parsed.Ds_Amount);
          await avisarPorTelegram(
            mensajeCobroHuerfano({
              pedido: order,
              // `null` es «el aviso no trae importe», y entonces el mensaje se
              // calla la cifra en vez de escribir 0,00 €.
              ...(importe !== null ? { importe } : {}),
              ...(parsed.Ds_AuthorisationCode
                ? { autorizacion: String(parsed.Ds_AuthorisationCode) }
                : {})
            }),
            TELEGRAM_BOT_TOKEN.value(),
            process.env.TELEGRAM_CHAT_ID
          );
        } catch (err) {
          console.warn('No se pudo avisar del cobro huérfano', err);
        }
      }

      // Se confirma igualmente para que Redsys no reintente indefinidamente.
      res.status(200).send('OK');
      return;
    }
    const paymentDoc = snap.docs[0];
    const payment = paymentDoc.data() as any;

    /**
     * Fila ya saldada. Hay DOS cosas aquí y antes se trataban igual.
     *
     * ⚠️ **Un reenvío de Redsys se confirma y se sale** —la pasarela reintenta
     * si no se le contesta—, y eso es lo que este `return` hacía bien.
     *
     * ⚠️ **Pero un aviso con un pedido DISTINTO del que pagó es un SEGUNDO
     * CARGO REAL**, y salía por aquí sin dejar rastro ni sonar: dinero en la
     * tarjeta del cliente y nada en la aplicación que lo contara. Es el mismo
     * agujero que `redsysOrphanNotifications` vino a tapar por la otra puerta,
     * y desde que cada pulsación entrega un pedido propio deja de ser teórico:
     * basta con el enlace abierto en dos pestañas. **Un pedido entregado no se
     * puede retirar de Redsys**, así que esto no se puede prevenir — solo
     * registrar.
     *
     * ⚠️ **No se contabiliza, y es deliberado.** Sumarlo dejaría
     * `paidAmount > amount` en una fila cuyo camino de devolución solo sabe
     * apuntar a UN pedido: media solución con una cifra que la aplicación no
     * puede accionar. Se guarda entero, se avisa, y lo decide una persona.
     */
    if (payment.status === 'paid') {
      const yaAplicado = cobroYaAplicado(payment.redsys, order);
      const esCobroAprobado = !isRefundNotification(parsed) && chargeAccepted(parsed.Ds_Response);

      if (!yaAplicado && esCobroAprobado) {
        console.error('Segundo cobro aprobado sobre una fila ya saldada', {
          order,
          paymentId: paymentDoc.id
        });
        try {
          await db
            .collection('redsysOrphanNotifications')
            .doc(order)
            .set({
              order,
              paymentId: paymentDoc.id,
              motivo: 'cobro-duplicado',
              responseCode: parsed.Ds_Response || '',
              authorizationCode: parsed.Ds_AuthorisationCode || '',
              amount: parsed.Ds_Amount || '',
              currency: parsed.Ds_Currency || '',
              raw: parsed,
              receivedAt: admin.firestore.FieldValue.serverTimestamp()
            });
        } catch (err) {
          console.error('No se pudo registrar el cobro duplicado', err);
        }
        try {
          const { mensajeCobroDuplicado, avisarPorTelegram } = await import('./alerts/telegram');
          const importe = eurosDeDsAmount(parsed.Ds_Amount);
          await avisarPorTelegram(
            mensajeCobroDuplicado(
              {
                pedido: order,
                paymentId: paymentDoc.id,
                ...(importe !== null ? { importe } : {}),
                ...(parsed.Ds_AuthorisationCode
                  ? { autorizacion: String(parsed.Ds_AuthorisationCode) }
                  : {})
              },
              publicBaseUrl()
            ),
            TELEGRAM_BOT_TOKEN.value(),
            process.env.TELEGRAM_CHAT_ID
          );
        } catch (err) {
          console.warn('No se pudo avisar del cobro duplicado', err);
        }
      }

      res.status(200).send('OK');
      return;
    }

    const responseCode: string = parsed.Ds_Response || '';
    const authCode: string = parsed.Ds_AuthorisationCode || '';
    /**
     * ⚠️ **Un COBRO aceptado es `0000`–`0099`, y esto era `/^0[0-9][0-9][0-9]$/`**
     * — que llega hasta `0999`, o sea el rango de una **devolución** aceptada.
     * El comentario decía «0000-0099» y el código decía otra cosa.
     *
     * Con la regla ancha, el aviso de una devolución aceptada entraba por la
     * rama de aprobado y dejaba el pago en `paid` con 0 pendiente: la
     * devolución se deshacía sola en los libros con el dinero ya fuera del
     * banco. No era teórico desde que la aplicación devuelve por su cuenta.
     *
     * Se comprueba además el **tipo de operación**, que viaja firmado en el
     * aviso: son dos hechos distintos —qué operación era y cómo fue— y con los
     * dos no hace falta acertar a la primera con el rango.
     */
    const esDevolucion = isRefundNotification(parsed);
    const isApproved = !esDevolucion && chargeAccepted(responseCode);

    const now = admin.firestore.FieldValue.serverTimestamp();
    const update: any = {
      'redsys.responseCode': responseCode,
      'redsys.authorizationCode': authCode,
      'redsys.rawNotification': parsed,
      'redsys.notifiedAt': now,
      updatedAt: now
    };
    if (isApproved) {
      /**
       * ⚠️ **Se SUMA lo que cobró el banco, no se pisa con el total.** Antes
       * era `paidAmount = payment.amount`, así que un concepto de 50 € con 20 €
       * ya cobrados en efectivo quedaba con `paidAmount: 50` después de cobrar
       * los 30 que faltaban: entraban 50 en total y el registro decía 50, sí,
       * pero por casualidad — con el enlace cobrando el total (el otro fallo de
       * esta pareja) entraban 70 y seguía diciendo 50. Veinte euros reales
       * fuera de los libros.
       *
       * El importe lo pone `Ds_Amount`, que viaja dentro de los parámetros
       * firmados: es lo que de verdad se cargó y no se puede falsear.
       */
      const cobrado = appliedPaidAmount(payment, parsed.Ds_Amount);
      const total = Number(payment.amount) || 0;
      update.paidAmount = cobrado;
      update.pendingAmount = Math.max(0, Math.round((total - cobrado) * 100) / 100);
      // Un cobro parcial no cierra el pago: queda `partial` y se puede seguir
      // cobrando el resto. Marcarlo `paid` daría por saldado lo que no lo está.
      update.status = cobrado + 0.005 >= total ? 'paid' : 'partial';
      update.paidAt = now;

      /**
       * ⚠️ **Qué pedido PAGÓ, que desde la rotación ya no es «el vigente».**
       *
       * `redsys.order` es lo último que se ha OFRECIDO y cambia con cada
       * formulario; esto es lo que el banco autorizó, y es lo que leen la
       * devolución (`redsys-refund.ts`) y la ficha del operador. Sin
       * separarlos, un cobro hecho desde un formulario anterior —justo el caso
       * que `issuedOrders` existe para cubrir— dejaba en pantalla y en la
       * devolución una referencia creíble y equivocada.
       */
      update['redsys.chargedOrder'] = order;
      update['redsys.chargedOrders'] = admin.firestore.FieldValue.arrayUnion(order);
      /**
       * Y la referencia externa, que es la que el operador ve en la ficha y la
       * que cita al hablar con el banco, pasa a ser la que de verdad se cobró.
       */
      update.externalReference = order;
      update['redsys.order'] = order;
    } else if (esDevolucion) {
      // El aviso de una devolución no dice nada sobre el cobro: se anota —ya
      // está en `update`— y se sale sin tocar el estado. Lo que gobierna una
      // devolución es `refundRedsysPayment`, que escribe `refundedAmount`.
      console.info('Aviso de devolución: se anota y no se toca el estado', { order });
    } else if (order === payment.redsys?.order) {
      update.status = 'failed';
    }
    // Una denegación de un pedido **superado** se anota pero no toca el estado:
    // el cliente pudo ser rechazado con una tarjeta, reintentar con otra y
    // estar pagando ahora mismo. Marcar `failed` ahí sería dar por fallido un
    // pago en curso. Aprobado sí se aplica siempre: el dinero está cobrado.
    await paymentDoc.ref.update(update);

    /**
     * El aviso de que ha entrado dinero.
     *
     * ⚠️ **Esta function era la ÚNICA que lo sabía y no avisaba a nadie.** Lo
     * contó Dorel el 18 de octubre de 2026 —«hasta que no vea el email o entre
     * no me entero»—, y con la vía de pago desde la web el agujero pasa de
     * molesto a caro: un cliente paga la señal de madrugada y la noticia espera
     * a que alguien abra el panel.
     *
     * ⚠️ **Va DESPUÉS de escribir el cobro, y su fallo no tumba nada.**
     * `avisarPorTelegram()` no lanza nunca; aun así se envuelve, porque leer la
     * solicitud sí puede fallar. El orden de prioridades no admite discusión:
     * el dinero ya está en el banco y a la pasarela hay que contestarle `200`
     * —lo que no se le contesta, lo reintenta—. Misma regla que el sellado del
     * contrato: perder el aviso es un problema, perder el registro del cobro es
     * uno mucho mayor.
     *
     * ⚠️ **Solo cuando el banco ACEPTA.** Una denegación no es una noticia que
     * merezca un pitido a las tres de la mañana, y el aviso de una **devolución**
     * aprobada entra por `esDevolucion` y no por aquí: anunciar «cobro recibido»
     * cuando el dinero ha salido sería contar al revés lo que pasó.
     */
    if (isApproved) {
      try {
        const { mensajeCobro, avisarPorTelegram } = await import('./alerts/telegram');

        /*
         * La referencia de la solicitud, si el cobro salió de una. Es una
         * lectura más y solo en ese caso — la misma forma que ya tiene debajo
         * la de la reserva. Vale la pena: en Telegram un `<code>` se copia
         * tocándolo, y es lo que el operador va a teclear en el buscador.
         */
        let referencia: string | undefined;
        if (payment.bookingRequestId) {
          const solicitud = await db
            .collection('bookingRequests')
            .doc(payment.bookingRequestId)
            .get();
          const ref = solicitud.data()?.['reference'];
          if (typeof ref === 'string' && ref) referencia = ref;
        }

        await avisarPorTelegram(
          mensajeCobro(
            {
              /**
               * ⚠️ **Lo que cargó el banco AHORA, no el acumulado de la fila.**
               * Esto decía `appliedPaidAmount(payment, parsed.Ds_Amount)` desde
               * que nació el aviso, y esa función devuelve **lo ya cobrado más
               * lo de ahora** —es correcta para `update.paidAmount`, que es para
               * lo que se escribió, y es la cifra equivocada para un aviso—.
               *
               * El caso no es raro: es justo el que `outstandingAmount()` existe
               * para cubrir. Una fila de 50 € con 20 € cobrados en efectivo
               * lleva **30** a la pasarela, el banco carga 30, y el aviso decía
               * «Cobro recibido · 50,00 €». Veinte euros de más en la única
               * cifra que contesta «¿cuánto dinero ha entrado?», y en la
               * dirección que infla lo cobrado.
               *
               * `Ds_Amount` viaja **firmado**, así que es lo único que no se
               * puede falsear. Si el aviso no lo trae, se cae a lo que se le
               * pidió a la pasarela —lo pendiente antes de esta escritura—, que
               * es el mismo respaldo que usa `appliedPaidAmount()` y la única
               * inferencia honesta disponible.
               *
               * Y no se pierde nada: si la fila quedó saldada lo dice
               * `completo`, y el acumulado está en la ficha, a un toque del
               * enlace.
               */
              importe: eurosDeDsAmount(parsed.Ds_Amount) ?? outstandingAmount(payment),
              concepto: paymentConceptText(payment, 'es', 'Cobro'),
              completo: update.status === 'paid',
              ...(referencia ? { referencia } : {}),
              ...(payment.payerName ? { pagador: String(payment.payerName) } : {}),
              ...(payment.notes ? { vehiculo: String(payment.notes) } : {}),
              // N-43: el salto a la ficha, para no tener que buscar la
              // referencia a mano. Son excluyentes en la práctica.
              ...(payment.bookingRequestId
                ? { solicitudId: String(payment.bookingRequestId) }
                : {}),
              ...(payment.reservationId ? { reservaId: String(payment.reservationId) } : {})
            },
            publicBaseUrl()
          ),
          TELEGRAM_BOT_TOKEN.value(),
          process.env.TELEGRAM_CHAT_ID
        );
      } catch (err) {
        console.warn('No se pudo avisar del cobro', err);
      }
    }

    // If the payment is linked to a reservation, refresh its
    // paymentSummary so the UI reflects the new state.
    if (payment.reservationId) {
      try {
        const reservationsRef = db.collection('reservations').doc(payment.reservationId);
        const reservationSnap = await reservationsRef.get();
        if (reservationSnap.exists) {
          // We don't recompute the full summary here (the function
          // would have to read all payments); the frontend triggers
          // a refresh on the next visit, and the reservation-detail
          // page listens for the change.  If you want a guaranteed
          // fresh summary, replace this with a direct read+write of
          // the payments collection.
          await reservationSnap.ref.update({ paymentUpdatedAt: now });
        }
      } catch (err) {
        console.warn('Failed to bump reservation timestamp', err);
      }
    }

    res.status(200).send('OK');
  }
);

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Compute the Redsys `HMAC_SHA256_V1` signature.
 *
 * The algorithm has three steps, and the middle one is the part that
 * is easy to miss — the merchant key is NOT used to sign directly.
 * It is first diversified per operation by 3DES-encrypting the order:
 *
 *   1. key        = Base64Decode(REDSYS_SECRET_KEY)        (24 bytes)
 *   2. derivedKey = 3DES-CBC(order, key, IV = 8 zero bytes)
 *                   with zero padding, no PKCS#7
 *   3. signature  = Base64(HMAC-SHA256(derivedKey, dsMerchantParameters))
 *
 * Note that the HMAC covers ONLY `dsMerchantParameters`. Signing
 * `order + dsMerchantParameters` produces a signature the gateway
 * always rejects.
 *
 * Reference:
 *   https://pagosonline.redsys.es/desarrolladores.html
 */
function deriveOperationKey(order: string, secretKey: string): Buffer {
  let key = Buffer.from(secretKey, 'base64');

  // 3DES needs a 24-byte key. Redsys issues 24-byte keys, but a
  // 16-byte (two-key) variant is expanded as K1|K2|K1.
  if (key.length === 16) {
    key = Buffer.concat([key, key.subarray(0, 8)]);
  }
  if (key.length !== 24) {
    throw new HttpsError(
      'failed-precondition',
      `REDSYS_SECRET_KEY debe decodificar a 16 o 24 bytes (son ${key.length})`
    );
  }

  // Zero-pad the order to a multiple of the 8-byte block size.
  const orderBytes = Buffer.from(order, 'utf8');
  const padded = Buffer.alloc(Math.ceil(orderBytes.length / 8) * 8, 0);
  orderBytes.copy(padded);

  const cipher = createCipheriv('des-ede3-cbc', key, Buffer.alloc(8, 0));
  cipher.setAutoPadding(false);
  return Buffer.concat([cipher.update(padded), cipher.final()]);
}

export function signRedsysParameters(
  dsMerchantParameters: string,
  order: string,
  secretKey: string
): string {
  const derivedKey = deriveOperationKey(order, secretKey);
  return createHmac('sha256', derivedKey).update(dsMerchantParameters, 'utf8').digest('base64');
}

/**
 * Compare two Redsys signatures.
 *
 * Redsys sends the notification signature in URL-safe Base64 (`-` and
 * `_`) while we produce standard Base64, so both sides are normalised
 * before comparing. The comparison is constant-time to avoid leaking
 * information about the expected value.
 */
export function signaturesMatch(a: string, b: string): boolean {
  const normalise = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/').replace(/=+$/, '');
  const bufA = Buffer.from(normalise(a), 'utf8');
  const bufB = Buffer.from(normalise(b), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}
