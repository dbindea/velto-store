/**
 * Los avisos instantáneos de Telegram: el transporte y los mensajes cortos.
 *
 * Aquí viven cuatro de los cinco avisos que manda la aplicación —el **cobro**,
 * el **cobro sin fila a la que aplicarlo**, el **contrato firmado** y la
 * **pre-reserva** nueva— porque son mensajes de unas pocas líneas y comparten el
 * escape y el formateo del dinero. El quinto, el recordatorio de devolución de
 * las 10:00, tiene su propio módulo (`return-reminder.ts`) porque además redacta
 * el texto que se le pega al cliente.
 *
 * ⚠️ **Lo que los cuatro tienen en común y hay que respetar:** se componen
 * **separados del envío**, lo que no consta **se calla** en vez de escribir un
 * hueco, y todo lo que haya tecleado una persona pasa por `esc()`.
 *
 * El origen de todo esto:
 *
 * ⚠️ **Existe porque el correo no despierta a nadie.** Lo dijo Dorel el 18 de
 * octubre de 2026: «hasta que no vea el email o entre no me entero». Y el
 * agujero era real y medible: `redsysNotificationWebhook` era el ÚNICO que sabe
 * que un cobro ha entrado, y **no avisaba a nadie** — ni correo, ni nada. Un
 * cliente podía pagar la señal a las dos de la mañana y la noticia se quedaba
 * esperando a que alguien abriera el panel.
 *
 * ⚠️ **Telegram y no SMS, decisión de Dorel el mismo día.** Las tres opciones
 * se midieron: SMS cuesta ~0,04 €/mensaje con un proveedor español (menos de
 * 2 € al mes a este volumen) y funciona sin apps; el push de la PWA es gratis
 * pero hoy no hay ni service worker ni FCM en el proyecto. Telegram es gratis,
 * ilimitado, llega en segundos y **no añade una sola dependencia**: `fetch` es
 * global en Node 22. Eso último no es un detalle — `index.ts` evalúa entero en
 * cada arranque en frío, y una librería de SMS la pagaría también
 * `/api/fleet`.
 *
 * ⚠️ **La composición va SEPARADA del envío**, como `email-shell.ts`. Es la
 * regla de la casa y tiene un motivo concreto: el patrón de fallo que más se
 * repite aquí es el código que se escribe y nunca se ejecuta, y un mensaje que
 * solo se puede ver mandándolo es un mensaje que nadie mira hasta que sale mal
 * delante de un cliente. `mensajeCobro()` es pura y tiene tests.
 */

import * as logger from 'firebase-functions/logger';
import { esProduccion } from '../entorno';
/*
 * ⚠️ **El teléfono se formatea con el de las solicitudes, no con otro.** Es la
 * misma función que usan el correo de la pre-reserva y el recordatorio de
 * devolución: tres copias de «cómo se escribe un teléfono» son tres formas de
 * escribir el mismo número en el mismo chat. El módulo es puro —solo importa
 * `crypto`— y ya está en el grafo de arranque por `return-reminder.ts`, así que
 * no añade nada que pagar en frío.
 */
import { formatPhone } from '../public/booking-request-core';

/** Lo que hace falta para redactar el aviso. Nada de aquí es opcional por azar. */
export interface CobroParaAvisar {
  /**
   * Lo que el banco ha cargado **en esta operación**, en euros.
   *
   * ⚠️ **No es el acumulado de la fila, y llegó a serlo.** Sale de `Ds_Amount`,
   * que viaja firmado dentro del aviso de la pasarela; durante seis semanas se
   * rellenó con `appliedPaidAmount()`, que suma lo ya cobrado antes, y entonces
   * un resto de 30 € cobrado sobre una señal de 20 € en efectivo se anunciaba
   * como «50,00 €». Si la fila quedó saldada o no, eso lo cuenta `completo`.
   */
  importe: number;
  /** El concepto de la fila de cobro, tal y como lo verá en Pagos. */
  concepto: string;
  /**
   * La referencia de la pre-reserva (`P-4K7M9X`), si el cobro salió de una.
   *
   * ⚠️ **Es lo que convierte el aviso en accionable.** Sin ella, lo que llega
   * es «han pagado 50 €» y hay que buscar quién; con ella, el operador abre la
   * solicitud por su referencia. Es el mismo motivo por el que el concepto de
   * esos cobros la lleva dentro desde que existen.
   */
  referencia?: string;
  /** Quién paga, si consta. Va aquí y NO en la pasarela: ver la nota de `redsys.ts`. */
  pagador?: string;
  /** Marca y modelo, para no tener que abrir nada. */
  vehiculo?: string;
  /** `true` si el cobro quedó saldado; `false` si fue parcial. */
  completo: boolean;
  /**
   * El id de la pre-reserva o de la reserva, para el salto directo a su ficha
   * (N-43).
   *
   * ⚠️ **Son los IDS y no la referencia.** `P-4K7M9X` se dicta por teléfono y
   * no es una dirección; la ruta la manda el id del documento, que es además el
   * secreto de los enlaces de esta casa. En la práctica son excluyentes: una
   * señal pagada desde la web lleva solicitud y todavía no tiene reserva, y un
   * cobro de un alquiler lleva reserva y no solicitud.
   */
  solicitudId?: string;
  reservaId?: string;
}

