/**
 * Qué se puede hacer con una solicitud, y qué se le dice al cliente.
 *
 * Pieza pura: la pantalla apaga o explica cada botón preguntándole, y el
 * servicio le pregunta lo mismo antes de escribir. Es el mismo reparto que
 * `reservation-edit.util.ts` — dos autoridades acabarían discrepando, y
 * entonces la pantalla deja hacer algo que el servicio rechaza.
 */

import type { BookingRequest, BookingRequestStatus } from '@shared/models/booking-request.model';
import { PICKUP_HOUR } from './availability-calendar.util';
import { toDate } from './reservation-date.util';
import { addVat } from './pricing.util';
import { roundMoney } from './money.util';

/**
 * ¿Sigue en pie el precio que se le prometió?
 *
 * ⚠️ **Caducar el precio NO caduca la solicitud.** El teléfono sigue sirviendo
 * y la llamada sigue mereciendo la pena: lo único que ha dejado de sostenerse
 * es la cifra. Confundirlos haría desaparecer clientes por una fecha.
 */
export function priceStillGuaranteed(r: BookingRequest, now: Date = new Date()): boolean {
  const hasta = r.priceGuaranteedUntil ? toDate(r.priceGuaranteedUntil) : null;
  if (!hasta || isNaN(hasta.getTime())) return false;
  return hasta.getTime() > now.getTime();
}

/**
 * La hora que se supone cuando el cliente no dijo ninguna.
 *
 * ⚠️ **El formulario de la web pide FECHAS, no horas**, y lo que se guarda es
 * la **ventana de disponibilidad**: `widenToFullDays()` la ensancha a días
 * completos, así que `pickupDate` son las 00:00 y `returnDate` es el **día
 * siguiente a medianoche** — su fin es **EXCLUSIVO**. Eso es correcto para
 * cruzarla con las reservas y **mentira** como fecha de entrega: la ficha decía
 * «02/11/2026 – 09/11/2026» sin más, y al convertir llevaba al asistente una
 * recogida de madrugada y una devolución un día tarde.
 *
 * > ⚠️ **Aquí ponía que `returnDate` eran «las 23:59:59», y es FALSO** — lo
 * > corregido el 30 de noviembre de 2026. No es una imprecisión inocua: es la
 * > frase que `requestReturnAt()` dice, treinta líneas más abajo, que hizo que
 * > su propio test diera por buena una forma que el backend no escribe. O sea
 * > que **el comentario sobrevivió al fallo que describía mal**, y volvió a
 * > costar lo mismo en el correo de la pre-reserva, que anunciaba la devolución
 * > un día tarde. La forma del dato se lee en `widenToFullDays()`.
 *
 * ⚠️ **Son las 10:00 desde el 6 de noviembre de 2026, y antes eran las 12:00.**
 * Lo pidió Dorel en una frase que no admite matices —«la hora por defecto de
 * alquiler hay que ponerla a 10:00 en todos los casos, web y backoffice»—, y la
 * razón de fondo es que había **tres** respuestas a la misma pregunta: la web
 * propone las 10:00 (`HORA_RECOGIDA`), el calendario del asistente las 10:00
 * (`PICKUP_HOUR`) y esto contestaba las 12:00. El mediodía tenía su argumento
 * —cae en horario de oficina y no da la madrugada por buena— y seguía siendo
 * una tercera cifra: la misma solicitud proponía una hora en la ficha y el
 * calendario de al lado otra.
 *
 * ⚠️ **Y no es una copia del 10, es `PICKUP_HOUR`.** Dos constantes con el
 * mismo valor y distinto nombre vuelven a divergir en cuanto alguien toque una;
 * es justo lo que acaba de pasar. La de la web sigue aparte porque es otra
 * build y no puede compartir módulo, como el IVA y la curva de precios.
 *
 * Sigue siendo un **respaldo**: si la solicitud trae la hora puesta, manda ella.
 */
export const DEFAULT_REQUEST_HOUR = PICKUP_HOUR;

