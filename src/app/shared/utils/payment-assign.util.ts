/**
 * Atar un cobro suelto a la reserva a la que pertenece.
 *
 * ⚠️ **Existe porque el dinero se quedaba fuera de su alquiler.** Dorel lo
 * contó el 16 de diciembre de 2026 con un caso real de producción: cobró 600 €
 * con un cobro libre, después apuntó el cobro en la reserva «como si fuera
 * ése», y el cobro libre se quedó suelto. Resultado medido en
 * `rentalcar-veltomobility`: **1.200 € en los libros y 600 € reales**.
 *
 * ⚠️ **Es el hermano general de `signal-adoption.util.ts`.** Aquél adopta la
 * señal pagada de una pre-reserva al convertirla, y lo hace automáticamente
 * porque la solicitud guarda su `signalPaymentId`. Aquí no hay ningún vínculo
 * guardado: lo pone una persona, así que lo que esto decide es **qué se le
 * puede dejar hacer**.
 *
 * ⚠️ **Y asignar NO es solo escribir `reservationId`.** Lo que hace que el
 * dinero cuente es el `type`: `calculateReservationPaymentSummary()` suma por
 * tipo, y un cobro atado a la reserva pero con `type: 'free_payment'` saldría
 * en «otros» sin tocar `remainingPaid` — la reserva seguiría sin poder
 * cerrarse, que es el mismo fallo que ya costó D-5 con `rental_payment`.
 */

import { Payment, PaymentDirection, PaymentType } from '@shared/models/payment.model';
import { WorkflowDecision } from '@shared/utils/reservation-workflow.util';
import { roundMoney } from '@shared/utils/payment-summary.util';

const ALLOW: WorkflowDecision = { ok: true };
function deny(reason: string): WorkflowDecision {
  return { ok: false, reason };
}

/**
 * A qué conceptos se puede asignar un cobro suelto.
 *
 * ⚠️ **`rental_payment` queda FUERA, y no por olvido.** Ese tipo no es un
 * concepto: significa «cóbralo todo de una vez» y `distributeRentalPayment()`
 * lo reparte entre señal y resto. Pero aquí lo que se mueve es un **documento**,
 * y un documento solo puede ser una fila: ofrecerlo sería ofrecer partir un
 * cobro en dos, que es justo lo que no se puede hacer. Si el dinero cubre señal
 * y resto, se asigna a una y el resto se cobra aparte.
 *
 * ⚠️ **Y las devoluciones y retenciones tampoco están.** Van en dirección
 * contraria; meterlas aquí dejaría una fila que resta donde el operador creía
 * sumar.
 */
export const ASSIGNABLE_TYPES: PaymentType[] = [
  'initial_payment',
  'remaining_payment',
  'deposit',
  'delivery_fee',
  'collection_fee',
  'extra_km',
  'extra_fuel',
  'refuel_penalty',
  'extra_cleaning',
  'extra_damage',
  'extra_fine',
  'extra_other'
];

/**
 * La dirección que le toca a un tipo.
 *
 * ⚠️ **Se deriva, no se conserva la que traía.** `calculateReservationPaymentSummary()`
 * usa `direction === 'refund'` para los totales devueltos: una fila asignada
 * con la dirección de antes contaría donde no debe.
 */
export function directionForType(type: PaymentType): PaymentDirection {
  if (type === 'deposit_refund') return 'refund';
  if (type === 'deposit_retention') return 'retention';
  return 'income';
}

/** Lo poco que hace falta mirar de un cobro para decidir si se asigna. */
export type AssignablePayment = Pick<
  Payment,
  'id' | 'type' | 'direction' | 'status' | 'amount' | 'paidAmount' | 'reservationId'
> & { refundedAmount?: number };

/**
 * ¿Se puede asignar este cobro a una reserva?
 *
 * Cada negativa tiene detrás una consecuencia concreta, no una manía.
 */
export function canAssignPayment(payment: AssignablePayment | null | undefined): WorkflowDecision {
  if (!payment) return deny('payments.assign.denied.notFound');

  /**
   * Ya es de una reserva. Asignarlo aquí no lo duplicaría: lo **movería**,
   * dejando a la reserva anterior con su cobro contado y sin la fila que lo
   * acredita. Un cobro pertenece a un alquiler y solo a uno. Es la misma razón
   * que `canAdoptSignalPayment()`.
   */
  if (payment.reservationId) return deny('payments.assign.denied.alreadyAttached');

  /**
   * Un cobro cancelado no es dinero. Asignarlo sembraría en la reserva un
   * concepto que el resumen descarta, así que quedaría exigido y nadie podría
   * cobrarlo nunca.
   */
  if (payment.status === 'cancelled') return deny('payments.assign.denied.cancelled');

  /**
   * ⚠️ **Una devolución o una retención no se asignan.** Llevan importe y van
   * en dirección contraria: metidas en una reserva restarían donde el operador
   * creía sumar. Es la misma trampa que `receipt-core.ts` tiene que esquivar
   * para no emitir un recibo de una devolución.
   */
  if (payment.direction === 'refund' || payment.direction === 'retention') {
    return deny('payments.assign.denied.notACharge');
  }

  return ALLOW;
}

