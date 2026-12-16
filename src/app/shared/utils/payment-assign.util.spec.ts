import { describe, expect, it } from 'vitest';
import {
  ASSIGNABLE_TYPES,
  AssignablePayment,
  assignedPaymentFields,
  canAssignPayment,
  choqueDeConcepto,
  directionForType,
  netPaidOfPayment
} from './payment-assign.util';

function cobro(p: Partial<AssignablePayment> = {}): AssignablePayment {
  return {
    id: 'p1',
    type: 'free_payment',
    direction: 'income',
    status: 'paid',
    amount: 600,
    paidAmount: 600,
    ...p
  } as AssignablePayment;
}

describe('canAssignPayment', () => {
  it('un cobro libre pagado y suelto se puede asignar', () => {
    // Es el caso real de producción: 600 €, Redsys, sin reserva.
    expect(canAssignPayment(cobro()).ok).toBe(true);
  });

  it('uno pendiente también: lo que se evita es la fila duplicada', () => {
    // Mismo razonamiento que la adopción de la señal, que se adopta esté
    // pagada o no.
    expect(canAssignPayment(cobro({ status: 'pending', paidAmount: 0 })).ok).toBe(true);
  });

  it('uno fallido también: una tarjeta denegada sigue siendo el concepto', () => {
    expect(canAssignPayment(cobro({ status: 'failed', paidAmount: 0 })).ok).toBe(true);
  });

  it('uno que YA es de una reserva, no: se movería, no se duplicaría', () => {
    const d = canAssignPayment(cobro({ reservationId: 'r1' }));
    expect(d.ok).toBe(false);
    expect(d.reason).toBe('payments.assign.denied.alreadyAttached');
  });

  it('uno cancelado, no: quedaría exigido y nadie podría cobrarlo nunca', () => {
    expect(canAssignPayment(cobro({ status: 'cancelled' })).reason).toBe(
      'payments.assign.denied.cancelled'
    );
  });

  it('una DEVOLUCIÓN no se asigna: restaría donde el operador cree que suma', () => {
    expect(canAssignPayment(cobro({ direction: 'refund' })).reason).toBe(
      'payments.assign.denied.notACharge'
    );
  });

  it('una RETENCIÓN de fianza tampoco', () => {
    expect(canAssignPayment(cobro({ direction: 'retention' })).reason).toBe(
      'payments.assign.denied.notACharge'
    );
  });

  it('sin cobro, se dice', () => {
    expect(canAssignPayment(null).reason).toBe('payments.assign.denied.notFound');
  });
});

describe('ASSIGNABLE_TYPES', () => {
  /**
   * ⚠️ El caso que más importa de esta lista: `rental_payment` no es un
   * concepto, es «cóbralo todo de una vez», y se reparte entre dos filas. Aquí
   * se mueve un documento, y un documento solo puede ser una fila.
   */
  it('NO ofrece «rental_payment»: no se puede partir un cobro en dos', () => {
    expect(ASSIGNABLE_TYPES).not.toContain('rental_payment');
  });

  it('no ofrece devoluciones ni retenciones', () => {
    expect(ASSIGNABLE_TYPES).not.toContain('deposit_refund');
    expect(ASSIGNABLE_TYPES).not.toContain('deposit_retention');
  });

  it('no se puede asignar a «cobro libre», que es de donde viene', () => {
    expect(ASSIGNABLE_TYPES).not.toContain('free_payment');
  });

  it('ofrece los conceptos del alquiler, que son los que mueven el saldo', () => {
    expect(ASSIGNABLE_TYPES).toContain('initial_payment');
    expect(ASSIGNABLE_TYPES).toContain('remaining_payment');
    expect(ASSIGNABLE_TYPES).toContain('deposit');
  });
});

describe('directionForType', () => {
  it('los cobros entran', () => {
    expect(directionForType('remaining_payment')).toBe('income');
    expect(directionForType('extra_damage')).toBe('income');
  });

  it('una devolución y una retención no', () => {
    expect(directionForType('deposit_refund')).toBe('refund');
    expect(directionForType('deposit_retention')).toBe('retention');
  });
});

describe('netPaidOfPayment', () => {
  it('descuenta lo ya devuelto', () => {
    expect(netPaidOfPayment(cobro({ paidAmount: 600, refundedAmount: 100 }))).toBe(500);
  });

  it('nunca es negativo', () => {
    expect(netPaidOfPayment(cobro({ paidAmount: 50, refundedAmount: 80 }))).toBe(0);
  });
});

