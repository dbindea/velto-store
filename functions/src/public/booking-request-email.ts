/**
 * Cómo se ve el aviso de una solicitud de la web.
 *
 * ⚠️ **La maquetación es la MISMA que la del resumen diario** (`email-shell`).
 * Son dos correos del mismo negocio y llegan al mismo buzón: con cada uno
 * maquetado por su cuenta, la cuenta parece de dos empresas. Este estaba escrito
 * aparte, con otros grises, otra tipografía y una tabla de dos columnas que en
 * pantalla estrecha se rompe.
 *
 * ⚠️ **Y está separado del envío a propósito**, igual que `digest-email.ts`. Un
 * correo cuya maquetación solo existe dentro de la función que lo manda no se
 * puede mirar sin mandarlo — y aquí el patrón de fallo que más se repite es el
 * código que se escribe y nunca se ejecuta.
 */

import { TURQUESA, boton, esc, fila, seccion, sobre } from '../alerts/email-shell';
import { formatPhone } from './booking-request-core';
/*
 * ⚠️ **Las fechas de este correo se imprimen desde `zona.ts` y no con
 * `getDate()`.** Este fichero las pintaba con los getters locales, que en una
 * Cloud Function leen **UTC**: es exactamente el fallo que el encabezado de ese
 * módulo cuenta que descuadró una pre-reserva real —el visitante pidió las
 * 10:00, el correo dijo 00:00 y el PDF 12:00—. Se arregló el instante que se
 * guardaba; esta pieza seguía imprimiéndolo mal.
 */
import { diaMesEnZona, fechaHoraEnZona } from '../zona';

/** Lo que el correo necesita de una solicitud ya guardada. */
export interface BookingRequestEmailData {
  reference: string;
  name: string;
  phone: string;
  note?: string;
  /** Dónde quiere recogerlo, si lo dijo. Ver la nota de abajo. */
  pickupPlace?: string;
  vehicleSnapshot: { brand: string; model: string };
  quoteSnapshot: { totalDays: number; gross: number };
  /**
   * La **ventana de disponibilidad**, en días completos. Es lo que se cruza
   * contra las reservas, y su fin es **EXCLUSIVO**.
   *
   * ⚠️ **No vale como fecha de devolución, y este correo la usaba así.**
   * `widenToFullDays()` hace `fin.setDate(fin.getDate() + 1)` y lo lleva a
   * medianoche, así que una solicitud del 2 al 9 se guarda con
   * `returnDate = día 10 a las 00:00`: el aviso anunciaba **un día más de
   * alquiler** que el que el cliente pidió, en el cuerpo y en el asunto. Es el
   * mismo fallo que le costó un día al asistente el 3 de octubre de 2026
   * —`requestReturnAt()` en la aplicación—, que allí se arregló y aquí no.
   */
  pickupDate: Date;
  returnDate: Date;
  /**
   * Lo que el visitante pidió de verdad, con su hora. **Es lo que manda.**
   *
   * ⚠️ **Opcionales porque hay solicitudes anteriores al 5 de octubre de 2026**
   * que no los llevan; para esas se cae a la ventana, de la que solo se puede
   * sacar el **día** —la hora no se guardó y no se inventa—. Hoy el único
   * llamador los pasa siempre, porque este correo se compone al crear la
   * solicitud.
   */
  pickupDateTime?: Date;
  returnDateTime?: Date;
  priceGuaranteedUntil: Date;
}

/**
 * El día de devolución que de verdad se pidió, sacado del fin exclusivo de la
 * ventana.
 *
 * ⚠️ **Es el respaldo de las solicitudes viejas, no el camino normal.** Se
 * resta un día porque ese extremo es exclusivo y siempre cae a medianoche: lo
 * mismo que hace `requestReturnAt()` en la aplicación, que es su gemela. Si
 * cambia la regla allí, cambia aquí.
 */
function diaDeDevolucion(finExclusivo: Date): Date {
  const v = new Date(finExclusivo);
  v.setUTCDate(v.getUTCDate() - 1);
  return v;
}

const euros = (n: number) =>
  new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(n);