/**
 * Lo que de verdad ha entrado por este cobro.
 *
 * ⚠️ Descuenta lo devuelto, igual que `sumPaid()` y `netPaidOf()`: un pago
 * parcialmente devuelto sigue en `paid` por el resto, así que mirar solo
 * `paidAmount` daría por entrado un dinero que volvió a la tarjeta.
 */
export function netPaidOfPayment(payment: AssignablePayment): number {
  const cobrado = Number(payment.paidAmount) || 0;
  const devuelto = Number(payment.refundedAmount) || 0;
  return roundMoney(Math.max(0, cobrado - devuelto));
}

/** Una fila de la reserva que ya ocupa el concepto al que se quiere asignar. */
export interface FilaDelConcepto {
  id?: string;
  type: PaymentType;
  status: string;
  amount?: number;
  paidAmount?: number;
}

/** Qué pasa con la fila sembrada que ya ocupa ese concepto. */
export type ChoqueDeConcepto =
  /** No hay ninguna: la asignada es la única. */
  | { clase: 'libre' }
  /** Hay una sembrada SIN dinero dentro: se absorbe. */
  | { clase: 'absorbe'; fila: FilaDelConcepto }
  /** Hay una sembrada CON dinero: eso es el duplicado, y no se asigna. */
  | { clase: 'duplicado'; fila: FilaDelConcepto; yaCobrado: number };

/**
 * ¿Qué hay ya en ese concepto de la reserva?
 *
 * ⚠️ **La fila sembrada se ABSORBE, no convive.** La tarjeta de dinero de la
 * reserva suma los `amount` de las filas, así que dos filas de señal de 50 €
 * harían que dijera que la reserva exige 100 € mientras el resumen dice 50 —
 * exactamente la contradicción que la tarjeta única vino a quitar.
 *
 * ⚠️ **Y solo se absorbe la que está VACÍA.** Si la fila del concepto ya tiene
 * dinero dentro, eso no es una fila que estorbe: es un segundo apunte del mismo
 * dinero, o sea el duplicado. Ahí no se asigna nada — se diagnostica y se dice,
 * porque cancelar una fila con dinero haría desaparecer de los libros un cobro
 * que puede ser real.
 */
export function choqueDeConcepto(
  filasDeLaReserva: FilaDelConcepto[],
  type: PaymentType
): ChoqueDeConcepto {
  const vivas = filasDeLaReserva.filter(p => p.type === type && p.status !== 'cancelled');
  if (!vivas.length) return { clase: 'libre' };

  const conDinero = vivas.find(p => (Number(p.paidAmount) || 0) > 0);
  if (conDinero) {
    return {
      clase: 'duplicado',
      fila: conDinero,
      yaCobrado: roundMoney(Number(conDinero.paidAmount) || 0)
    };
  }

  return { clase: 'absorbe', fila: vivas[0] };
}

/**
 * Los campos que hay que escribirle al cobro para que pase a ser de esta
 * reserva.
 *
 * ⚠️ **`isFreePayment` NO se quita aquí, y no es un olvido.** Quitarlo necesita
 * el centinela `deleteField()`, que es un objeto con propiedades propias: si
 * viajara dentro de este mapa, cualquiera que lo recorriera para limpiarlo lo
 * dejaría en `{}` y Firestore escribiría un mapa vacío en vez de borrar el
 * campo. Lo añade quien escribe, **después** de limpiar. Misma regla que
 * `adoptedSignalFields()`.
 *
 * ⚠️ **`payerName`, `payerEmail` y `payerPhone` se CONSERVAN.** Son lo que el
 * operador escribió sobre quién entregó el dinero, y eso puede diferir
 * legítimamente del arrendatario —una empresa pagando por un empleado—. Además
 * `payerName` sale impreso detrás de «Recibido de» en el recibo: borrarlo
 * cambiaría en silencio lo que dice un papel ya emitido.
 *
 * ⚠️ **Y el concepto pasa a ser el TIPO, no una frase.** `PaymentConceptPipe`
 * lo traduce al leerlo, así que un operador rumano no se encuentra «Resto
 * alquiler» en castellano. Es lo que ya hace la adopción de la señal.
 */
export function assignedPaymentFields(
  reservationId: string,
  type: PaymentType,
  reservation: {
    clientId?: string;
    vehicleId?: string;
    clientSnapshot?: unknown;
    vehicleSnapshot?: unknown;
    pickupDateTime?: unknown;
    returnDateTime?: unknown;
    totalDays?: number;
    pricingSnapshot?: { finalPrice?: number };
  }
): Record<string, unknown> {
  return {
    reservationId,
    type,
    concept: type,
    direction: directionForType(type),
    clientId: reservation.clientId,
    vehicleId: reservation.vehicleId,
    clientSnapshot: reservation.clientSnapshot,
    vehicleSnapshot: reservation.vehicleSnapshot,
    /**
     * El mismo bloque que llevan las filas sembradas. Sin él, la fila asignada
     * sería la única de la reserva que no sabe decir de qué alquiler es cuando
     * se mira desde la lista de Pagos — y el recibo en PDF lee el pago, no la
     * reserva.
     */
    reservationSnapshot: {
      pickupDateTime: reservation.pickupDateTime,
      returnDateTime: reservation.returnDateTime,
      totalDays: reservation.totalDays,
      finalPrice: reservation.pricingSnapshot?.finalPrice || 0
    }
  };
}