/**
 * ¿Lo escribió `widenToFullDays()` en el backend?
 *
 * ⚠️ **Esa función corre en una Cloud Function, y una Cloud Function corre en
 * UTC**, así que su `setHours(0,0,0,0)` da medianoche **UTC** — que en Madrid
 * son las 02:00 del mismo día. Por eso la comprobación es en UTC y no en local:
 * preguntando `getHours()` desde el navegador, una fecha del backend contesta
 * `2` y no `0`, y la rama buena no entraría nunca.
 */
function esMedianocheUtc(d: Date): boolean {
  return (
    d.getUTCHours() === 0 &&
    d.getUTCMinutes() === 0 &&
    d.getUTCSeconds() === 0 &&
    d.getUTCMilliseconds() === 0
  );
}

/**
 * Pasa un extremo de la ventana a la hora por defecto del día que de verdad
 * representa.
 *
 * ⚠️ **Se llamaba `alMediodia()` y el nombre dejó de ser cierto** el 6 de
 * noviembre de 2026, cuando la hora por defecto pasó a las 10:00. Un nombre que
 * dice una hora concreta es un nombre que miente en cuanto esa hora cambia, y
 * aquí lo que importa es **que es el respaldo**, no cuál es la cifra.
 *
 * ⚠️ Se reconstruye el día, no se mueve la hora sobre el mismo objeto: una
 * fecha de las 23:59:59.**999** con `setHours(…)` conserva los milisegundos
 * dentro, y eso viaja al campo del asistente.
 */
function aLaHoraPorDefecto(valor: unknown, restarUnDia = false): Date | null {
  if (!valor) return null;
  const d = toDate(valor);
  if (isNaN(d.getTime())) return null;

  // Del backend viene en UTC; cualquier otra cosa (un `Date` construido en
  // local) se lee en local, que es como se escribió.
  const utc = esMedianocheUtc(d);
  const [anno, mes, dia] = utc
    ? [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()]
    : [d.getFullYear(), d.getMonth(), d.getDate()];

  return new Date(anno, mes, dia - (restarUnDia && utc ? 1 : 0), DEFAULT_REQUEST_HOUR, 0, 0, 0);
}

/** Cuándo recogería, si no se pacta otra cosa. */
/**
 * ⚠️ **Si la solicitud trae la hora puesta, MANDA ella.** Es el día que esta
 * misma sección anunciaba: «el día que la web las mande, estas dos funciones se
 * encuentran la hora puesta y el respaldo deja de aplicarse solo». Llegó el 5 de
 * octubre de 2026, cuando se vio que la web ya pedía la hora —las 10:00— y la
 * tiraba al escribir la solicitud.
 *
 * El respaldo sigue ahí para las solicitudes **anteriores**, que no la guardan.
 * No es un parche de compatibilidad: es la respuesta honesta a «no se dijo».
 *
 * ⚠️ **Y desde que el respaldo también son las 10:00, este camino ya no se
 * distingue del otro MIRANDO EL RESULTADO.** El test que lo protege pide por
 * eso una hora distinta —las 16:00—, o pasaría igual con `horaPedida()`
 * borrada.
 */
function horaPedida(valor: unknown): Date | null {
  /*
   * ⚠️ **NO pasa por `toDate()`, y eso es el punto.** Aquel, ante algo que no
   * sabe leer, **devuelve la fecha de hoy** —está escrito así a propósito, para
   * que un `createdAt` corrupto no tumbe una vista entera con el pipe `date`—.
   * Aquí ese respaldo sería peor que el fallo: una solicitud con el campo
   * ilegible propondría **hoy** como día de recogida, y el operador lo llevaría
   * al asistente sin que nada chirriara. Lo que se quiere es caer a la hora por
   * defecto del día que de verdad pidió el cliente.
   *
   * Es la misma regla que la web pública ya aplica en `public/core.ts`: ante
   * una fecha que no se entiende, `null` y no la de hoy.
   */
  if (valor === null || valor === undefined) return null;

  const d =
    valor instanceof Date
      ? valor
      : typeof (valor as { toDate?: unknown })?.toDate === 'function'
        ? (valor as { toDate: () => Date }).toDate()
        : typeof (valor as { seconds?: unknown })?.seconds === 'number'
          ? new Date((valor as { seconds: number }).seconds * 1000)
          : typeof (valor as { _seconds?: unknown })?._seconds === 'number'
            ? new Date((valor as { _seconds: number })._seconds * 1000)
            : typeof valor === 'string'
              ? new Date(valor)
              : null;

  return d && !isNaN(d.getTime()) ? d : null;
}