/**
 * Lo que decide si la asignación es limpia o si lo que hay delante es un
 * duplicado. Es el nudo del caso real.
 */
describe('choqueDeConcepto', () => {
  it('sin fila de ese concepto, la asignada es la única', () => {
    expect(choqueDeConcepto([], 'remaining_payment')).toEqual({ clase: 'libre' });
  });

  it('una fila sembrada VACÍA se absorbe', () => {
    // Si conviviera, la tarjeta de la reserva sumaría los dos `amount` y diría
    // que exige el doble.
    const r = choqueDeConcepto(
      [{ id: 'sembrada', type: 'remaining_payment', status: 'pending', amount: 600, paidAmount: 0 }],
      'remaining_payment'
    );
    expect(r.clase).toBe('absorbe');
  });

  /**
   * ⚠️ **El caso de producción**: la fila sembrada tenía 600 € apuntados a
   * mano y el cobro real andaba suelto. Asignar encima habría dejado 1.200 €
   * en los libros con 600 € reales.
   */
  it('una fila sembrada CON dinero es un duplicado y NO se asigna', () => {
    const r = choqueDeConcepto(
      [{ id: 'sembrada', type: 'remaining_payment', status: 'paid', amount: 600, paidAmount: 600 }],
      'remaining_payment'
    );
    expect(r.clase).toBe('duplicado');
    if (r.clase === 'duplicado') {
      expect(r.yaCobrado).toBe(600);
      expect(r.fila.id).toBe('sembrada');
    }
  });

  it('una fila cancelada no estorba: el resumen ya la descarta', () => {
    expect(
      choqueDeConcepto(
        [{ id: 'x', type: 'remaining_payment', status: 'cancelled', amount: 600, paidAmount: 600 }],
        'remaining_payment'
      )
    ).toEqual({ clase: 'libre' });
  });

  it('solo mira el concepto al que se asigna, no los demás', () => {
    const r = choqueDeConcepto(
      [{ id: 'senal', type: 'initial_payment', status: 'paid', amount: 50, paidAmount: 50 }],
      'remaining_payment'
    );
    expect(r.clase).toBe('libre');
  });
});

describe('assignedPaymentFields', () => {
  const reserva = {
    clientId: 'c1',
    vehicleId: 'v1',
    clientSnapshot: { fullName: 'Ana Bindea' },
    vehicleSnapshot: { brand: 'Dacia', model: 'Duster', plateNumber: '4928LKL' },
    pickupDateTime: { seconds: 1, nanoseconds: 0 },
    returnDateTime: { seconds: 2, nanoseconds: 0 },
    totalDays: 30,
    pricingSnapshot: { finalPrice: 600 }
  };

  it('escribe la reserva, el tipo y la dirección derivada', () => {
    const f = assignedPaymentFields('r1', 'remaining_payment', reserva);
    expect(f['reservationId']).toBe('r1');
    expect(f['type']).toBe('remaining_payment');
    expect(f['direction']).toBe('income');
  });

  /**
   * ⚠️ El concepto se guarda como el TIPO: `PaymentConceptPipe` lo traduce al
   * leerlo, así que un operador rumano no se encuentra «Resto alquiler» en
   * castellano.
   */
  it('el concepto es el tipo, no una frase en castellano', () => {
    expect(assignedPaymentFields('r1', 'remaining_payment', reserva)['concept']).toBe(
      'remaining_payment'
    );
  });

  it('copia los snapshots, que es lo que lee el recibo en PDF', () => {
    const f = assignedPaymentFields('r1', 'remaining_payment', reserva) as any;
    expect(f.vehicleSnapshot.plateNumber).toBe('4928LKL');
    expect(f.reservationSnapshot.totalDays).toBe(30);
    expect(f.reservationSnapshot.finalPrice).toBe(600);
  });

  /**
   * ⚠️ El centinela `deleteField()` NO puede viajar aquí dentro: un limpiador
   * que lo recorriera lo dejaría en `{}` y Firestore escribiría un mapa vacío
   * en vez de borrar. Lo añade quien escribe, después de limpiar.
   */
  it('NO trae isFreePayment: lo quita quien escribe, después de limpiar', () => {
    expect('isFreePayment' in assignedPaymentFields('r1', 'deposit', reserva)).toBe(false);
  });
});