/**
 * Un importe como lo lee una persona. `Intl` está en el runtime, sin
 * dependencias.
 *
 * ⚠️ **`es-ES` fijo, y es correcto aquí.** Esto no lo lee un cliente: lo lee
 * Dorel. Los documentos del cliente sí siguen el idioma de la plataforma, y
 * esa distinción está escrita en la regla de los nombres de fichero — lo que
 * se **sube** no se traduce, lo que se **lee** sí.
 *
 * ⚠️ **Se exporta por lo mismo que `esc()`: hay más de un aviso con dinero
 * dentro.** El recordatorio de devolución enseña desde el 27 de noviembre de
 * 2026 lo que falta cobrar, y una segunda copia de este formateo es una cifra
 * que un día se escribirá de otra manera en el mismo chat.
 */
export function euros(n: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR'
  }).format(n);
}

/**
 * Escapa lo que va dentro del HTML de Telegram.
 *
 * ⚠️ **Hace falta aunque los datos sean «nuestros».** El concepto y el nombre
 * del pagador los teclea una persona —y el nombre llega desde un **formulario
 * público**—, así que un `<` suelto rompe el mensaje entero: la API de Telegram
 * contesta `400 can't parse entities` y el aviso **no llega**. O sea que el
 * fallo no es cosmético: es quedarse sin enterarse del cobro, que es justo lo
 * que esto viene a arreglar.
 *
 * ⚠️ **Se exporta porque hay más de un aviso**, y tiene que ser el mismo: el
 * recordatorio de devolución mete dentro de un `<pre>` un texto con el nombre
 * de un cliente y el lugar de entrega, los dos tecleados por una persona. Dos
 * escapes distintos son dos reglas que divergen, y la que se olvide se nota
 * cuando un aviso deja de llegar.
 */