export function requestPickupAt(r: BookingRequest): Date | null {
  return horaPedida(r.pickupDateTime) ?? aLaHoraPorDefecto(r.pickupDate);
}

/**
 * Cuándo devolvería, si no se pacta otra cosa.
 *
 * ⚠️ **El fin de la ventana guardada es EXCLUSIVO, y leerlo como inclusivo
 * costaba un día de alquiler.** `widenToFullDays()` hace
 * `fin.setDate(fin.getDate() + 1)` y luego lo lleva a medianoche, así que una
 * solicitud del 4 al 7 se guarda como `returnDate = día 8 a las 00:00`: eso es
 * correcto para cruzar disponibilidad —cubre el día 7 entero— y **mentira**
 * como fecha de devolución.
 *
 * Medido de punta a punta el 3 de octubre de 2026: se pidió del 4 al 7 por
 * 187,95 € y «Convertir en reserva» abría el asistente con
 * `return=2026-10-08T12:00`, o sea **cuatro días**, mientras la propia ficha
 * seguía diciendo «3 días · 187,95 €» dos líneas más arriba. Las 18 solicitudes
 * guardadas en desarrollo tenían esa forma: no era un caso raro, eran todas.
 *
 * ⚠️ Y esto **no lo cazó el test** porque su fixture daba por buena la forma
 * que describía el comentario de arriba —las 23:59:59.999— y no la que el
 * backend escribe de verdad. Por eso ahora el test usa el valor tal y como
 * sale de Firestore.
 */
export function requestReturnAt(r: BookingRequest): Date | null {
  return horaPedida(r.returnDateTime) ?? aLaHoraPorDefecto(r.returnDate, true);
}

/**
 * Hasta cuándo quedaría el precio garantizado al ampliarlo.
 *
 * ⚠️ **Se cuenta desde AHORA cuando ya caducó**, no desde la fecha vieja. El
 * caso normal es justo ese —«se le pasó el plazo y lo amplío mientras se lo
 * piensa»—, y sumando sobre lo vencido una ampliación de 24 h podría dejar la
 * promesa **todavía en el pasado**: el operador pulsaría, el aviso seguiría
 * diciendo «caducado» y parecería que el botón no hace nada.
 *
 * ⚠️ **Y si aún está en pie se suma a lo prometido**, no a hoy: al cliente se
 * le dijo una fecha y ampliar no puede recortarla.
 */
export function extendedGuaranteeUntil(
  current: Date | null,
  hours: number,
  now: Date = new Date()
): Date {
  const desde = current && current.getTime() > now.getTime() ? current : now;
  return new Date(desde.getTime() + hours * 3_600_000);
}

/**
 * ¿Tiene sentido ampliarle el plazo?
 *
 * Una convertida ya es una reserva con su precio congelado, y una descartada no
 * espera respuesta: prometerle nada a ninguna de las dos es prometer al vacío.
 */
export function canExtendGuarantee(r: BookingRequest): boolean {
  return r.status === 'new' || r.status === 'contacted';
}

/**
 * ¿Se puede convertir en reserva?
 *
 * ⚠️ **Una ya convertida no se convierte dos veces.** Sin esto, dos clics
 * seguidos —o dos pestañas abiertas— crearían dos reservas del mismo coche para
 * las mismas fechas, y la segunda bloquearía un coche que nadie pidió. Es la
 * misma lección que la reserva que no se asigna dos veces a un colaborador.
 */
export function canConvert(r: BookingRequest): boolean {
  return r.status !== 'converted' && r.status !== 'discarded';
}

