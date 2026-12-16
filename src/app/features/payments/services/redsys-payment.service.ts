/**
 * Redsys Payment Service (Frontend).
 * 
 * This service does NOT handle any Redsys secrets.
 * All signing, merchant config, and secret keys are in Cloud Functions.
 * 
 * The frontend only:
 * - Calls a Cloud Function to get a payment URL/form data
 * - Receives webhook notifications indirectly via Firestore updates from the backend
 * 
 * Never include REDSYS_SECRET_KEY, REDSYS_MERCHANT_CODE, etc. in this file
 * or any other frontend code.
 */

import { Injectable, inject } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { Observable, from } from 'rxjs';
import { map } from 'rxjs/operators';
import { Payment } from '@shared/models/payment.model';
import { Firestore, doc, getDoc } from '@angular/fire/firestore';

export interface RedsysLinkResponse {
  paymentUrl?: string;
  formData?: { [key: string]: string };
  reference: string;
}

@Injectable({ providedIn: 'root' })
export class RedsysPaymentService {
  private functions = inject(Functions);
  private firestore = inject(Firestore);

  /**
   * Check if Redsys is configured (Cloud Function exists and is reachable).
   * This is a soft check - we just attempt the call and handle errors.
   */
  isAvailable(): boolean {
    // Without trying to call the function, we can only assume it's available
    // The actual check happens when createRedsysPaymentLink is called
    return true;
  }

  /**
   * Create a Redsys payment link for a payment.
   * Calls the Cloud Function which holds all secrets.
   */
  async createRedsysPaymentLink(paymentId: string): Promise<RedsysLinkResponse> {
    try {
      const fn = httpsCallable<{ paymentId: string }, RedsysLinkResponse>(
        this.functions,
        'createRedsysPaymentLink'
      );
      const result = await fn({ paymentId });
      return result.data;
    } catch (error: any) {
      // The function may not be deployed yet - this is expected during MVP
      if (error.code === 'functions/not-found') {
        // ⚠️ Clave i18n, no una frase: el componente PEGA este mensaje al
        // aviso que ve el operador, así que en español duro un compañero
        // rumano leía castellano justo cuando algo falla.
        throw new Error('payments.errors.redsysNotConfigured');
      }
      throw error;
    }
  }

  /**
   * Devolver a la tarjeta parte o todo de un cobro hecho con Redsys.
   *
   * ⚠️ **Aquí no se decide nada, y eso es deliberado.** Quién puede, cuánto
   * puede y contra qué operación lo decide la Cloud Function leyendo el pago de
   * Firestore: el importe que mande esta pantalla es una petición, no una orden.
   * Si la decisión viviera aquí, cualquiera con la consola del navegador abierta
   * podría pedir la devolución de un importe que nunca se cobró.
   *
   * ⚠️ **Y no se reintenta solo.** Un fallo de red después de que el banco haya
   * aceptado es indistinguible desde aquí de un fallo antes: reintentar sería
   * arriesgarse a devolver dos veces. Si falla, lo dice y para — quien decide
   * volver a intentarlo es una persona, mirando antes el extracto.
   */
  async refundRedsysPayment(
    paymentId: string,
    amount: number,
    reason?: string
  ): Promise<{ refunded: number; remaining: number; authorizationCode?: string }> {
    try {
      const fn = httpsCallable<
        { paymentId: string; amount: number; reason?: string },
        { refunded: number; remaining: number; authorizationCode?: string }
      >(this.functions, 'refundRedsysPayment');
      const result = await fn({ paymentId, amount, reason });
      return result.data;
    } catch (error: any) {
      if (error.code === 'functions/not-found') {
        throw new Error('payments.errors.redsysNotConfigured');
      }
      // El backend manda claves i18n en el mensaje; se dejan pasar tal cual para
      // que el operador lea el motivo real y no un «error» genérico.
      throw error;
    }
  }

  /**
   * Abre la pasarela **enviando un POST**, que es la única forma que Redsys
   * admite.
   *
   * Vive aquí y no en el componente porque lo necesitan dos pantallas —el cobro
   * libre y las filas pendientes de una reserva— y es justo el detalle que ya
   * se hizo mal una vez: se abría `paymentUrl` con un GET, sin parámetros, y el
   * cliente aterrizaba en una pantalla de error del banco. La firma y el
   * importe van en `formData`, así que **el formulario es el pago**.
   *
   * El formulario se crea, se envía y se retira: no queda nada en el DOM.
   *
   * ⚠️ **Quién abre decide la PESTAÑA, y no este método.** Lo contó Dorel el 1
   * de diciembre de 2026 pagando en producción: *«como la pasarela ha abierto
   * una nueva pestaña veo que queda la anterior con el Pagar — de nuevo o
   * actualizar y entonces sí que se queda cerrado»*.
   *
   * La causa no era que faltara nada: `Ds_Merchant_UrlOK` **ya** apunta a
   * `/pay/{id}`, así que la pasarela devuelve al cliente a nuestra pantalla —
   * pero a la pestaña que ella abrió, mientras la original se queda con el
   * botón que pintó al cargar. En el backoffice `_blank` es lo correcto: el
   * operador no quiere perder la ficha de la reserva. En la pantalla pública no
   * hay nada que perder y el cliente tiene que volver a la **suya**.
   */
  openGateway(link: RedsysLinkResponse, opciones?: { nuevaPestana?: boolean }): void {
    if (!link.paymentUrl || !link.formData) {
      throw new Error('payments.errors.redsysNoForm');
    }

    const form = document.createElement('form');
    form.method = 'POST';
    form.action = link.paymentUrl;
    if (opciones?.nuevaPestana !== false) form.target = '_blank';
    form.style.display = 'none';

    for (const [name, value] of Object.entries(link.formData)) {
      const input = document.createElement('input');
      input.type = 'hidden';
      input.name = name;
      input.value = value;
      form.appendChild(input);
    }

    document.body.appendChild(form);
    form.submit();
    form.remove();
  }

  /**
   * Get the current status of a Redsys payment.
   * Reads from Firestore (the backend updates it after webhook).
   */
  getRedsysPaymentStatus(paymentId: string): Observable<Payment | null> {
    const docRef = doc(this.firestore, `payments/${paymentId}`);
    return from(getDoc(docRef)).pipe(
      map(snap => snap.exists() ? { id: snap.id, ...snap.data() } as Payment : null)
    );
  }

  /**
   * ⚠️ **Aquí vivía `attachPaymentUrl()`, y se ha borrado.** No lo llamaba
   * nadie —comprobado con grep sobre `src/` y `functions/`—, y tenía tres
   * defectos que conviene dejar escritos para que no vuelva:
   *
   * 1. Escribía `'redsys.order'` **desde el frontend**, y ese campo es hoy la
   *    autoridad del backend: lo acuña `prepareRedsysCheckout` dentro de una
   *    transacción, junto a `issuedOrders`, y pisarlo por fuera es cómo se
   *    pierde un cobro.
   * 2. Su `order` era opcional, así que un `undefined` ahí daba
   *    `Cannot use 'undefined' as a Firestore value`.
   * 3. Escribía `status: 'pending'` a ciegas — el mismo despago que
   *    `estadoAlEmitirFormulario()` vino a cerrar en el backend.
   *
   * Lo que la pantalla necesita saber se lo dice la function al pedir el
   * formulario; no hace falta copiarlo en el documento.
   */
}