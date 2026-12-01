/**
 * Cloud Functions for Velto.
 *
 * The frontend NEVER handles Redsys secrets, Resend keys, signing secrets,
 * or PDF rendering. All sensitive operations are implemented here.
 *
 * Required environment / secrets (configure with `firebase functions:secrets:set`):
 *   REDSYS_MERCHANT_CODE / REDSYS_TERMINAL / REDSYS_SECRET_KEY
 *   REDSYS_ENVIRONMENT (test | live)
 *   RESEND_API_KEY
 *   RESEND_FROM_EMAIL (default: reservas@veltorent.com)
 *   VELTO_COMPANY_NAME (default: VELTO MOBILITY)
 *   VELTO_PUBLIC_BASE_URL (origin used to build absolute signing URLs)
 *
 * Functions:
 *   - createRedsysPaymentLink           (auth) — Redsys checkout
 *   - getPaymentCheckout                (public) — el cliente paga desde su móvil
 *   - redsysNotificationWebhook         (public, signed) — Redsys webhook
 *   - generateContractPdf               (auth) — build PDF from a reservation
 *   - createContractSigningLink         (auth) — issue one-time token
 *   - cancelContractSigningLink         (auth) — cancel active link
 *   - getContractForSigning             (public, token) — read-only summary
 *   - signContract                      (public, token) — apply signature
 *   - getContractVerification           (public, code) — CSV del contrato
 *   - sendSignedContractEmail           (auth) — Resend email
 *   - generateQuotePdf                  (auth) — quote, before any reservation
 *   - generateBookingConfirmationPdf    (auth) — booking proof, before signing
 */

// ⚠️ PRIMERA línea ejecutable del backend: fija la región de todas las
// functions. Tiene que ir antes que cualquier 'export ... from', porque esos
// evalúan sus módulos —y definen sus functions— antes que nada de aquí.
import './global-options';

export { createRedsysPaymentLink, getPaymentCheckout, redsysNotificationWebhook } from './redsys';
/**
 * ⚠️ **El único camino por el que sale dinero.** Solo administrador, con el
 * importe topado por lo que de verdad entró y una reserva en transacción antes
 * de llamar al banco. Ver `redsys-refund.ts`.
 */
export { refundRedsysPayment } from './redsys-refund';

// Contracts
export { generateContractPdf } from './contracts/generateContractPdf';
export { createContractSigningLink, cancelContractSigningLink } from './contracts/signingLink';
export { getContractForSigning } from './contracts/getContractForSigning';
export { signContract } from './contracts/signContract';
// Pública: la abre quien escanea el QR de un contrato en papel. Devuelve cinco
// datos y ningún dato personal.
export { getContractVerification } from './contracts/getContractVerification';
export { sendSignedContractEmail } from './contracts/sendSignedContractEmail';

// Customer-facing documents that are NOT the contract. Neither touches the
// reservation, so neither can advance the workflow.
export { generateQuotePdf } from './documents/generateQuotePdf';
export { generateBookingConfirmationPdf } from './documents/generateBookingConfirmationPdf';
// El parte de entrega y el de devolución, a los que el contrato remite cuatro
// veces. No se firman —decisión de Dorel, 8 de septiembre de 2026— y lo que
// sostiene un cargo son las fotos con su fecha.
export { generateInspectionReport } from './documents/generateInspectionReport';
// Public, reached through the /d/** Hosting rewrite: short links for WhatsApp.
export { documentLink } from './documents/documentLink';