/**
 * ⚠️ **Una convertida no se descarta; una descartada tampoco se re-descarta.**
 * Lo segundo parece inofensivo y no lo es: `marcar()` reescribe `handledAt`, y
 * ese sello es el que arranca el plazo de borrado — volver a pulsar «Descartar»
 * **aplaza 24 horas más** el borrado del nombre y el teléfono de alguien a quien
 * ya se decidió no atender.
 */
export function canDiscard(r: BookingRequest): boolean {
  return r.status !== 'converted' && r.status !== 'discarded';
}

/**
 * ¿Se puede marcar como contactada?
 *
 * Solo lo que está **sin contestar**: una ya contactada no se vuelve a
 * contactar —volvería a mover `handledAt` y con él el plazo de borrado— y una
 * convertida o descartada ya salió de la lista de trabajo.
 */
export function canMarkContacted(r: BookingRequest): boolean {
  return r.status === 'new';
}

/**
 * El mensaje de WhatsApp, ya redactado.
 *
 * ⚠️ **El texto es de Dorel** (29 de septiembre de 2026). Lo escribió él y se
 * pone tal cual: quien conoce a sus clientes y sabe cómo se les habla es el que
 * llama, no esto. Lo único que aporta el código son los cuatro datos que cambian
 * —nombre, coche, días y precio— y la marca.
 *
 * La única corrección sobre su redacción es «del alquiler **del** coche», que
 * él mismo aprobó: sin el artículo la frase no concuerda, y esto lo lee un
 * cliente. Cualquier otro retoque es suyo — y ahora, además, el campo se edita
 * antes de enviar.
 *
 * ⚠️ **Identifica el alquiler por el COCHE, los días y el precio, no por la
 * referencia.** Aquí llevó `P-4K7M9X` dentro con el argumento de que ataba la
 * conversación a lo que el cliente pidió, y es al revés: un código no le dice
 * nada a quien recibe el mensaje —«Citroën Berlingo · 7 días · 440,44 €» sí, y
 * es exactamente lo que vio en la web—. La referencia sigue en la ficha, que es
 * donde sirve: para que el operador la cite si hace falta.
 *
 * ⚠️ **Y no promete el coche.** «¿Deseas finalizar la reserva?» dice justo lo
 * que la web dejó claro: que todavía no hay reserva. Un WhatsApp que diga «te lo
 * guardo» convierte en falso lo que el cliente leyó, y hay test de eso.
 *
 * ⚠️ **Es un BORRADOR, no el mensaje final.** Lo que se manda es lo que haya en
 * el campo de la ficha, que el operador puede reescribir entero antes de
 * enviarlo: fue la decisión de Dorel —«redactado y editable antes de enviar»— y
 * tiene su motivo, porque quien llama conoce al cliente y esto no. Por eso
 * `whatsappLink()` recibe el texto y no lo compone: si lo compusiera, lo
 * editado no saldría nunca por el enlace.
 */
export function whatsappMessage(r: BookingRequest, brandName: string): string {
  const coche = `${r.vehicleSnapshot?.brand ?? ''} ${r.vehicleSnapshot?.model ?? ''}`.trim();
  const dias = r.quoteSnapshot?.totalDays ?? 0;
  const precio = new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: r.quoteSnapshot?.currency || 'EUR'
  }).format(r.quoteSnapshot?.gross ?? 0);

  return (
    `Hola ${r.name}, te contacto de ${brandName} en relación a tu solicitud ` +
    `del alquiler del coche ${coche} · ${dias} ${dias === 1 ? 'día' : 'días'} · ` +
    `${precio} (IVA incluido). ¿Deseas finalizar la reserva?`
  );
}

/**
 * El enlace que abre WhatsApp con el mensaje puesto.
 *
 * ⚠️ **Es `wa.me`, no la API de WhatsApp Business**, y es una decisión de
 * coste: mandar un mensaje desde el servidor exigiría un número dedicado
 * distinto del de la agencia, verificación de empresa con Meta, plantilla
 * aprobada y pago por mensaje. Esto es un enlace, cuesta cero y sale del número
 * de siempre.
 */
