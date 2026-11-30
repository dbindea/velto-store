import { describe, it, expect } from 'vitest';
import {
  appliedPaidAmount,
  chargeAccepted,
  eurosDeDsAmount,
  isRefundNotification,
  outstandingAmount
} from './redsys-charge-core';

describe('outstandingAmount — lo que queda, no el total', () => {
  it('sin nada cobrado, lo pendiente es el total', () => {
    expect(outstandingAmount({ amount: 50, paidAmount: 0, pendingAmount: 50 })).toBe(50);
  });

  it('con 20 ya cobrados de 50, el enlace tiene que ir por 30', () => {
    // Es el fallo: iba por 50 y el cliente pagaba 70 € por un concepto de 50.
    expect(outstandingAmount({ amount: 50, paidAmount: 20, pendingAmount: 30 })).toBe(30);
  });

  it('respalda restando si la fila no lleva pendingAmount', () => {
    expect(outstandingAmount({ amount: 50, paidAmount: 20 })).toBe(30);
  });

  it('nunca es negativo, aunque se haya cobrado de más', () => {
    expect(outstandingAmount({ amount: 50, paidAmount: 70, pendingAmount: -20 })).toBe(0);
  });

  it('un pago entero ya cobrado no deja nada pendiente', () => {
    expect(outstandingAmount({ amount: 50, paidAmount: 50, pendingAmount: 0 })).toBe(0);
  });

  it('redondea al céntimo', () => {
    expect(outstandingAmount({ amount: 108.9, paidAmount: 50 })).toBe(58.9);
  });
});

describe('chargeAccepted — 0000 a 0099, y solo eso', () => {
  it('acepta el rango del cobro', () => {
    for (const c of ['0000', '0001', '0050', '0099']) {
      expect(chargeAccepted(c), c).toBe(true);
    }
  });

  it('RECHAZA el rango de la devolución', () => {
    // `/^0[0-9][0-9][0-9]$/` los daba por buenos, y un aviso de devolución
    // aceptada dejaba el pago en `paid` con 0 pendiente: la devolución se
    // deshacía sola en los libros con el dinero ya fuera del banco.
    for (const c of ['0900', '0950', '0999']) {
      expect(chargeAccepted(c), c).toBe(false);
    }
  });

  it('rechaza una denegación', () => {
    expect(chargeAccepted('0180')).toBe(false);
    expect(chargeAccepted('9998')).toBe(false);
  });

  it('rechaza el hueco y la basura', () => {
    expect(chargeAccepted('')).toBe(false);
    expect(chargeAccepted(undefined)).toBe(false);
    expect(chargeAccepted(null)).toBe(false);
    expect(chargeAccepted('SIS0051')).toBe(false);
  });
});

describe('isRefundNotification', () => {
  it('reconoce el tipo 3', () => {
    expect(isRefundNotification({ Ds_TransactionType: '3' })).toBe(true);
    expect(isRefundNotification({ Ds_TransactionType: '03' })).toBe(true);
  });

  it('una autorización no lo es', () => {
    expect(isRefundNotification({ Ds_TransactionType: '0' })).toBe(false);
  });

  it('sin el campo, no se supone que sea devolución', () => {
    expect(isRefundNotification({})).toBe(false);
  });
});

describe('appliedPaidAmount — suma lo cobrado, no pisa con el total', () => {
  it('un cobro entero deja el pago cuadrado', () => {
    expect(appliedPaidAmount({ amount: 50, paidAmount: 0, pendingAmount: 50 }, '5000')).toBe(50);
  });

  it('el segundo tramo se SUMA al primero', () => {
    // 20 en efectivo + 30 en tarjeta = 50. Poniendo `paidAmount = amount`
    // salía 50 igual, pero por casualidad: con cualquier otro reparto se
    // perdía la diferencia.
    expect(appliedPaidAmount({ amount: 50, paidAmount: 20, pendingAmount: 30 }, '3000')).toBe(50);
  });

  it('el importe lo manda el banco, no la fila', () => {
    // Si el cliente pagó 10 de los 30 pendientes, se apuntan 10.
    expect(appliedPaidAmount({ amount: 50, paidAmount: 20, pendingAmount: 30 }, '1000')).toBe(30);
  });

  it('sin importe utilizable cae a lo PENDIENTE, nunca al total', () => {
    expect(appliedPaidAmount({ amount: 50, paidAmount: 20, pendingAmount: 30 }, '')).toBe(50);
    expect(appliedPaidAmount({ amount: 50, paidAmount: 20, pendingAmount: 30 }, undefined)).toBe(50);
  });

  it('redondea al céntimo', () => {
    expect(appliedPaidAmount({ amount: 108.9, paidAmount: 50 }, '5890')).toBe(108.9);
  });
});

/**
 * ⚠️ **El aviso de la pasarela trae los CÉNTIMOS**, y desde el 30 de noviembre
 * de 2026 ese importe lo lee también el aviso de Telegram de un cobro huérfano.
 * Una segunda división suelta es cómo ese aviso acabaría anunciando 5.000 € de
 * un cobro de cincuenta, así que la conversión vive aquí y se prueba aquí.
 */
describe('eurosDeDsAmount — céntimos a euros, y null cuando no hay importe', () => {
  it('pasa de céntimos a euros', () => {
    expect(eurosDeDsAmount('5000')).toBe(50);
    expect(eurosDeDsAmount(32695)).toBe(326.95);
    expect(eurosDeDsAmount('1')).toBe(0.01);
  });

  /**
   * `null` y no `0`: son dos cosas distintas —«el aviso no trae importe» y «el
   * importe es cero»— y quien llama decide. El aviso se calla la cifra; el
   * cálculo de lo cobrado se cae a lo pendiente, que es lo que ya probaba el
   * test de arriba.
   */
  /**
   * ⚠️ **Las dos funciones son correctas y contestan cosas DISTINTAS**, y
   * confundirlas costó seis semanas de avisos con la cifra inflada: el aviso de
   * Telegram usaba `appliedPaidAmount()`, que es el **acumulado de la fila**
   * —correcto para `update.paidAmount`—, cuando lo que un aviso tiene que decir
   * es lo que el banco **acaba de cargar**.
   *
   * Es la clase de fallo que un test de función pura no caza, porque las dos
   * pasan sus tests: lo equivocado era la llamada. Así que lo que se fija aquí
   * es la **diferencia**, al lado de las dos, con el caso real que las separa.
   */
  it('NO es lo mismo que el acumulado de la fila, y por eso existe', () => {
    const fila = { amount: 50, paidAmount: 20, pendingAmount: 30 };

    // A la pasarela se le pidieron 30 € y el banco cargó 30 €.
    expect(outstandingAmount(fila)).toBe(30);
    expect(eurosDeDsAmount('3000')).toBe(30);

    // La fila queda saldada en 50: eso es lo que se guarda, no lo que se anuncia.
    expect(appliedPaidAmount(fila, '3000')).toBe(50);
  });

  it('lo que no se puede leer es null, no cero', () => {
    expect(eurosDeDsAmount('')).toBeNull();
    expect(eurosDeDsAmount(undefined)).toBeNull();
    expect(eurosDeDsAmount(null)).toBeNull();
    expect(eurosDeDsAmount('cero')).toBeNull();
    expect(eurosDeDsAmount('0')).toBeNull();
    expect(eurosDeDsAmount(-100)).toBeNull();
  });
});
