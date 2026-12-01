import { VehicleBlock } from '@shared/models/vehicle-block.model';
import { dayKey } from '@shared/utils/availability-calendar.util';

/**
 * Los días que un coche tiene **apartados** a mano, y qué impiden.
 *
 * ⚠️ **Aparte de la pantalla y con tests, por lo mismo que el calendario, el QR
 * del contrato y el aspa: un día mal apartado tiene exactamente la misma pinta
 * que uno bien apartado.** Y los dos fallos posibles son caros en direcciones
 * opuestas: apartar de más deja un coche sin alquilar sin que nadie sepa por
 * qué, y apartar de menos manda a un cliente a por un coche que está en el
 * taller.
 *
 * ⚠️ **Tiene un GEMELO en `functions/src/public/vehicle-block.ts`**, duplicado
 * por lo mismo que la aritmética del IVA y la curva de precios: la app y las
 * functions compilan con tsconfigs separados y **no pueden compartir módulo**
 * (`rootDir`). Si cambia la regla allí, cambia aquí — y los dos tests afirman
 * los mismos casos a propósito.
 *
 * ⚠️ **La web NO necesita una tercera copia**: su calendario pinta el `Set` de
 * días que le da la API (`busyDays`), no lo calcula.
 */

/**
 * Lee una fecha guardada, y devuelve `null` si no se puede.
 *
 * ⚠️ **NO se usa `toDate()` de `reservation-date.util`, que ante un valor
 * ilegible cae a HOY.** Aquel hace bien —lo escribieron para que el pipe `date`
 * no tumbe una pantalla entera—, pero aquí eso apartaría el día de hoy por un
 * bloqueo que nadie puede leer: un día en rojo al azar y sin explicación. Misma
 * razón que `availability-calendar.util.ts` y `public/core.ts`.
 */
