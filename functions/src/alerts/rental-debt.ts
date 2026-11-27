/**
 * Qué falta por cobrar de un alquiler, para el aviso de la devolución.
 *
 * Lo pidió Dorel el 27 de noviembre de 2026, al plantear las **entregas a
 * crédito** de los clientes de gate2fly: se llevan el coche sin pagar y pagan al
 * terminar, así que el día antes de la devolución es exactamente cuando hace
 * falta saber que hay dinero que cobrar en la entrega del coche.
 *
 * ⚠️ **Hasta hoy el aviso NO lo decía, y era una decisión escrita, no un
 * olvido** (ver el final de `docs/avisos-telegram.md`): mezclar el cobro con el
 * mensaje de la prórroga convierte un aviso comercial en uno de cobro. Lo que
 * cambia la decisión es que con entregas a crédito el dato ya no es un extra.
 * Lo que **no** cambia: la cifra va en la **cabecera**, la parte que lee Dorel,
 * y nunca dentro del `<pre>` que se copia al cliente.
 *
 * ⚠️ **ES GEMELA de `src/app/shared/utils/rental-debt.util.ts`**, y la
 * duplicación es deliberada: las functions son otra build y no comparten módulo
 * con la aplicación, igual que el IVA, la curva de precios y el calendario de
 * disponibilidad. **Si cambia la regla allí, cambia aquí** — y los tests de las
 * dos afirman los mismos casos. Lo que aquí no se copia son los rótulos y el
 * `moment`: eso es de la pantalla del panel.
 */

/** El redondeo al céntimo, como `roundMoney()` en la aplicación. */
function alCentimo(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * Lo que queda por cobrar del alquiler, o `0` si no queda nada.
 *
 * ⚠️ **Se mira `status`, no la resta de importes.** Son **tres** casos donde una
 * resta solo ve dos: `waived` —no se pide, y es una decisión del operador—,
 * `paid` y `pending`. Con la resta, una señal renunciada y una cobrada dan lo
 * mismo por casualidad, y el día que dejen de darlo el aviso miente.
 *
 * ⚠️ **Sale de `initialPayment` y `remainingPayment`, NUNCA de
 * `paymentSummary`.** Aquella es la copia desnormalizada que existe para pintar
 * rápido y que **se queda vieja respondiendo `0` en vez de fallar** — o sea que
 * el aviso diría «nada pendiente» de un alquiler sin cobrar, que es justo el
 * caso para el que se añade. Estos dos los mantienen al día la creación y la
 * edición, en el mismo `writeBatch` que mueve el dinero.
 *
 * ⚠️ **La fianza NO entra.** «Pendiente de cobro» significa aquí lo mismo que en
 * la ficha de la reserva y en el panel: el dinero del **alquiler**. Una fianza
 * pendiente no es un alquiler sin cobrar, y sumarlas daría una cifra que no
 * cuadra con ninguna de las dos pantallas.
 */
export function pendienteDeCobro(r: Record<string, unknown>): number {
  const inicial = r['initialPayment'] as Record<string, unknown> | undefined;
  const resto = r['remainingPayment'] as Record<string, unknown> | undefined;

  const vivo = (p: Record<string, unknown> | undefined): number => {
    if (p?.['status'] !== 'pending') return 0;
    const pedido = Number(p['requiredAmount']) || 0;
    const pagado = Number(p['paidAmount']) || 0;
    return Math.max(0, pedido - pagado);
  };

  return alCentimo(vivo(inicial) + vivo(resto));
}
