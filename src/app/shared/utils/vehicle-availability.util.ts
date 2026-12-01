/**
 * Qué dice del alquiler lo que le pasa al COCHE: su estado y sus papeles.
 *
 * Dos preguntas distintas y las dos viven aquí porque se contestan en el mismo
 * sitio —el buscador de disponibilidad y el servicio que crea la reserva—:
 * `fleetAvailability()` mira el estado y `papelCaducado()` mira la ITV y el
 * seguro contra las fechas que se piden.
 *
 * ⚠️ **Ninguna de las dos BLOQUEA ya por los papeles.** Desde el 1 de diciembre
 * de 2026 la ITV y el seguro caducados solo avisan —en rojo—, por decisión de
 * Dorel; lo único que aparta un coche de unas fechas son las reservas que
 * bloquean y los días apartados a mano (`vehicleBlocks`). El porqué, en
 * `papelCaducado()`.
 *
 * ⚠️ **La disponibilidad es una pregunta sobre un RANGO DE FECHAS, y el estado
 * es un hecho de hoy.** Confundirlos costó un fallo concreto en producción el 21
 * de septiembre de 2026: un coche alquilado hasta el 26 se ofrecía como «El
 * vehículo no está disponible en la flota» al pedirlo para el 1 de octubre, con
 * las fechas sin solaparse por cinco días. Quien contesta de verdad es el cruce
 * con las reservas que bloquean; esto solo aparta lo que no se alquila nunca.
 *
 * ⚠️ **El estado SÍ se mueve solo, y por eso el fallo se veía tanto.** Lo pone
 * `rented` el parte de entrega y lo devuelve el de devolución
 * (`inspection.service.ts`), además de la ficha del coche. Es decir: durante
 * todo un alquiler el coche está en `rented`, y mientras el estado decidiera la
 * disponibilidad no se le podía reservar ninguna fecha futura — que es
 * exactamente lo que pasó.
 *
 * ⚠️ **Existe como función propia porque las dos autoridades discrepaban.**
 * `searchAvailability()` miraba el estado y `checkVehicleAvailability()` —el que
 * de verdad guarda la creación— no lo miraba nunca: el asistente escondía un
 * coche que el servicio habría dejado reservar. Con la regla en un solo sitio y
 * con nombre, el siguiente que necesite preguntarlo no escribe su propia
 * versión.
 */

import { VehicleStatus } from '@shared/models/vehicle.model';
import { MaintenanceStatus, MaintenanceType } from '@shared/models/vehicle-maintenance.model';

export interface FleetAvailability {
  /** Verdadero solo si el coche no se puede alquilar en ninguna fecha. */
  blocks: boolean;
  /**
   * Clave i18n de un aviso que **no impide** reservar.
   *
   * Misma idea que la ITV vencida: quien está en el mostrador con el cliente
   * delante tiene que poder decidir, y lo que no puede es **no saberlo**.
   */
  warning?: string;
}

/**
 * Lo que el estado del coche permite.
 *
 * - `available` — nada que decir.
 * - `rented` — está fuera **ahora**, no en las fechas que se piden. Lo decide el
 *   cruce de fechas; aquí no se bloquea ni se avisa, o toda la flota ocupada
 *   saldría con un aviso que nadie leería.
 * - `maintenance` — se ofrece, pero diciéndolo: puede seguir en el taller.
 * - `out_of_service` — eso no es «ocupado ahora», es «este coche no se alquila».
 */
export function fleetAvailability(status: VehicleStatus | undefined): FleetAvailability {
  if (status === 'out_of_service') {
    return { blocks: true, warning: undefined };
  }
  if (status === 'maintenance') {
    return { blocks: false, warning: 'reservations.availability.inMaintenance' };
  }
  return { blocks: false };
}

// ---------------------------------------------------------------------------
// Los papeles del coche: ITV y seguro
// ---------------------------------------------------------------------------