export function esc(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * El texto del aviso.
 *
 * ⚠️ **Lleva dentro todo lo que hace falta para decidir sin abrir nada**, que
 * es la misma regla que gobierna el correo de una solicitud nueva: un aviso que
 * obliga a entrar en la aplicación para saber de qué va es un aviso que se mira
 * más tarde.
 *
 * ⚠️ **Y distingue el cobro COMPLETO del parcial.** `status` queda en `partial`
 * cuando entra menos que el total, y eso cambia lo que el operador tiene que
 * hacer después. Enseñar los dos igual haría que diera por cobrado lo que no lo
 * está — el mismo error que `paymentSummary` ya enseñó respondiendo `0`.
 */
export function mensajeCobro(c: CobroParaAvisar, baseUrl?: string): string {
  const lineas: string[] = [
    c.completo ? '💳 <b>Cobro recibido</b>' : '💳 <b>Cobro parcial recibido</b>',
    '',
    `<b>${esc(euros(c.importe))}</b> · ${esc(c.concepto)}`
  ];

  if (c.referencia) lineas.push(`Solicitud <code>${esc(c.referencia)}</code>`);
  if (c.pagador) lineas.push(`De ${esc(c.pagador)}`);
  if (c.vehiculo) lineas.push(esc(c.vehiculo));

  if (!c.completo) {
    // Sin esta línea, un parcial se lee como un cobro cerrado y la fila se
    // queda esperando a que alguien mire la pantalla de Pagos.
    lineas.push('', '⚠️ Queda importe pendiente en esa fila.');
  }

  /**
   * El salto a la ficha (N-43).
   *
   * ⚠️ **Lo que había era la referencia en `<code>`, que se copia tocándola** —y
   * sigue estando, porque es lo que se teclea en el buscador—. Lo que faltaba es
   * no tener que buscar: el enlace profundo sobrevive al login desde el 29 de
   * septiembre de 2026 (`?returnUrl=`), así que lleva a la ficha incluso si la
   * sesión se abre en ese momento.
   *
   * ⚠️ **Y solo si hay dominio configurado**, como en los otros tres: sin
   * `VELTO_PUBLIC_BASE_URL` el enlace apuntaría a la nada.
   */
  if (baseUrl) {
    const enlaces: string[] = [];
    if (c.reservaId) enlaces.push(`<a href="${baseUrl}/reservations/${c.reservaId}">Ver la reserva</a>`);
    if (c.solicitudId) {
      enlaces.push(`<a href="${baseUrl}/booking-requests/${c.solicitudId}">Ver la solicitud</a>`);
    }
    if (enlaces.length) lineas.push('', enlaces.join(' · '));
  }

  return lineas.join('\n');
}

/**
 * El aviso de un cobro que **no tiene fila a la que aplicarse**.
 *
 * ⚠️ **Es el único sitio donde puede haber dinero cobrado que no consta en
 * ninguna parte**, y hasta el 30 de noviembre de 2026 no sonaba nada: el
 * webhook guardaba el aviso en `redsysOrphanNotifications`, contestaba `200` y
 * ahí se quedaba, en una colección que solo se mira si alguien ya sospecha. Es
 * exactamente la forma del cobro real que se perdió el 4 de septiembre de 2026
 * (F-32), con la diferencia de que entonces tampoco se guardaba.
 *
 * ⚠️ **Solo cuando el banco APROBÓ.** Un huérfano denegado es raro y no mueve un
 * céntimo: no hay nada que hacer con él a las tres de la mañana, y un aviso que
 * no pide acción es el que enseña a no leer los demás. Lo que suena aquí es
 * dinero cobrado sin sitio donde apuntarlo.
 *
 * ⚠️ **Y dice qué hacer, porque es el aviso que nadie va a saber interpretar.**
 * No basta con «ha pasado algo raro»: lleva el pedido y la autorización, que son
 * los dos datos con los que se busca el cobro en el portal del banco.
 */
export function mensajeCobroHuerfano(h: {
  /** El `Ds_Order` del aviso: la llave con la que se busca en el banco. */
  pedido: string;
  /** Los euros que dice el aviso, si los dice. */
  importe?: number;
  /** El código de autorización del banco, si vino. */
  autorizacion?: string;
}): string {
  const lineas: string[] = [
    '⚠️ <b>Cobro sin fila a la que aplicarlo</b>',
    '',
    h.importe !== undefined
      ? `<b>${esc(euros(h.importe))}</b> aprobados por el banco`
      : 'Cobro aprobado por el banco, sin importe en el aviso',
    `Pedido <code>${esc(h.pedido)}</code>`
  ];

  if (h.autorizacion) lineas.push(`Autorización <code>${esc(h.autorizacion)}</code>`);

  /**
   * ⚠️ **En UNA línea, no en tres.** Telegram no recoloca el texto: cada `\n` es
   * un salto duro, así que una explicación partida en el fuente sale partida en
   * la pantalla —y en un móvil, además, cada trozo vuelve a romperse por el
   * ancho, que es la peor forma de leer un párrafo—. Esto solo se ve mirando el
   * mensaje montado, no leyendo el código.
   */
  lineas.push(
    '',
    'En la aplicación no hay ningún cobro con ese pedido, así que ese dinero puede ' +
      'estar cargado en una tarjeta y no constar. El aviso queda guardado en ' +
      '<code>redsysOrphanNotifications</code>.'
  );

  return lineas.join('\n');
}

/**
 * Un SEGUNDO cargo aprobado sobre una fila que ya estaba saldada.
 *
 * ⚠️ **No se reutiliza `mensajeCobroHuerfano` aunque el camino se parezca.** Su
 * último párrafo afirma «en la aplicación no hay ningún cobro con ese pedido»,
 * y aquí eso es **falso**: la fila existe y está cobrada. Un aviso que manda al
 * operador a buscar donde no es cuesta más que no avisar.
 *
 * ⚠️ **Lleva el enlace a la ficha**, porque lo que hay que hacer con esto se
 * decide mirando el cobro: casi siempre devolver. El dinero está en el banco y
 * **no** se ha sumado a la fila — sumarlo dejaría `paidAmount > amount` en un
 * pago cuyo camino de devolución solo sabe apuntar a un pedido.
 */
export function mensajeCobroDuplicado(
  d: {
    /** El `Ds_Order` del aviso: con él se busca la operación en el banco. */
    pedido: string;
    /** La fila que ya estaba cobrada. */
    paymentId: string;
    /** Los euros que dice el aviso, si los dice. */
    importe?: number;
    /** El código de autorización del banco, si vino. */
    autorizacion?: string;
  },
  baseUrl?: string
): string {
  const lineas: string[] = [
    '⚠️ <b>Segundo cobro sobre un pago ya cobrado</b>',
    '',
    d.importe !== undefined
      ? `<b>${esc(euros(d.importe))}</b> aprobados por el banco`
      : 'Cobro aprobado por el banco, sin importe en el aviso',
    `Pedido <code>${esc(d.pedido)}</code>`
  ];

  if (d.autorizacion) lineas.push(`Autorización <code>${esc(d.autorizacion)}</code>`);

  // En una línea: Telegram no recoloca el texto y cada `\n` es un salto duro.
  lineas.push(
    '',
    'Ese pago ya estaba saldado, así que el cliente ha pagado dos veces. El cargo ' +
      'está en el banco y NO se ha sumado a la fila: probablemente haya que ' +
      'devolverlo. El aviso queda guardado en <code>redsysOrphanNotifications</code>.'
  );

  if (baseUrl) {
    lineas.push('', `${esc(baseUrl.replace(/\/$/, ''))}/payments/${esc(d.paymentId)}`);
  }

  return lineas.join('\n');
}

/* ===========================================================================
 * EL CONTRATO FIRMADO
 * ======================================================================== */

/** Lo que hace falta para avisar de que un cliente acaba de firmar. */
export interface FirmaParaAvisar {
  /** Para el enlace a la ficha. */
  reservationId: string;
  /** El nombre del arrendatario, tal y como está en el snapshot del contrato. */
  cliente: string;
  /** «Renault Megane». Puede venir vacío: ver `mensajeContratoFirmado()`. */
  coche: string;
  /** La matrícula, que es con lo que el operador identifica el coche. */
  matricula?: string;
  /** El número del contrato, para buscarlo. */
  numeroContrato?: string;
  /**
   * Cuándo recoge, **ya formateado** en la zona del negocio.
   *
   * ⚠️ **Formateado por quien llama, como en `DevolucionManana`.** Aquí no se
   * vuelve a calcular una fecha: la única autoridad para imprimir una fecha que
   * lee una persona es `fechaHoraEnZona()`, y un `getHours()` en este módulo
   * leería la zona del proceso —UTC— y diría una hora que no es.
   */
  recogida?: string;
  /**
   * El sellado con el certificado de la empresa se **intentó y falló**: el PDF
   * se guardó sin firma digital.
   *
   * ⚠️ **Es el único fallo de la firma que hoy no se entera nadie.** `signContract`
   * guarda sin sellar antes que perder la firma del cliente —y hace bien—, pero
   * eso se queda en el log: el contrato sale sin la línea «Firmado digitalmente
   * con certificado digital» y nada lo dice. `false` cuando no hay certificado
   * configurado: ahí no ha fallado nada, es que no está puesto.
   */
  selladoFallido?: boolean;
}

/**
 * El aviso de que un contrato se acaba de firmar.
 *
 * ⚠️ **Lo pidió Dorel el 30 de noviembre de 2026**, y el agujero era el mismo
 * que el del cobro: `signContract` es público —lo llama el cliente desde su
 * móvil, minutos después de que se le mande el enlace— y **no avisaba a nadie**.
 * Ni Telegram, ni correo: el único rastro era una línea de log. El correo con el
 * contrato firmado lo manda una persona pulsando un botón, así que hasta que
 * alguien abriera la pantalla no había forma de saber que ya se podía entregar
 * el coche.
 *
 * ⚠️ **No lleva lo que falta por cobrar, y es una decisión.** Después de firmar
 * siempre queda el resto del alquiler, así que la línea saldría en casi todos
 * los avisos —deja de ser una señal—; y sobre todo `pendienteDeCobro()` excluye
 * la **fianza** a propósito, mientras lo que impide entregar
 * (`canStartPickup()`) son las dos cosas. Un «Pendiente de cobro: 250 €» que no
 * cuenta la fianza se lee como «cobro eso y entrego», que es media verdad sobre
 * dinero. El importe entero está en la ficha, a un toque del enlace.
 */
export function mensajeContratoFirmado(f: FirmaParaAvisar, baseUrl?: string): string {
  /**
   * ⚠️ **Lo que no consta se calla; no se escribe un hueco.** Misma regla que
   * `mensajeCobro()` y `mensajeRecordatorio()`, y el mismo motivo por el que se
   * une con `filter` y no concatenando: un contrato sin matrícula dejaba la
   * línea en «Renault Megane · », con el separador suelto al final.
   */
  const coche = [
    f.coche.trim() ? `<b>${esc(f.coche.trim())}</b>` : '',
    f.matricula ? `<code>${esc(f.matricula)}</code>` : ''
  ]
    .filter(Boolean)
    .join(' · ');

  const lineas: string[] = ['✍️ <b>Contrato firmado</b>', ''];

  if (coche) lineas.push(coche);
  // El nombre sí se escribe aunque falte: «sin nombre» dice que el snapshot del
  // contrato está incompleto, que es trabajo pendiente de verdad.
  lineas.push(esc(f.cliente.trim() || 'sin nombre'));
  if (f.numeroContrato) lineas.push(`Contrato <code>${esc(f.numeroContrato)}</code>`);
  if (f.recogida) lineas.push(`Recoge el ${esc(f.recogida)}`);

  if (f.selladoFallido) {
    lineas.push(
      '',
      '⚠️ Guardado SIN sello digital: el certificado falló. La firma del cliente está bien.'
    );
  }

  if (baseUrl) {
    lineas.push('', `<a href="${baseUrl}/reservations/${f.reservationId}">Ver la reserva</a>`);
  }

  return lineas.join('\n');
}

/* ===========================================================================
 * LA PRE-RESERVA DE LA WEB
 * ======================================================================== */

/** Lo que hace falta para avisar de una pre-reserva recién llegada. */
export interface SolicitudParaAvisar {
  /** El id del documento, que es la llave del enlace a la ficha. */
  id: string;
  /** `P-4K7M9X`: lo que se dicta por teléfono y se teclea en el buscador. */
  referencia: string;
  cliente: string;
  /**
   * El teléfono **ya normalizado** —dígitos con prefijo, sin `+`—, que es como
   * lo guarda `booking-request-core.ts` al entrar.
   *
   * ⚠️ **Al revés que en el recordatorio de devolución**, donde el teléfono es
   * texto libre tecleado por el operador y hay que normalizarlo al salir. Aquí
   * ya viene en forma, así que no se vuelve a tocar: dos normalizaciones del
   * mismo dato son dos reglas que divergen.
   */
  telefono: string;
  coche: string;
  dias: number;
  /** El total con IVA que el visitante vio, que es lo que se le ha prometido. */
  importe: number;
  /** Cuándo recoge y cuándo devuelve, **ya formateados** en la zona del negocio. */
  recogida?: string;
  devolucion?: string;
  /** Dónde lo quiere recoger, si lo dijo. */
  lugar?: string;
  /** Lo que escribió en el formulario, si escribió algo. */
  nota?: string;
}

/**
 * El aviso de una pre-reserva nueva.
 *
 * ⚠️ **El correo ya salía; lo que no había era el pitido.** Y es el mismo motivo
 * que puso en marcha el aviso de cobro, dicho por Dorel: «hasta que no vea el
 * email o entre no me entero». Una pre-reserva es un cliente esperando una
 * llamada, y el precio que se le prometió **caduca**.
 *
 * ⚠️ **La única acción de este aviso es llamar**, así que lo primero es el
 * teléfono — igual que en el correo, y por lo mismo. El coche y el importe están
 * para decidir si se llama ya o en un rato.
 *
 * ⚠️ **No lleva un texto redactado para el cliente**, al revés que el
 * recordatorio de devolución. Ahí el valor entero está en copiar y pegar; aquí
 * el borrador vive en la ficha de la solicitud (`whatsappMessage()`), es
 * **editable** antes de enviar y no se guarda. Meter aquí una segunda redacción
 * sería una segunda fuente de verdad para lo que se le dice a un cliente, y la
 * que se olvide de actualizar es la que acabará enviada.
 */
export function mensajeSolicitud(s: SolicitudParaAvisar, baseUrl?: string): string {
  const lineas: string[] = [
    '📩 <b>Nueva pre-reserva</b>',
    '',
    `Solicitud <code>${esc(s.referencia)}</code>`,
    /*
     * El teléfono en `<code>`: en Telegram se copia tocándolo, y eso es lo que
     * se pega en el teclado del móvil. Un `tel:` no vale — la API solo admite
     * enlaces `http`, `https` y `tg://`, así que el resto se queda sin pintar.
     */
    [
      `<b>${esc(s.cliente.trim() || 'sin nombre')}</b>`,
      `<code>${esc(formatPhone(s.telefono))}</code>`
    ].join(' · '),
    [
      esc(s.coche.trim()),
      `${s.dias} ${s.dias === 1 ? 'día' : 'días'}`,
      `<b>${esc(euros(s.importe))}</b>`
    ]
      .filter(Boolean)
      .join(' · ')
  ];

  if (s.recogida) lineas.push(`Recoge el ${esc(s.recogida)}`);
  if (s.devolucion) lineas.push(`Devuelve el ${esc(s.devolucion)}`);
  /*
   * ⚠️ **El lugar entra en el aviso, y no es un adorno.** Una pre-reserva del
   * aeropuerto es la que cuesta un desplazamiento: saberlo antes de llamar es
   * saber si hay que hablar de un suplemento. Es el dato que durante meses
   * moría en la URL sin guardarse.
   */
  if (s.lugar) lineas.push(`Recogida en ${esc(s.lugar)}`);
  // La nota es lo único que el visitante escribe con sus palabras: una silla de
  // niño, una hora imposible, un «es para una boda». Va entera y escapada.
  if (s.nota?.trim()) lineas.push(`«${esc(s.nota.trim())}»`);

  const enlaces: string[] = [
    `<a href="https://wa.me/${encodeURIComponent(s.telefono)}">Abrir WhatsApp</a>`
  ];
  if (baseUrl) {
    enlaces.push(`<a href="${baseUrl}/booking-requests/${s.id}">Ver la solicitud</a>`);
  }
  lineas.push('', enlaces.join(' · '));

  return lineas.join('\n');
}

/** Lo que hace falta para avisar de una consulta del formulario de contacto. */
export interface ContactoParaAvisar {
  /** `C-XXXXXX`. Es lo único que el visitante se lleva de la pantalla. */
  referencia: string;
  /** El rótulo del motivo, ya legible: «Quiere alquilar», no `alquilar`. */
  motivo: string;
  nombre: string;
  /** Normalizado, sin `+`, como en una pre-reserva. */
  telefono: string;
  /** Opcional: el formulario solo exige el teléfono. */
  correo?: string;
  /**
   * Las filas propias de su rama, ya rotuladas y en el orden del correo —
   * «Cuánto tiempo: 4-7 días», «Qué coche busca: una furgoneta»…
   *
   * ⚠️ **Las compone quien llama y no esto**, porque los rótulos y los
   * enumerados viven en `contact-core.ts` con el validador: duplicarlos aquí
   * sería una segunda tabla que acabaría diciendo otra cosa.
   */
  filas?: string[];
  /** Lo que la persona escribió con sus palabras. Va entero. */
  mensaje?: string;
  /**
   * ⚠️ **Si el correo de esta consulta salió o no, y por eso este aviso
   * existe.**
   *
   * `'sin-clave'` no es lo mismo que `'fallo'`: el primero es un entorno sin
   * configurar y el segundo un envío que se intentó. Los dos se dicen, porque
   * los dos significan que el correo **no está en el buzón** — que es la única
   * cosa que había que saber.
   */
  correoSalio: 'enviado' | 'sin-clave' | 'fallo';
}

/**
 * El aviso de una consulta del formulario de contacto.
 *
 * ⚠️ **Nace porque un correo fallido se tragaba el mensaje de una persona**, y
 * sin ruido: el `catch` escribía una línea de log, la web contestaba «enviado»
 * con su referencia, nada marcaba el documento, **ese formulario no manda
 * Telegram** y el barrido de las 9:00 lo borraba a las 24 horas. La consulta
 * existía un día en una colección sin pantalla y se iba.
 *
 * ⚠️ **Y sale SIEMPRE, no solo cuando el correo falla**, que era la decisión
 * fácil y la equivocada. Dos razones:
 *
 * 1. **Un aviso que solo se dispara en un fallo es un aviso que nadie ha visto
 *    funcionar.** No hay forma de provocar un fallo de Resend a demanda, así
 *    que la rama se habría escrito y no se habría ejecutado nunca — el patrón
 *    de fallo que más se repite en este proyecto. Saliendo siempre, se prueba
 *    enviando el formulario.
 * 2. **Arregla de paso el otro agujero**: una consulta que entra a las dos de
 *    la mañana no sonaba, saliera el correo o no.
 *
 * ⚠️ **Lleva el contenido DENTRO, y no un enlace**, al revés que los otros
 * cuatro avisos: las consultas de contacto **no tienen pantalla en el
 * backoffice** —no hay ruta, ni componente, ni servicio—, así que un enlace
 * llevaría al panel o al login. Y hay un segundo motivo: el documento se borra
 * a las 24 horas, así que pasado ese plazo este mensaje es el único sitio donde
 * queda lo que esa persona escribió. Con el correo ya pasaba exactamente lo
 * mismo, así que no abre un caso nuevo de privacidad; queda dicho para que
 * nadie lo descubra por su cuenta.
 */
export function mensajeContacto(c: ContactoParaAvisar): string {
  const lineas: string[] = [
    '📨 <b>Nueva consulta de la web</b>',
    '',
    `${esc(c.motivo)} · Consulta <code>${esc(c.referencia)}</code>`,
    // El teléfono en `<code>`: se copia tocándolo, y contestar es la única
    // acción posible de este aviso. Ver `mensajeSolicitud`.
    [
      `<b>${esc(c.nombre.trim() || 'sin nombre')}</b>`,
      `<code>${esc(formatPhone(c.telefono))}</code>`
    ].join(' · ')
  ];

  if (c.correo?.trim()) lineas.push(esc(c.correo.trim()));
  for (const f of c.filas || []) {
    if (f.trim()) lineas.push(esc(f.trim()));
  }
  if (c.mensaje?.trim()) lineas.push(`«${esc(c.mensaje.trim())}»`);

  /*
   * ⚠️ **Lo que no consta se calla, pero esto se dice al REVÉS**: lo normal es
   * que el correo haya salido y entonces no hace falta decir nada. La línea
   * aparece solo cuando NO salió, que es cuando este aviso pasa de ser un
   * pitido a ser el único sitio donde está la consulta.
   */
  if (c.correoSalio !== 'enviado') {
    lineas.push(
      '',
      c.correoSalio === 'sin-clave'
        ? '⚠️ <b>El correo NO salió</b>: este entorno no tiene Resend configurado.'
        : '⚠️ <b>El correo NO salió.</b> Esta consulta no está en el buzón, y se borra a las 24 h: contéstala desde aquí.'
    );
  }

  lineas.push('', `<a href="https://wa.me/${encodeURIComponent(c.telefono)}">Abrir WhatsApp</a>`);

  return lineas.join('\n');
}

/**
 * El aviso con la marca del entorno, si no es producción.
 *
 * ⚠️ **Se aplica donde se ENVÍA, no donde se redacta**, igual que
 * `asuntoDeCorreo()`: así lo llevan los dos avisos que hay y el que se añada
 * mañana, en vez de haberse acordado una vez por mensaje.
 *
 * ⚠️ **Y hace falta aunque hoy haya dos bots.** Desarrollo escribe por
 * `@VeltoDevBot` y producción por `@VeltoMobilityBot`, así que llegan a dos
 * conversaciones distintas — pero el `TELEGRAM_CHAT_ID` es **el mismo número**
 * en los dos `.env`, y lo que separa los avisos es una decisión que no está
 * escrita en ninguna parte del código. El día que se unifique el bot, lo que
 * queda es un aviso de un cobro que no ha entrado en ningún sitio, o el texto
 * de un cliente de pruebas listo para pegar.
 *
 * ⚠️ **Va DELANTE y en su propia línea.** El cuerpo de estos mensajes lleva
 * bloques que se copian tocándolos: metida dentro, la marca acabaría pegada en
 * el chat de un cliente.
 */
export function textoDeEntorno(texto: string): string {
  return esProduccion() ? texto : `(DEV)\n${texto}`;
}

/**
 * Manda el aviso. Devuelve `true` si Telegram lo aceptó.
 *
 * ⚠️ **NUNCA lanza.** Quien llama es el webhook de Redsys, y ahí el orden de
 * prioridades no admite discusión: el cobro ya está escrito y a la pasarela hay
 * que contestarle `200`. Si Telegram está caído, lo que se pierde es el aviso;
 * si esto tumbara el webhook, Redsys reintentaría y lo que se pondría en juego
 * es el registro de un dinero que ya está en el banco. Es la misma regla que
 * sella el contrato: perder el sello es un problema, perder la firma es uno
 * mucho mayor.
 *
 * ⚠️ **Sin token configurado NO es un error, es que no está puesto.** Se
 * registra en `info` y se sigue. Un `error` en los logs por una integración que
 * nadie ha dado de alta es ruido que acaba haciendo que no se miren los logs.
 */
export async function avisarPorTelegram(
  texto: string,
  token: string | undefined,
  chatId: string | undefined,
  /**
   * Cuánto se le espera a Telegram, en milisegundos.
   *
   * ⚠️ **Se baja cuando hay una PERSONA esperando la respuesta.** El plazo de
   * 8 s es el bueno para el webhook de la pasarela —ahí quien espera es Redsys,
   * que reintenta lo que no se le contesta, y perder el aviso de un cobro es
   * caro—. Pero `signContract` y `createBookingRequest` contestan a alguien que
   * está mirando la pantalla, y las dos tienen un plazo propio de **60 s**: si
   * la firma ya iba lenta por un arranque en frío y el PDF, ocho segundos más
   * de una petición colgada pueden pasarse de ese límite y entonces el cliente
   * ve un **error de una firma que sí se guardó** — y lo siguiente que hace es
   * volver a firmar, que contesta «el contrato ya está firmado».
   *
   * O sea que lo que se compra bajándolo es no convertir un aviso en un error
   * de algo que salió bien. Cuatro segundos son más de ocho veces lo que tarda
   * esta API cuando está sana, así que en la práctica no se pierde ningún
   * aviso; lo que se recorta es la cola.
   */
  plazoMs = 8000
): Promise<boolean> {
  /**
   * ⚠️ **Se RECORTA, y eso tiene un motivo operativo.** Declarar un secret que
   * no existe **bloquea el despliegue de TODAS las functions**, no solo de la
   * que lo usa: el CLI valida los secrets del codebase entero antes de subir
   * nada, y contesta «In non-interactive mode but have no value for the
   * secret». Medido el 19 de octubre de 2026 intentando desplegar
   * `generateContractPdf`, que no tiene nada que ver con esto.
   *
   * Así que mientras el bot no existió, `TELEGRAM_BOT_TOKEN` estuvo dado de
   * alta con un valor de relleno — y «de relleno» tenía que poder significar
   * **vacío o en blanco**, o el código habría intentado hablar con la API de
   * Telegram con un token que no vale, llenando los logs de 401 en cada cobro.
   *
   * ⚠️ **Hoy los dos tokens son REALES, y eso está medido, no supuesto** (30 de
   * noviembre de 2026): 46 caracteres con la forma `id:secreto` en los dos
   * proyectos, `getMe` contestando `ok` —`@VeltoDevBot` en desarrollo y
   * `@VeltoMobilityBot` en producción— y `getChat` confirmando que los dos
   * conocen el chat, que es el otro fallo posible: un bot no puede escribirle a
   * quien no lo haya arrancado. El recorte se queda igualmente: es lo que
   * convierte «el secret no está puesto» en una línea de `info` en vez de en un
   * despliegue bloqueado o en una tanda de 401.
   */
  if (!token?.trim() || !chatId?.trim()) {
    logger.info('Telegram no configurado: no se manda el aviso');
    return false;
  }

  try {
    /**
     * ⚠️ **Con `AbortSignal.timeout`, y no es precaución teórica.** Esto corre
     * dentro del webhook de la pasarela: sin plazo, una petición colgada deja
     * la function esperando hasta su propio timeout y Redsys sin respuesta. Y
     * Redsys reintenta lo que no se le contesta.
     */
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: textoDeEntorno(texto),
        parse_mode: 'HTML',
        // El aviso es el texto: una vista previa de enlace lo taparía.
        disable_web_page_preview: true
      }),
      signal: AbortSignal.timeout(plazoMs)
    });

    if (!res.ok) {
      // El cuerpo de Telegram dice POR QUÉ —`chat not found`, `can't parse
      // entities`—, y sin él un 400 no se puede arreglar.
      const detalle = await res.text().catch(() => '');
      logger.error('Telegram rechazó el aviso', { status: res.status, detalle });
      return false;
    }
    return true;
  } catch (error) {
    logger.error('No se pudo avisar por Telegram', error);
    return false;
  }
}