// Facturación. `issueInvoice` es el único camino por el que una factura puede
// nacer: asigna el número correlativo y calcula la huella encadenada dentro de
// una transacción, y `firestore.rules` cierra la puerta a crear facturas desde
// el cliente precisamente porque una regla no sabe cuál es el siguiente número.
export { issueInvoice } from './invoices/issueInvoice';
// La proforma NO pasa por `issueInvoice`: no consume número de la serie fiscal,
// no se encadena y no escribe en Firestore. Es un PDF y nada más, como el
// presupuesto.
export { generateProforma } from './invoices/generateProforma';
// El recibo tampoco: justifica un cobro que ya consta en `payments`, no
// devenga IVA y no lleva número de serie. Lee el importe del pago en vez de
// aceptarlo en la petición, que es lo que impide que el papel diga que la
// empresa recibió algo que no recibió.
export { generateReceipt } from './invoices/generateReceipt';
// La declaración responsable del art. 15 de la Orden HAC/1177/2024. Le toca a
// Velto porque la aplicación es desarrollo propio: no hay fabricante externo
// que pueda declarar por ella. Una por cada versión del sistema.
export {
  issueComplianceDeclaration,
  getComplianceStatus
} from './invoices/issueComplianceDeclaration';
// La remisión a la AEAT. Va SEPARADA de la emisión a propósito: una factura se
// emite aunque el servicio esté caído, y el envío reintenta hasta conseguirlo.
// `sweepVerifactuRecords` es la que hace que esto cumpla — un envío que solo
// ocurre al pulsar un botón depende de que alguien se acuerde.
import * as aeat from './invoices/sendVerifactuRecords';

/**
 * ⚠️ **Las cinco de la AEAT NO se despliegan a producción, y esto lo impide.**
 *
 * Decisión de Dorel del 1 de diciembre de 2026: *«verifactu queda aparcado
 * hasta el año que viene. no me lo recuerdes más y protege para que no se suban
 * las funciones por error»*. El cañón cargado era el propio
 * `npm run deploy:prod:functions`, que hasta ese día era `--only functions` a
 * secas contra producción: bastaba ese script para crearlas.
 *
 * ⚠️ **`GCLOUD_PROJECT` es lo ÚNICO con identidad que llega al
 * DESCUBRIMIENTO.** Medido en `firebase-tools`: `prepare()` llama a
 * `loadCodebases()` —que es quien descubre— ANTES de `loadUserEnvs()`, así que
 * los `functions/.env.<projectId>` todavía no están cargados aquí y
 * `VELTO_VERIFACTU_ENABLED` **no vale** como guardián. Lo que sí se inyecta es
 * `{ FIREBASE_CONFIG, GCLOUD_PROJECT }`, con el projectId ya resuelto — nunca
 * el alias, así que la comparación va contra `rentalcar-veltomobility` y no
 * contra `prod`.
 *
 * ⚠️ **Y el modo de fallo es «no protege», nunca «borra las de desarrollo».**
 * Si `GCLOUD_PROJECT` faltara, el `===` es falso, las cinco se exportan y
 * desarrollo queda intacto. La dirección contraria —exportarlas solo cuando una
 * variable está puesta— las haría desaparecer del manifiesto de desarrollo en
 * silencio, y el siguiente `--only functions` las **borraría**.
 *
 * ⚠️ **`undefined` no es un apaño**: el cargador de `firebase-functions` solo
 * recoge lo que sea una función con `__endpoint`, así que se salta sin ruido.
 * Lo comprueba `aeat-fuera-de-produccion.spec.ts` con sus tres casos, incluido
 * el control de que en producción siguen estando las **otras** — una condición
 * que se llevara de más no daría ningún error.
 */
const PROYECTO_PRODUCCION = 'rentalcar-veltomobility';
const SIN_AEAT = process.env.GCLOUD_PROJECT === PROYECTO_PRODUCCION;