/**
 * Los papeles **de circulación**: los que, caducados, sacan al coche de la ley.
 *
 * ⚠️ **La distinción es de negocio y hay que mantenerla**, aunque desde el 1 de
 * diciembre de 2026 ya no bloqueen. Sin ITV en vigor el coche no puede estar en
 * la vía pública, y sin seguro tampoco: entregarlo es una infracción del
 * arrendador y un siniestro sin cobertura. Un cambio de aceite vencido es otra
 * cosa —conviene hacerlo, y el coche circula—.
 *
 * Lo que esta lista decide hoy es **qué aviso sale en rojo**. Aplicar el rojo a
 * todos los mantenimientos es exactamente el fallo que ya se pagó en el correo
 * de las 9:00: una alarma que cubre todo deja de leerse, y arrastra consigo a
 * la que sí importa.
 *
 * Si algún día hay que avisar en rojo por otro concepto, se añade aquí y se le
 * pone su mensaje en `MENSAJES_DE_PAPEL`: el compilador obliga a escribir los dos.
 */
export const PAPELES_DE_CIRCULACION = ['itv', 'insurance'] as const;

export type PapelDeCirculacion = (typeof PAPELES_DE_CIRCULACION)[number];

/**
 * Qué se le dice al operador, **nombrando el papel que falta**.
 *
 * ⚠️ Una clave por tipo, y no una genérica con el concepto interpolado. «No se
 * puede alquilar: mantenimiento pendiente» no dice qué hay que hacer, y lo que
 * Dorel pidió es exactamente eso: *«que salga el mensaje claro de itv, o seguro
 * o cualquier cosa que lo detenga»*.
 */
const MENSAJES_DE_PAPEL: Record<PapelDeCirculacion, string> = {
  itv: 'reservations.availability.itvExpired',
  insurance: 'reservations.availability.insuranceExpired'
};

/** Un mantenimiento sigue pendiente mientras no se haya hecho ni anulado. */
const OPEN_STATUSES: MaintenanceStatus[] = ['pending', 'scheduled', 'overdue'];

/** Lo único que hace falta de un `VehicleMaintenance` para decidir. */
export interface MaintenanceDue {
  type: MaintenanceType;
  status: MaintenanceStatus;
  /** `nextDueDate` ya convertida. `null` si el registro no lleva fecha. */
  dueDate: Date | null;
}

export interface PapelCaducado {
  type: PapelDeCirculacion;
  /** El día en que caduca, para poder enseñarlo al lado del motivo. */
  dueDate: Date;
  /** Clave i18n que nombra el papel. */
  message: string;
}

/** Medianoche local, que es la unidad en la que caduca un papel. */
function startOfDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

/**
 * Lo que hace falta para saber si un mantenimiento se ha pasado.
 *
 * ⚠️ **Los kilómetros van dentro porque un mantenimiento vence por DOS
 * caminos**, y olvidar el segundo no da ningún error: el registro simplemente
 * no sale en la lista de vencidos.
 */
export interface MaintenanceDeadline {
  status: MaintenanceStatus;
  /** `nextDueDate` ya convertida. `null` si el registro no lleva fecha. */
  dueDate: Date | null;
  /** `nextDueKm`, si se pactó un kilometraje. */
  dueKm?: number;
  /** Los kilómetros que marca el coche hoy. */
  currentKm?: number;
}

/**
 * ¿Está pasado este mantenimiento?
 *
 * ⚠️ **Por fecha O por kilómetros, y ese «o» es todo el motivo de que exista.**
 * El panel comparaba solo `nextDueDate` y descartaba de entrada lo que no
 * llevara fecha (`if (!m.nextDueDate) return false`), así que un cambio de
 * aceite con «Km del recordatorio» puesto y la fecha vacía —lo que sale del
 * formulario de la ficha del coche sin tocar nada más— **no aparecía en ninguna
 * de las dos tarjetas de mantenimiento**: ni en vencidos ni en próximos.
 *
 * Peor aún, el mismo registro tenía dos verdades opuestas en dos pantallas: la
 * pestaña de mantenimiento del coche lo pinta «Vencido» —usa los kilómetros— y
 * el panel lo metía en «Próximos a vencer» porque su fecha todavía era futura.
 *
 * ⚠️ **Un registro ya hecho o anulado no vence.** Se comprueba antes que nada:
 * un `completed` con fecha pasada no es una tarea pendiente.
 *
 * ⚠️ **Y se compara por DÍAS, igual que `papelCaducado()`.** Las fechas de
 * vencimiento se guardan a medianoche: comparando instantes, una ITV que vale
 * hasta el 10 de octubre salía «vencida» ese mismo día a las nueve de la mañana
 * — y la pantalla de Eventos habría prohibido alquilar un coche que el buscador
 * sí ofrece, porque aquel sí cuenta días. Dos reglas del mismo papel tienen que
 * caducar el mismo día.
 */