export function whatsappLink(r: BookingRequest, mensaje: string): string {
  return `https://wa.me/${r.phone}?text=${encodeURIComponent(mensaje)}`;
}

/** Para el `tel:` del botón de llamar. */
export function telLink(r: BookingRequest): string {
  return `tel:+${r.phone}`;
}

/**
 * El teléfono como se lee, no como se guarda.
 *
 * ⚠️ **Guardado va sin espacios a propósito** —es lo que `wa.me` y `tel:`
 * necesitan—, y así son doce dígitos seguidos: nadie los lee de un vistazo y
 * quien los copie a mano se equivoca. Por eso la pantalla y el correo lo
 * separan, y el enlace sigue llevando el número crudo.
 *
 * ⚠️ **Solo se agrupa lo español.** Cada país agrupa a su manera, y un número
 * extranjero partido con la regla de aquí se lee como si estuviera mal. Lo que
 * no se sabe, se deja entero.
 *
 * ⚠️ **Copia FIEL de `functions/src/public/booking-request-core.ts`**, como
 * `capitalizeWords`: la app y las functions no pueden compartir módulo. Si
 * cambia allí, cambia aquí.
 */
export function formatPhone(phone: string): string {
  if (/^34[6789]\d{8}$/.test(phone)) {
    const n = phone.slice(2);
    return `+34 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}`;
  }
  return `+${phone}`;
}

/**
 * Cuántas están sin atender.
 *
 * Es el número del contador del menú y el de la tarjeta del panel: lo que hace
 * que una entrada de menú más no sea un problema, porque se ve sin abrirla.
 */
export function newCount(requests: BookingRequest[]): number {
  return requests.filter((r) => r.status === 'new').length;
}

/**
 * El orden de la lista.
 *
 * ⚠️ **Lo sin atender primero, y dentro de eso lo más reciente.** Una lista de
 * solicitudes ordenada solo por fecha entierra la que lleva dos días sin
 * contestar debajo de las convertidas de hoy — que ya no son trabajo.
 */
const PESO: Record<BookingRequestStatus, number> = {
  new: 0,
  contacted: 1,
  converted: 2,
  discarded: 3
};

export function sortRequests(requests: BookingRequest[]): BookingRequest[] {
  return [...requests].sort((a, b) => {
    const p = PESO[a.status] - PESO[b.status];
    if (p !== 0) return p;
    const fa = a.createdAt ? toDate(a.createdAt).getTime() : 0;
    const fb = b.createdAt ? toDate(b.createdAt).getTime() : 0;
    return fb - fa;
  });
}

/**
 * El precio que la web prometió, convertido en lo único que puede ser: un
 * **techo**.
 *
 * ⚠️ **Existe porque convertir una solicitud cobraba MÁS de lo prometido.** La
 * web redondea el total a la baja hasta `,95` —`aTerminacion()` en las
 * functions, y lo hace a propósito: lo peor que puede pasar es que la empresa
 * cobre un poco menos—, y esa cifra es la que el cliente vio, la que viaja al
 * `quoteSnapshot` y la que sale en el correo. Pero el asistente **recalculaba
 * desde la curva** y salía al céntimo: medido el 8 de octubre de 2026 con el
 * Kadjar a 31 días, la web promete **1.030,95 €** y el asistente pedía
 * **1.031,52 €**. Cincuenta y siete céntimos de más, en la única dirección que
 * no se puede defender.
 *
 * ⚠️ **Es un TECHO y no un precio fijo, y la diferencia la decide el cliente.**
 * La web cotiza sin saber quién es: no puede aplicar el descuento de fidelidad
 * porque nadie se ha identificado todavía. Si al convertir resulta que el
 * cliente tiene un 5 %, la tarifa con su descuento puede quedar **por debajo**
 * de lo prometido — y entonces manda la tarifa, porque a un cliente fiel no se
 * le cobra más por haber pedido hora por la web. Es la regla que Dorel dio ese
 * mismo día: «prefiero cobrar un poquito menos de lo que anuncio».
 *
 * ⚠️ **Y devuelve `null` cuando no hay que tocar nada**, que es el caso normal.
 * Forzar el precio acordado cuando la tarifa ya cumple la promesa marcaría como
 * «precio pactado a mano» una reserva en la que nadie pactó nada — y eso se
 * imprime en el contrato como un ajuste.
 *
 * ⚠️ **Un céntimo de holgura no se persigue.** El neto que se guarda en el
 * `quoteSnapshot` se recalcula desde el bruto ya redondeado, y con el 21 % no
 * todo bruto es alcanzable desde un neto de dos decimales: la promesa de
 * 1.030,95 € se queda en 1.030,94 € al reconstruirla. Está por debajo, que es
 * el lado seguro, y perseguir ese céntimo pediría guardar el bruto como
 * autoridad — y entonces el IVA dejaría de cuadrar por resta.
 *
 * @param promisedNet Lo prometido, **sin IVA** (`quoteSnapshot.net`).
 * @param calculatedNet La tarifa con el descuento del cliente ya aplicado.
 * @returns El neto que hay que acordar, o `null` si la tarifa ya cumple.
 */
