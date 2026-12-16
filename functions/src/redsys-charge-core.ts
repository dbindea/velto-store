/**
 * Las decisiones de dinero del COBRO con tarjeta, aparte y sin dependencias.
 *
 * Es el gemelo de `redsys-refund-core.ts` y existe por lo mismo: lo que decide
 * cuánto se le cobra a una tarjeta y cuánto se apunta como cobrado tiene que
 * poder probarse sin levantar Firestore ni hablar con la pasarela.
 */

/** Un pago, con lo poco que hace falta mirar aquí. */
export interface ChargeablePayment {
  amount?: number;
  paidAmount?: number;
  pendingAmount?: number;
  status?: string;
}

/** Por qué no se puede emitir un formulario de cobro para este pago. */
export type ProblemaParaCobrar = 'paid' | 'cancelled' | 'nothing-due';

function roundMoney(value: number): number {
  return Math.round((Number(value) || 0) * 100) / 100;
}

/**
 * Lo que queda por cobrar de este pago, que es lo que hay que llevar a la
 * pasarela.
 *
 * ⚠️ **NO es `amount`, y confundirlos cobra de más.** Hasta el 15 de septiembre
 * de 2026 el enlace de pago llevaba el importe entero: un concepto de 50 € del
 * que el cliente ya había dejado 20 € en efectivo generaba un enlace de **50 €**,
 * así que pagaba 70 € por algo que valía 50. Y el webhook remataba poniendo
 * `paidAmount = amount`, de modo que los 20 € que sí entraron desaparecían del
 * registro: el dinero estaba en el banco y en los libros no.
 *
 * `pendingAmount` es el campo que la aplicación mantiene al día en cada cobro
 * parcial; se respalda restando por si alguna fila vieja no lo llevara.
 */
export function outstandingAmount(payment: ChargeablePayment): number {
  const total = roundMoney(payment.amount ?? 0);
  const pendiente = payment.pendingAmount;
  if (pendiente !== undefined && pendiente !== null && Number.isFinite(Number(pendiente))) {
    return Math.max(0, roundMoney(Number(pendiente)));
  }
  return Math.max(0, roundMoney(total - roundMoney(payment.paidAmount ?? 0)));
}

/**
 * ¿Ha aceptado Redsys el COBRO?
 *
 * ⚠️ **`0000`–`0099`, y ni un código más.** El webhook comprobaba
 * `/^0[0-9][0-9][0-9]$/`, que abarca hasta `0999` — y `0900`–`0999` es el rango
 * de una **devolución** aceptada, no de un cobro (ver `refundAccepted` en
 * `redsys-refund-core.ts`, que ya lo documentaba). Con la regla ancha, el aviso
 * de una devolución aceptada se leía como un cobro aprobado y dejaba el pago en
 * `paid` con 0 pendiente: la devolución se deshacía sola en los libros mientras
 * el dinero ya había salido del banco.
 *
 * El comentario del webhook decía «0000-0099 = approved» y el código decía otra
 * cosa. Aquí solo hay una.
 */
export function chargeAccepted(responseCode: string | number | undefined | null): boolean {
  if (responseCode === undefined || responseCode === null || responseCode === '') return false;
  const n = Number(responseCode);
  if (!Number.isFinite(n)) return false;
  return n >= 0 && n <= 99;
}

/**
 * ¿Este aviso es de una devolución y no de un cobro?
 *
 * `Ds_TransactionType` viaja firmado dentro del aviso: `0` es autorización y
 * `3` es devolución. Se mira **además** del código de respuesta porque son dos
 * hechos distintos —qué operación era y cómo fue— y con los dos no hace falta
 * acertar a la primera con el rango.
 */
export function isRefundNotification(params: Record<string, unknown>): boolean {
  const tipo = String(params?.['Ds_TransactionType'] ?? '').trim();
  return tipo === '3' || tipo === '03';
}

/**
 * Lo cobrado después de aplicar un aviso aprobado.
 *
 * ⚠️ **Se SUMA lo que cobró el banco, no se pisa con el total.** El importe lo
 * dice `Ds_Amount` —en céntimos y dentro de los parámetros firmados, así que es
 * lo que de verdad se cargó y no se puede falsear—, y sumarlo es lo único que
 * deja cuadrar un pago cobrado en dos veces.
 *
 * Sumar es seguro porque el webhook sale antes si el pago ya está `paid`: un
 * reenvío de Redsys sobre un pago cerrado no vuelve a entrar aquí.
 *
 * Si el aviso no trae importe utilizable se cae a lo pendiente, que es lo que
 * se le pidió a la pasarela — nunca al total, que es de donde venía el fallo.
 */
export function appliedPaidAmount(
  payment: ChargeablePayment,
  dsAmountCents: string | number | undefined | null
): number {
  const yaCobrado = roundMoney(payment.paidAmount ?? 0);
  const cobradoAhora = eurosDeDsAmount(dsAmountCents) ?? outstandingAmount(payment);
  return roundMoney(yaCobrado + cobradoAhora);
}