export function maintenanceOverdue(m: MaintenanceDeadline, now: Date): boolean {
  if (!OPEN_STATUSES.includes(m.status)) return false;

  if (m.dueDate && !isNaN(m.dueDate.getTime()) && startOfDay(m.dueDate) < startOfDay(now)) {
    return true;
  }
  if (m.dueKm !== undefined && m.currentKm !== undefined && m.currentKm >= m.dueKm) {
    return true;
  }
  return false;
}

/**
 * ¿Vence pronto, sin estar pasado todavía?
 *
 * ⚠️ **Lo ya vencido NO entra aquí**, y por eso pregunta primero por
 * `maintenanceOverdue()` en vez de mirar solo la fecha. Un registro pasado por
 * kilómetros con la fecha aún futura caía en «Próximos a vencer» — o sea que la
 * pantalla lo anunciaba como algo que llegará cuando ya había llegado.
 */
export function maintenanceDueSoon(
  m: MaintenanceDeadline,
  now: Date,
  withinDays: number
): boolean {
  if (!OPEN_STATUSES.includes(m.status)) return false;
  if (maintenanceOverdue(m, now)) return false;
  if (!m.dueDate || isNaN(m.dueDate.getTime())) return false;

  /**
   * ⚠️ **También por días, y no es simetría gratuita.** Con la ventana medida en
   * instantes, un registro que vence **hoy** —fecha guardada a medianoche—
   * dejaba de estar vencido (ya no lo está, se compara por días) y tampoco
   * llegaba a «próximo», porque su medianoche es anterior a la hora actual. Se
   * caía de las dos tarjetas el día que más falta hace verlo.
   */
  const hoy = startOfDay(now);
  const horizonte = hoy + withinDays * 24 * 60 * 60 * 1000;
  return startOfDay(m.dueDate) >= hoy && startOfDay(m.dueDate) <= horizonte;
}

/**
 * El papel de circulación que caduca antes de que este coche vuelva, si lo hay.
 *
 * ⚠️ **Se compara contra la fecha de DEVOLUCIÓN, no contra hoy.** Es lo que
 * hace que el aviso sea CIERTO: con la ITV caducando el 10 de octubre,
 * alquilar del 1 al 5 es legal y alquilar del 8 al 12 no, porque los días 11 y
 * 12 el coche estaría circulando sin ella. Mirando solo el día de hoy, el
 * segundo alquiler no diría nada. Es la diferencia con el aviso genérico de
 * `searchAvailability()` (`vencidosPorVehiculo`), que mide instantes contra
 * ahora y no sabe nombrar el papel ni dar su fecha.
 *
 * ⚠️ **Y se compara por DÍAS.** Las fechas de vencimiento se guardan a
 * medianoche y la devolución tiene hora: con una comparación de instantes, un
 * coche con la ITV hasta el 10 devuelto el día 10 a las diez de la mañana
 * saldría señalado, y ese día el papel todavía vale.
 *
 * ⚠️ **Esto AVISA y NO impide, y es la SEGUNDA reversión de esta raya.**
 * Nació avisando; el 21 de septiembre de 2026 pasó a bloquear a petición de
 * Dorel (*«que yo no pueda alquilar el coche pasada esta fecha hasta no hacer
 * la itv»*); y el **1 de diciembre de 2026** volvió a avisar, también a
 * petición suya: *«no bloqueamos por algo que a futuro se resuelve en una hora.
 * que la gente reserve y luego ya yo pasaré la itv o pagaré el seguro
 * renovado… no tiene sentido bloquear ni backoffice ni pública. avisar sí, con
 * rojo»*. Para apartar días concretos —el día que lleve el coche a pasar la
 * ITV— está `vehicleBlocks`, que es una decisión por fechas y no un trámite
 * pendiente.
 *
 * ⚠️ **Se conserva el nombre del papel y su fecha**, que es lo que el aviso
 * necesita para poder decirse en rojo sin mentir. Un «mantenimiento vencido» a
 * secas no vale: no dice qué hay que hacer ni cuándo.
 */
