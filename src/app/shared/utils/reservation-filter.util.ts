/**
 * Qué reservas pasan el filtro de la lista.
 *
 * ⚠️ **Aparte de la pantalla y con tests, por lo mismo que el calendario de
 * disponibilidad: un filtro mal calculado tiene exactamente la misma pinta que
 * uno bueno.** Lo que se rompe en silencio no es un dibujo feo — es una lista
 * que se lee como «no hay nada» teniendo trabajo dentro, que es justo el motivo
 * por el que esta pantalla dejó de abrirse en `reserved`.
 *
 * ⚠️ **No usa `toDate()` de `reservation-date.util`**, que ante un valor
 * ilegible **cae a HOY**. Aquí eso metería una reserva que nadie puede leer
 * dentro de cualquier rango que incluya hoy, o la sacaría de todos los demás:
 * un resultado inventado. Se reutiliza el lector estricto que ya existe.
 */

import { Reservation, ReservationStatus } from '@shared/models/reservation.model';
import { readInstant } from '@shared/utils/email-sent.util';

/** `all` es «no filtrar por esto». Es el centinela que ya usaba la pantalla. */
export const SIN_FILTRO = 'all';

export interface ReservationFilter {
  /** Texto libre: coche, matrícula, cliente, teléfono o el localizador. */
  search: string;
  status: ReservationStatus | typeof SIN_FILTRO;
  paymentStatus: string;
  /** Id del cliente, no su nombre: dos clientes pueden llamarse igual. */
  clientId: string;
  vehicleId: string;
  /** `yyyy-MM-dd`, como los sueltan los `input[type=date]`. */
  from: string;
  to: string;
}

export const FILTRO_VACIO: ReservationFilter = {
  search: '',
  status: SIN_FILTRO,
  paymentStatus: SIN_FILTRO,
  clientId: SIN_FILTRO,
  vehicleId: SIN_FILTRO,
  from: '',
  to: ''
};

/**
 * Cuántos filtros hay puestos.
 *
 * ⚠️ **Se cuenta para poder DECIRLO en el botón.** Una lista recortada que no
 * explica por qué se lee como pérdida de datos; con «Quitar filtros (3)»
 * delante, se lee como lo que es. Es la mitad que hace seguro guardar el filtro
 * entre pantallas.
 */
export function contarFiltros(f: ReservationFilter): number {
  let n = 0;
  if (f.search.trim()) n++;
  if (f.status !== SIN_FILTRO) n++;
  if (f.paymentStatus !== SIN_FILTRO) n++;
  if (f.clientId !== SIN_FILTRO) n++;
  if (f.vehicleId !== SIN_FILTRO) n++;
  if (f.from) n++;
  if (f.to) n++;
  return n;
}

export function hayFiltros(f: ReservationFilter): boolean {
  return contarFiltros(f) > 0;
}

/**
 * El inicio del día local de un `yyyy-MM-dd`.
 *
 * ⚠️ **Nada de `new Date('2026-12-20')`**: una cadena así la interpreta el
 * motor como **UTC**, así que en España sale el día 19 a las 23:00 y un
 * alquiler que empieza el 20 por la mañana se queda fuera de su propio filtro.
 * Se construye por partes, que es la misma regla que `parseDateTimeInput()`.
 */
function desdeInput(valor: string, finDeDia: boolean): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor || '');
  if (!m) return null;
  const [, a, mes, d] = m;
  return finDeDia
    ? new Date(+a, +mes - 1, +d, 23, 59, 59, 999)
    : new Date(+a, +mes - 1, +d, 0, 0, 0, 0);
}

/**
 * ¿Esta reserva toca el rango pedido?
 *
 * ⚠️ **SOLAPE, no contención, y la pantalla lo dice.** «Fechas reservado» para
 * quien atiende el mostrador significa «qué tengo en estas fechas»: con
 * contención, un alquiler del 28 de noviembre al 3 de diciembre desaparecería
 * al pedir diciembre, que es cuando más falta hace verlo.
 *
 * ⚠️ **Una reserva con fechas ilegibles NO se descarta**: se deja pasar. Es la
 * misma elección que el calendario del backoffice —allí se salta la reserva en
 * vez de pintarla de rojo— y por el mismo motivo: aquí hay un operador delante,
 * y esconder una fila por un dato que nadie puede leer es peor que enseñarla.
 */
