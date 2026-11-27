/**
 * Lo que falta por cobrar de un alquiler, para la cabecera del aviso.
 *
 * ⚠️ **Los casos son los MISMOS que afirma `rental-debt.util.spec.ts` en la
 * aplicación**, porque las dos piezas son gemelas y viven en builds distintas.
 * Si uno de los dos ficheros cambia de criterio y el otro no, el panel y el
 * aviso de Telegram contarán cosas distintas del mismo alquiler — que es peor
 * que cualquiera de las dos cifras por separado.
 */

import { describe, expect, it } from 'vitest';
import { pendienteDeCobro } from './rental-debt';

describe('pendienteDeCobro', () => {
  /**
   * ⚠️ **El caso de la entrega a crédito, que es para lo que existe.** No se le
   * pide señal —`waived`— y el precio entero vive en el resto, sin cobrar.
   */
  it('suma el alquiler entero cuando no se pidió señal y nada está cobrado', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'waived', requiredAmount: 0, paidAmount: 0 },
        remainingPayment: { status: 'pending', requiredAmount: 450, paidAmount: 0 }
      })
    ).toBe(450);
  });

  it('suma la señal y el resto cuando las dos están vivas', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'pending', requiredAmount: 50, paidAmount: 0 },
        remainingPayment: { status: 'pending', requiredAmount: 400, paidAmount: 0 }
      })
    ).toBe(450);
  });

  it('descuenta lo que ya ha entrado', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'paid', requiredAmount: 50, paidAmount: 50 },
        remainingPayment: { status: 'pending', requiredAmount: 400, paidAmount: 150 }
      })
    ).toBe(250);
  });

  it('un alquiler cobrado del todo no debe nada', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'paid', requiredAmount: 50, paidAmount: 50 },
        remainingPayment: { status: 'paid', requiredAmount: 400, paidAmount: 400 }
      })
    ).toBe(0);
  });

  /**
   * ⚠️ **Se mira `status`, no la resta.** Una señal `waived` con importe puesto
   * —que es lo que queda al bajar a 0 una señal ya decidida— no se debe: la
   * decisión del operador fue no pedirla. Con la resta, esto daría 50 €
   * pendientes que nadie puede cobrar.
   */
  it('lo renunciado no se debe, aunque tenga importe', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'waived', requiredAmount: 50, paidAmount: 0 },
        remainingPayment: { status: 'paid', requiredAmount: 400, paidAmount: 400 }
      })
    ).toBe(0);
  });

  /**
   * ⚠️ **La fianza NO entra**, y es la diferencia entre este número y el total
   * que el cliente tiene que sacar de la cartera. «Pendiente de cobro» significa
   * el dinero del **alquiler**, igual que en la ficha y en el panel.
   */
  it('ignora la fianza pendiente', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'paid', requiredAmount: 50, paidAmount: 50 },
        remainingPayment: { status: 'paid', requiredAmount: 400, paidAmount: 400 },
        deposit: { requiredAmount: 150, paidAmount: 0 }
      })
    ).toBe(0);
  });

  /**
   * ⚠️ **`paymentSummary` no se mira, y este test lo fija.** Es la copia
   * desnormalizada que se queda vieja **respondiendo `0`**: si alguien la
   * prefiriera «porque ya está calculada», el aviso diría «nada pendiente» de un
   * alquiler sin cobrar — justo el caso para el que se añadió la cifra.
   */
  it('no se cree a paymentSummary cuando contradice a los dos campos', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'waived', requiredAmount: 0, paidAmount: 0 },
        remainingPayment: { status: 'pending', requiredAmount: 450, paidAmount: 0 },
        paymentSummary: { totalPaid: 450, totalDue: 0 }
      })
    ).toBe(450);
  });

  it('redondea al céntimo en vez de arrastrar el flotante', () => {
    expect(
      pendienteDeCobro({
        initialPayment: { status: 'pending', requiredAmount: 0.1, paidAmount: 0 },
        remainingPayment: { status: 'pending', requiredAmount: 0.2, paidAmount: 0 }
      })
    ).toBe(0.3);
  });

  /**
   * ⚠️ **Una reserva sembrada a mano no tiene esos mapas**, y el aviso tiene que
   * salir igual: lo que no se puede afirmar es una deuda inventada.
   */
  it('sin los campos de cobro no se inventa una deuda', () => {
    expect(pendienteDeCobro({})).toBe(0);
    expect(pendienteDeCobro({ initialPayment: {}, remainingPayment: {} })).toBe(0);
    expect(
      pendienteDeCobro({
        remainingPayment: { status: 'pending', requiredAmount: 'cuatrocientos', paidAmount: null }
      })
    ).toBe(0);
  });

  /** Un pago de más no produce un negativo que luego se pinte como deuda. */
  it('lo cobrado de más no da un pendiente negativo', () => {
    expect(
      pendienteDeCobro({
        remainingPayment: { status: 'pending', requiredAmount: 400, paidAmount: 450 }
      })
    ).toBe(0);
  });
});