/**
 * El mayor NETO que, con el IVA puesto, no se pasa del BRUTO prometido.
 *
 * ⚠️ **La cifra que el cliente vio es el bruto, y el neto es una
 * reconstrucción que puede pasarse un céntimo.** `publicPrice()` anuncia el
 * bruto ya redondeado a `,95` y después recalcula el neto dividiendo con
 * `roundMoney()`, que redondea al céntimo **más cercano**: cuando la fracción
 * llega a 0,5 el neto sube, y al volver a multiplicar por 1,21 el total se
 * queda un céntimo **por encima** del anunciado. Medido: el Peugeot 3008 a 31
 * días se promete en 1.480,95 € y la reserva nacía pidiendo 1.480,96 €, en el
 * 9,57 % de las duraciones.
 *
 * Por eso el techo se deriva del bruto y no se lee el neto guardado: así queda
 * arreglado también para las solicitudes **ya escritas**, cuyo
 * `quoteSnapshot.net` no se puede migrar hacia atrás.
 *
 * ⚠️ **Se ajusta contra `addVat()`, no contra una división.** Es ella quien
 * decide el total que se le va a cobrar al cliente, con su propio redondeo, así
 * que preguntarle a la aritmética en vez de a la función deja el céntimo al
 * azar. Primero se baja hasta cumplir y después se sube todo lo que se pueda:
 * cobrar de menos es el lado seguro, pero regalar un céntimo sin necesidad no
 * es el objetivo.
 */
export function netForPromisedGross(
  promisedGross: number | null | undefined,
  vatRate: number
): number | null {
  if (typeof promisedGross !== 'number' || !isFinite(promisedGross) || promisedGross <= 0) {
    return null;
  }
  const rate = isFinite(vatRate) && vatRate > 0 ? vatRate : 0;
  if (rate === 0) return roundMoney(promisedGross);

  let net = Math.floor((promisedGross / (1 + rate)) * 100) / 100;
  for (let i = 0; i < 4 && net > 0 && addVat(net, rate).total > promisedGross; i++) {
    net = roundMoney(net - 0.01);
  }
  for (let i = 0; i < 4 && addVat(roundMoney(net + 0.01), rate).total <= promisedGross; i++) {
    net = roundMoney(net + 0.01);
  }
  return net > 0 ? net : null;
}

export function promisedPriceCeiling(
  promisedNet: number | null | undefined,
  calculatedNet: number
): number | null {
  if (typeof promisedNet !== 'number' || !isFinite(promisedNet) || promisedNet <= 0) return null;
  if (!isFinite(calculatedNet) || calculatedNet <= 0) return null;
  // Con la tarifa ya por debajo de la promesa no hay nada que acordar.
  if (calculatedNet <= promisedNet) return null;
  return Math.round(promisedNet * 100) / 100;
}