export function papelCaducado(
  registros: MaintenanceDue[],
  returnDateTime: Date
): PapelCaducado | undefined {
  const devolucion = startOfDay(returnDateTime);
  let peor: PapelCaducado | undefined;

  for (const r of registros) {
    if (!r.dueDate || isNaN(r.dueDate.getTime())) continue;
    if (!OPEN_STATUSES.includes(r.status)) continue;
    if (!(PAPELES_DE_CIRCULACION as readonly MaintenanceType[]).includes(r.type)) continue;
    // El día del vencimiento todavía vale; el siguiente ya no.
    if (startOfDay(r.dueDate) >= devolucion) continue;

    const tipo = r.type as PapelDeCirculacion;
    // El que caduca antes: es el que hay que resolver primero y el que explica
    // mejor por qué hay que avisar.
    if (!peor || r.dueDate < peor.dueDate) {
      peor = { type: tipo, dueDate: r.dueDate, message: MENSAJES_DE_PAPEL[tipo] };
    }
  }

  return peor;
}

/** Lo que el buscador tiene que enseñar de un coche que SÍ se puede elegir. */
export interface AvisoDeCoche {
  /** Clave i18n, o `undefined` si no hay nada que decir. */
  message?: string;
  /** La fecha de caducidad, solo cuando el aviso es de un papel. */
  dueDate?: Date;
  /**
   * Si el aviso va en **rojo**.
   *
   * ⚠️ **Solo lo enciende un papel de circulación caducado**, y eso es todo el
   * motivo de que este campo exista. Pintando en rojo cualquier
   * `warningMessage`, el coche en taller y el cambio de aceite vencido salen
   * igual de alarmados que un coche sin ITV — que es exactamente el fallo que
   * ya se pagó en el correo de las 9:00 y que `digest-email.spec.ts` vigila:
   * una alarma que cubre todo deja de leerse, y arrastra consigo a la que sí
   * importa.
   */
  grave: boolean;
}

/**
 * Qué aviso le toca a un coche que se puede elegir, y de qué color.
 *
 * ⚠️ **El orden NO es arbitrario: manda el papel.** El aviso genérico de
 * mantenimiento vencido mide instantes contra **hoy** y no sabe nombrar el
 * documento ni dar su fecha; `papelCaducado()` compara contra la **devolución**
 * y trae las dos cosas. Dejando ganar al genérico se pierde justo la
 * información que hace falta para decidir, y reaparece la discrepancia de 24
 * horas que los tests de este fichero existen para impedir.
 *
 * ⚠️ **Vive aquí, y no dentro de `searchAvailability()`, porque allí no hay
 * red.** No existen specs de servicio en esta aplicación, así que una decisión
 * escrita dentro del bucle del buscador no la comprueba nadie. Es la misma
 * razón por la que la aritmética del calendario y la del QR viven aparte.
 */
export function avisoDeCoche(
  papel: PapelCaducado | undefined,
  mantenimientoVencido: boolean,
  avisoDelEstado: string | undefined
): AvisoDeCoche {
  if (papel) return { message: papel.message, dueDate: papel.dueDate, grave: true };
  if (mantenimientoVencido) {
    return { message: 'reservations.availability.maintenanceOverdue', grave: false };
  }
  return { message: avisoDelEstado, grave: false };
}

/**
 * El estado del coche después de una devolución.
 *
 * ⚠️ **No resucita un coche que alguien apartó a propósito.** La devolución
 * ponía `available` a secas, así que un coche marcado «Fuera de servicio»
 * mientras estaba alquilado —se rompió durante el alquiler, que es cuando pasa—
 * volvía a la flota solo por terminar el parte, y nadie se enteraba. Lo que la
 * devolución sabe es que el coche ya no está fuera; que vuelva a alquilarse es
 * otra decisión, y la tomó quien cambió el estado.
 */
export function statusAfterReturn(current: VehicleStatus | undefined): VehicleStatus {
  if (current === 'maintenance' || current === 'out_of_service') return current;
  return 'available';
}