export function renderBookingRequestEmail(
  s: BookingRequestEmailData,
  opciones: { brandName: string; enlace: string }
): { subject: string; html: string; text: string } {
  const coche = `${s.vehicleSnapshot.brand} ${s.vehicleSnapshot.model}`.trim();
  /*
   * ⚠️ **Los instantes pedidos mandan sobre la ventana**, y el respaldo corrige
   * el extremo exclusivo. Ver las notas de `BookingRequestEmailData`: tal y como
   * estaba, este rango anunciaba un día más de alquiler del que se pidió.
   */
  const recogida = s.pickupDateTime ?? s.pickupDate;
  const devolucion = s.returnDateTime ?? diaDeDevolucion(s.returnDate);
  const fechas = `${diaMesEnZona(recogida)} al ${diaMesEnZona(devolucion)}`;
  const dias = s.quoteSnapshot.totalDays;
  const plural = dias === 1 ? '' : 's';
  const precio = euros(s.quoteSnapshot.gross);
  const garantia = fechaHoraEnZona(s.priceGuaranteedUntil);

  /**
   * ⚠️ **Lo primero es el teléfono, y no es una preferencia de maquetación.** La
   * única acción de este correo es llamar; el coche y el precio están para
   * decidir si se llama ya o en un rato, pero lo que hay que tener a un toque es
   * el número. En un móvil, `tel:` marca sin copiar nada.
   */
  const html = sobre({
    titulo: `${s.name} quiere ${coche}`,
    entradilla: `Solicitud ${s.reference} · ${opciones.brandName}`,
    cuerpo:
      seccion(
        'Llámale',
        fila(
          `<a href="tel:+${esc(s.phone)}" style="color:${TURQUESA};text-decoration:none">` +
            `${esc(formatPhone(s.phone))}</a>`,
          esc(s.name)
        ) + (s.note ? fila(`«${esc(s.note)}»`, 'Lo que ha escrito') : '')
      ) +
      seccion(
        'Lo que ha pedido',
        fila(esc(coche), `${esc(fechas)} · ${dias} día${plural}`) +
          /*
           * ⚠️ **El lugar va junto al coche y las fechas, no en la letra
           * pequeña.** Decide si hay que mover una furgoneta y si el alquiler
           * lleva suplemento: es parte de lo que hay que saber antes de
           * llamar, no un detalle que se mira después.
           *
           * ⚠️ **Y solo si se dijo.** Una fila «Recogida: —» en el aviso de
           * cada solicitud enseña a saltársela, y entonces no se lee el día
           * que sí pone «Aeropuerto».
           */
          (s.pickupPlace ? fila(esc(s.pickupPlace), 'Lo recoge en') : '') +
          fila(`${esc(precio)}, IVA incluido`, `Precio garantizado hasta el ${esc(garantia)}`)
      ) +
      (opciones.enlace ? boton('Abrir la solicitud', opciones.enlace) : ''),
    pie:
      'El coche NO está reservado: solo se le ha garantizado el precio. ' +
      'Este aviso sale al instante, en cuanto alguien pide que le llamen desde la web.',
    /** Debajo del botón, el filete se lee como una sección vacía. */
    pieSinFilete: true
  });

  /**
   * ⚠️ **El texto plano no es un adorno**, por la misma razón que en el resumen
   * diario: hay clientes de correo que solo enseñan esa versión, y un correo con
   * el texto vacío puntúa como spam. Este iba sin ella — y es justo el que no se
   * puede perder.
   */
  const text = [
    `${s.name} quiere ${coche}`,
    `Solicitud ${s.reference} — ${opciones.brandName}`,
    '',
    `Teléfono    ${formatPhone(s.phone)}`,
    ...(s.note ? [`Dice        «${s.note}»`] : []),
    '',
    `Coche       ${coche}`,
    `Fechas      ${fechas} (${dias} día${plural})`,
    ...(s.pickupPlace ? [`Recoge en   ${s.pickupPlace}`] : []),
    `Precio      ${precio}, IVA incluido`,
    `Garantizado hasta el ${garantia}`,
    ...(opciones.enlace ? ['', opciones.enlace] : []),
    '',
    'El coche NO está reservado: solo se le ha garantizado el precio.'
  ].join('\n');

  return { subject: `Solicitud ${s.reference} · ${coche} · ${fechas}`, html, text };
}