export const sendVerifactuRecords = SIN_AEAT ? undefined : aeat.sendVerifactuRecords;
export const sweepVerifactuRecords = SIN_AEAT ? undefined : aeat.sweepVerifactuRecords;
export const getVerifactuStatus = SIN_AEAT ? undefined : aeat.getVerifactuStatus;
// La autenticación se prueba desde la function, no entrando en la sede con el
// navegador: allí el certificado lo presenta el navegador y aquí lo presenta
// Node. Sirve además para ver cuándo caduca el certificado de la FNMT, que es
// lo que va a pasar seguro y hoy solo se notaría con una factura sin remitir.
//
// ⚠️ Y es la que más urgía apartar: NO mira `VELTO_VERIFACTU_ENABLED`, y el
// `.env` de producción lleva `VELTO_VERIFACTU_ENV=live`. Desplegada por error,
// pondría en Ajustes un botón que habla con la AEAT **real**.
export const checkVerifactuConnection = SIN_AEAT ? undefined : aeat.checkVerifactuConnection;
// Un rechazo para la cadena a propósito, porque casi siempre hay algo que
// arreglar. Esto es lo que permite reanudarla una vez arreglado — sin ello,
// «bloqueado» sería un callejón sin salida.
export const retryVerifactuRecord = SIN_AEAT ? undefined : aeat.retryVerifactuRecord;

// El resumen de la mañana con lo que hay que preparar para MAÑANA. Existe
// porque el panel solo avisa si alguien entra, y el día que no se entra es
// justo el día en que hace falta. Sale a las 9:00 para que quede jornada por
// delante: a las 20:00 ya no se puede llamar a un cliente que no ha firmado.
export { sendDailyDigest, previewDailyDigest } from './alerts/sendDailyDigest';

/**
 * El aviso de las 10:00 con el WhatsApp ya redactado para quien devuelve mañana.
 *
 * ⚠️ **No es el resumen con otra hora**, aunque desde el 27 de noviembre de 2026
 * salgan a una hora de distancia. Aquél cuenta por correo lo que hay que
 * preparar; éste trae por Telegram el mensaje que hay que mandarle a una
 * persona. Sale **el día antes** porque es cuando se puede vender una prórroga,
 * y por la mañana para que quede jornada por delante — a las 17:00 una prórroga
 * que necesita una llamada de vuelta se quedaba sin día hábil.
 */
export { sendReturnReminders, previewReturnReminders } from './alerts/sendReturnReminders';

/**
 * Quién está autorizado, escrito DENTRO del token.
 *
 * ⚠️ **Existe porque las reglas de Storage no pueden leer Firestore**, así que
 * no hay forma de que comprueben `authorizedUsers` por su cuenta. Ver la nota
 * larga en `auth-claims.ts`: es lo que hace que «autenticado» deje de significar
 * «autorizado» en el único sitio donde significaba eso.
 */
export { syncAuthClaims, onAuthorizedUserChanged } from './auth-claims';

/**
 * La API de la web pública. Tres endpoints de LECTURA, sin autenticación, y dos
 * callables de administrador para publicar fotos.
 *
 * ⚠️ **Firestore sigue cerrado a cal y canto.** La web no lee `vehicles` ni
 * ninguna otra colección: pregunta aquí y estas functions devuelven una **lista
 * blanca** de campos —`public/mapper.ts`, que es el único sitio por el que algo
 * puede salir a internet—. Abrir `allow read: if resource.data.publicEnabled`
 * habría sido una línea y habría publicado la póliza del seguro, el bastidor y
 * el porcentaje que se lleva el dueño de un coche cedido.
 */
export {
  publicVehicles,
  publicVehicleDetail,
  checkPublicAvailability,
  createBookingRequest,
  createContactRequest,
  /**
   * ⚠️ **La ÚNICA pública que puede acabar cobrando dinero**, así que lleva
   * bandera propia por entorno (`VELTO_WEB_SIGNAL_PAYMENT_ENABLED`) y en
   * producción está apagada. Con ella en `false` contesta `403` sin mirar
   * siquiera la solicitud.
   */
  createSignalPayment
} from './public/api';
export { publishVehiclePhoto, unpublishVehiclePhoto } from './public/publishVehiclePhoto';
export { trackWebVisit } from './public/trackWebVisit';