export function tocaElRango(
  reserva: Pick<Reservation, 'pickupDateTime' | 'returnDateTime'>,
  from: string,
  to: string
): boolean {
  const desde = desdeInput(from, false);
  const hasta = desdeInput(to, true);
  if (!desde && !hasta) return true;

  const recogida = readInstant(reserva.pickupDateTime);
  const devolucion = readInstant(reserva.returnDateTime);
  // Sin ninguna fecha legible no hay nada contra lo que comparar.
  if (!recogida && !devolucion) return true;

  const inicio = recogida ?? devolucion!;
  const fin = devolucion ?? recogida!;

  if (hasta && inicio.getTime() > hasta.getTime()) return false;
  if (desde && fin.getTime() < desde.getTime()) return false;
  return true;
}

/** El texto contra el que se busca. Se compone una vez por fila. */
function pajar(r: Reservation): string {
  return [
    r.id,
    r.vehicleSnapshot?.brand,
    r.vehicleSnapshot?.model,
    r.vehicleSnapshot?.plateNumber,
    r.clientSnapshot?.fullName,
    r.clientSnapshot?.phone,
    r.clientSnapshot?.documentNumber
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

/**
 * Las reservas que pasan el filtro, ordenadas de la más reciente a la más
 * antigua.
 *
 * ⚠️ **El orden se decide aquí y no en la consulta**: la consulta ya trae las
 * N más recientes, pero las fechas viven en un mapa `{seconds, nanoseconds}` y
 * lo que de verdad manda sobre lo que se ve es este orden.
 */
export function filtrarReservas(
  reservas: Reservation[],
  f: ReservationFilter
): Reservation[] {
  const termino = f.search.trim().toLowerCase();

  const resultado = reservas.filter(r => {
    if (f.status !== SIN_FILTRO && r.reservationStatus !== f.status) return false;
    if (f.paymentStatus !== SIN_FILTRO && r.paymentStatus !== f.paymentStatus) return false;
    if (f.clientId !== SIN_FILTRO && r.clientId !== f.clientId) return false;
    if (f.vehicleId !== SIN_FILTRO && r.vehicleId !== f.vehicleId) return false;
    if (!tocaElRango(r, f.from, f.to)) return false;
    if (termino && !pajar(r).includes(termino)) return false;
    return true;
  });

  return resultado.sort((a, b) => {
    const ta = readInstant(a.pickupDateTime)?.getTime() ?? 0;
    const tb = readInstant(b.pickupDateTime)?.getTime() ?? 0;
    return tb - ta;
  });
}

/** Una opción de desplegable derivada de las reservas cargadas. */
export interface OpcionFiltro {
  value: string;
  label: string;
}

/**
 * Los clientes que de verdad tienen alguna reserva en la lista.
 *
 * ⚠️ **Se derivan de lo cargado, NO de la colección `clients`.** Es el
 * razonamiento de `invoiceKinds()`: una opción que no puede encontrar nada es
 * un desplegable que miente. Con la lista de clientes entera, elegir uno cuyas
 * reservas estén todas más allá del tope daría «Ninguna reserva con este
 * filtro» siendo **falso**.
 */
export function clientesDe(reservas: Reservation[]): OpcionFiltro[] {
  const vistos = new Map<string, string>();
  for (const r of reservas) {
    if (!r.clientId) continue;
    if (!vistos.has(r.clientId)) {
      vistos.set(r.clientId, r.clientSnapshot?.fullName || r.clientId);
    }
  }
  return [...vistos.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/** Los coches que de verdad aparecen en la lista. Mismo motivo que arriba. */
export function vehiculosDe(reservas: Reservation[]): OpcionFiltro[] {
  const vistos = new Map<string, string>();
  for (const r of reservas) {
    if (!r.vehicleId) continue;
    if (!vistos.has(r.vehicleId)) {
      const v = r.vehicleSnapshot;
      const nombre = v ? `${v.brand} ${v.model} · ${v.plateNumber}`.trim() : r.vehicleId;
      vistos.set(r.vehicleId, nombre);
    }
  }
  return [...vistos.entries()]
    .map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}