/**
 * Los euros que dice un aviso de la pasarela, o `null` si no trae importe.
 *
 * ⚠️ **`Ds_Amount` viene en CÉNTIMOS**, y ése es todo el motivo de que esto sea
 * una función y no un `/100` escrito donde haga falta: el mismo valor lo leen
 * ahora el cálculo de lo cobrado y el aviso de un pago huérfano, y una segunda
 * división suelta es cómo un aviso acaba anunciando **5.000 €** de un cobro de
 * cincuenta.
 *
 * `null` y no `0` cuando no se puede leer: son dos cosas distintas —«el aviso no
 * trae importe» y «el importe es cero»— y quien llama decide qué hacer con cada
 * una. `appliedPaidAmount()` se cae a lo pendiente; el aviso se calla la cifra.
 */
export function eurosDeDsAmount(
  dsAmountCents: string | number | undefined | null
): number | null {
  const n = Number(dsAmountCents);
  return Number.isFinite(n) && n > 0 ? roundMoney(n / 100) : null;
}

/**
 * ¿Se puede entregar un formulario de cobro para este pago? `null` es que sí.
 *
 * ⚠️ **Es la única autoridad, y la preguntan DOS capas**: `getPaymentCheckout`
 * para decidir qué enseñarle al cliente, y la transacción de emisión para
 * decidir si escribe. Copiar la condición en la pantalla habría creado una
 * segunda autoridad sobre cuándo se puede cobrar — la misma razón por la que
 * los guards del workflow viven en un solo sitio.
 *
 * ⚠️ **El ORDEN importa.** Una fila cerrada tiene que contestar `'paid'` y no
 * `'nothing-due'`: al cliente se le enseña «Pago recibido», que es la verdad y
 * lo que espera ver, en vez de «Pago no disponible», que se lee como una
 * avería. Son el mismo hecho contado de dos maneras y solo una sirve.
 */
export function problemaParaCobrar(payment: ChargeablePayment): ProblemaParaCobrar | null {
  if (payment.status === 'cancelled') return 'cancelled';
  if (payment.status === 'paid') return 'paid';
  if (outstandingAmount(payment) <= 0) return 'nothing-due';
  return null;
}

/**
 * Qué estado dejar al entregar un formulario. `null` es «no toques el estado».
 *
 * ⚠️ **Sustituye a un ternario que podía DESPAGAR un cobro.** Escribía
 * `status: 'pending'` desde cualquier estado que no lo fuera ya — incluido
 * `paid`, con el dinero en el banco, y `partial`, que perdía la marca de que
 * algo había entrado. La ventana era estrecha y se abría de par en par con
 * cualquiera que reconsultara en bucle.
 *
 * Los tres casos, dichos a propósito porque el ternario los trataba igual:
 *
 * - **`failed` → `pending`**: es el único ascenso que se conserva, y tiene
 *   motivo. Una fila que el cliente todavía puede pagar no puede leerse como
 *   muerta en la lista de Pagos.
 * - **`pending` → `null`**: ya está donde tiene que estar; escribirlo era
 *   justo lo que abría la carrera contra el webhook.
 * - **ausente, `paid`, `partial`, `refunded` → `null`.** ⚠️ Ausente **también**:
 *   el ternario lo normalizaba a `pending` de rebote, y esa red se quita a
 *   propósito. Un documento sin `status` es un documento roto, y escribirle un
 *   estado creíble desde aquí lo esconde en vez de enseñarlo.
 */
export function estadoAlEmitirFormulario(estadoActual: string | undefined): 'pending' | null {
  return estadoActual === 'failed' ? 'pending' : null;
}

/**
 * ¿Este aviso corresponde a un cobro que YA está asentado en esta fila?
 *
 * ⚠️ **Es lo que distingue un reenvío de Redsys de un SEGUNDO cargo real.** Son
 * dos cosas muy distintas y el webhook las trataba igual: con la fila en `paid`
 * salía por un `return` mudo, así que un segundo cargo aprobado —posible desde
 * que cada pulsación entrega un pedido propio— desaparecía sin dejar rastro ni
 * sonar. Es el mismo agujero que `redsysOrphanNotifications` vino a tapar por
 * la otra puerta.
 *
 * ⚠️ **El respaldo no es defensivo: es la regla de los campos aditivos.** Las
 * filas ya pagadas antes de este cambio no llevan `chargedOrders` y **no se
 * migran**. Para ellas el pedido que pagó ES el vigente, porque nada lo rotaba
 * después de `paid`. Sin este respaldo, el primer reenvío de Redsys sobre una
 * fila antigua dispararía una alarma falsa de cobro duplicado — y así es como
 * se deja de leer las alarmas.
 */
export function cobroYaAplicado(
  redsys:
    | {
        order?: string;
        chargedOrders?: string[];
        rawNotification?: { Ds_Order?: string } | null;
      }
    | undefined
    | null,
  order: string
): boolean {
  if (!redsys || !order) return false;
  if (Array.isArray(redsys.chargedOrders) && redsys.chargedOrders.length) {
    return redsys.chargedOrders.includes(order);
  }
  return order === redsys.order || order === redsys.rawNotification?.Ds_Order;
}