function fechaEstricta(value: any): Date | null {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
  if (typeof value?.toDate === 'function') {
    const d = value.toDate();
    return d instanceof Date && !isNaN(d.getTime()) ? d : null;
  }
  const seconds = value?.seconds ?? value?._seconds;
  if (typeof seconds === 'number') {
    const d = new Date(seconds * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}

/** Medianoche local: la unidad en la que se aparta un día. */
function inicioDeDia(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/**
 * El día que el operador marcó, convertido al instante que se guarda.
 *
 * ⚠️ **MEDIODÍA UTC, y no medianoche local.** Costó un día entero de
 * desajuste, visto en pantalla el 1 de diciembre de 2026: apartando el 10, 11 y
 * 12 desde Madrid (UTC+1), lo guardado era `2026-12-09T23:00:00Z`, y la Cloud
 * Function —que corre en **UTC** y lee las partes con `getFullYear/Month/Date`—
 * veía el **9**. La web pintaba ocupados el 9, 10 y 11 mientras el backoffice
 * apartaba el 10, 11 y 12.
 *
 * El mediodía UTC cae en el mismo día natural leído desde cualquier huso entre
 * −11 y +11, así que las dos lecturas coinciden. Misma razón que el mediodía de
 * `diaDeReferencia()` en los avisos programados.
 *
 * ⚠️ **Vive aquí y no dentro del servicio** porque es justo la clase de cuenta
 * que se rompe en silencio: el bloqueo se guarda, la pantalla lo pinta bien y
 * lo que falla está a un huso de distancia.
 */
export function dayAtNoonUtc(d: Date): Date {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0));
}

/** El tramo de días de un bloqueo, ya leído. `null` si no se puede interpretar. */
export function blockDayRange(block: VehicleBlock): { desde: Date; hasta: Date } | null {
  const desde = fechaEstricta(block?.from);
  const hasta = fechaEstricta(block?.to);
  if (!desde || !hasta) return null;
  const a = inicioDeDia(desde);
  const b = inicioDeDia(hasta);
  if (b < a) return null;
  return { desde: a, hasta: b };
}

/**
 * Los días apartados, como claves `yyyy-MM-dd`, para pintarlos.
 *
 * ⚠️ **Un bloqueo con fechas ilegibles se SALTA**, igual que una reserva en
 * `occupiedDays()`: no se puede saber qué días ocupa, así que marcarlo sería
 * pintar de rojo un día inventado. Aquí se puede permitir porque el calendario
 * **propone** y quien decide de verdad es `checkVehicleAvailability()`, que
 * vuelve a cruzarlo todo antes de escribir.
 */
export function blockedDays(blocks: VehicleBlock[] | undefined): Set<string> {
  const dias = new Set<string>();
  for (const b of blocks || []) {
    const rango = blockDayRange(b);
    if (!rango) continue;
    // Tope de seguridad: una fecha disparatada no puede dejar el bucle dando
    // vueltas con el navegador colgado. Mismo tope que `occupiedDays()`.
    for (
      let i = 0, d = new Date(rango.desde);
      d <= rango.hasta && i < 1000;
      d.setDate(d.getDate() + 1), i++
    ) {
      dias.add(dayKey(d));
    }
  }
  return dias;
}

/**
 * El bloqueo que pisa este alquiler, si lo hay.
 *
 * ⚠️ **Se compara por DÍAS y con las DOS puntas dentro**, exactamente como
 * `occupiedDays()` pinta una reserva: un alquiler del 18 al 19 ocupa las dos
 * casillas, porque el coche sale el 18 y no vuelve hasta el 19. Un bloqueo el
 * día de la devolución sí choca: esa mañana el coche todavía está fuera.
 *
 * ⚠️ **Devuelve el bloqueo entero y no un booleano**, para que quien avise
 * pueda decir POR QUÉ está apartado. Un «no disponible» sin motivo es lo que
 * hace que el operador llame preguntando qué le pasa a la aplicación.
 */
export function blockForRange(
  blocks: VehicleBlock[] | undefined,
  pickupDateTime: Date,
  returnDateTime: Date
): VehicleBlock | null {
  if (!pickupDateTime || !returnDateTime) return null;
  if (isNaN(pickupDateTime.getTime()) || isNaN(returnDateTime.getTime())) return null;

  const inicio = inicioDeDia(pickupDateTime).getTime();
  const fin = inicioDeDia(returnDateTime).getTime();
  if (fin < inicio) return null;

  for (const b of blocks || []) {
    const rango = blockDayRange(b);
    if (!rango) continue;
    if (inicio <= rango.hasta.getTime() && rango.desde.getTime() <= fin) return b;
  }
  return null;
}

/** Lo máximo que se puede apartar de una vez. Un año ya es «este coche no se alquila». */
export const MAX_BLOCK_DAYS = 365;

/**
 * Qué impide guardar este bloqueo, como clave i18n. `null` si está bien.
 *
 * ⚠️ **Un bloqueo NO se pone encima de una reserva que bloquea.** Un coche
 * simultáneamente apartado y alquilado hace que el calendario diga dos cosas, y
 * lo honesto entonces es cancelar la reserva, no taparla. Quien llama le pasa
 * los días que las reservas ya ocupan —el mismo `Set` que pinta el calendario—,
 * así que las dos pantallas no pueden discrepar.
 */
export function blockProblem(
  desde: Date | null,
  hasta: Date | null,
  ocupadosPorReservas: Set<string>
): string | null {
  if (!desde) return 'vehicles.blocks.errors.datesRequired';

  const a = inicioDeDia(desde);
  // Un solo día es un bloqueo perfectamente normal —una cita de taller de una
  // mañana—, así que sin `hasta` se aparta el día de `desde` y ya está. Es la
  // diferencia con un alquiler, que necesita dos extremos porque se cobra por
  // bloques de 24 horas.
  const b = hasta ? inicioDeDia(hasta) : a;

  if (b < a) return 'vehicles.blocks.errors.endBeforeStart';

  const dias = Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
  if (dias > MAX_BLOCK_DAYS) return 'vehicles.blocks.errors.tooLong';

  for (let i = 0, d = new Date(a); d <= b && i < MAX_BLOCK_DAYS + 1; d.setDate(d.getDate() + 1), i++) {
    if (ocupadosPorReservas.has(dayKey(d))) return 'vehicles.blocks.errors.overlapsReservation';
  }

  return null;
}
