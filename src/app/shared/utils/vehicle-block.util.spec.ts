import { describe, expect, it } from 'vitest';

import { VehicleBlock } from '@shared/models/vehicle-block.model';
import {
  blockDayRange,
  blockForRange,
  blockProblem,
  blockedDays,
  dayAtNoonUtc,
  MAX_BLOCK_DAYS
} from '@shared/utils/vehicle-block.util';

/**
 * ⚠️ Estos casos están **duplicados a propósito** en
 * `functions/src/public/vehicle-block.spec.ts`. Es lo único que impide que las
 * dos copias de la regla diverjan, igual que con el IVA y la curva de precios.
 */

/** Un bloqueo como lo devuelve Firestore: mapa `{ seconds }`, que es lo que de verdad llega. */
function bloque(desde: string, hasta: string, extra: Partial<VehicleBlock> = {}): VehicleBlock {
  const t = (iso: string) => ({ seconds: Math.floor(new Date(iso + 'T00:00:00').getTime() / 1000), nanoseconds: 0 });
  return {
    id: `b-${desde}`,
    vehicleId: 'v1',
    from: t(desde),
    to: t(hasta),
    reason: 'maintenance',
    ...extra
  };
}

const dia = (iso: string) => new Date(`${iso}T10:00:00`);

describe('blockDayRange', () => {
  it('lee un mapa { seconds } de Firestore, que es la forma que de verdad llega', () => {
    const r = blockDayRange(bloque('2027-03-10', '2027-03-12'));
    expect(r?.desde.getDate()).toBe(10);
    expect(r?.hasta.getDate()).toBe(12);
  });

  it('lee un Timestamp con .toDate()', () => {
    const b = {
      vehicleId: 'v1',
      reason: 'repair' as const,
      from: { toDate: () => new Date('2027-03-10T00:00:00') },
      to: { toDate: () => new Date('2027-03-10T00:00:00') }
    };
    expect(blockDayRange(b)?.desde.getDate()).toBe(10);
  });

  it('devuelve null —y NO la fecha de hoy— cuando no se puede leer', () => {
    expect(blockDayRange(bloque('2027-03-10', '2027-03-12', { from: 'no soy una fecha' }))).toBeNull();
    expect(blockDayRange({ vehicleId: 'v1', reason: 'other', from: null, to: null })).toBeNull();
  });

  it('descarta un bloqueo invertido en vez de apartar medio calendario', () => {
    expect(blockDayRange(bloque('2027-03-12', '2027-03-10'))).toBeNull();
  });
});

describe('blockedDays', () => {
  it('marca las DOS puntas, igual que una reserva', () => {
    const dias = blockedDays([bloque('2027-03-10', '2027-03-12')]);
    expect([...dias].sort()).toEqual(['2027-03-10', '2027-03-11', '2027-03-12']);
  });

  it('un bloqueo de un solo día marca ese día', () => {
    expect([...blockedDays([bloque('2027-03-10', '2027-03-10')])]).toEqual(['2027-03-10']);
  });

  it('un bloqueo ilegible se SALTA en vez de pintar un día inventado', () => {
    const dias = blockedDays([
      bloque('2027-03-10', '2027-03-10'),
      bloque('2027-03-20', '2027-03-21', { to: undefined })
    ]);
    expect([...dias]).toEqual(['2027-03-10']);
  });

  it('cruza el cambio de mes sin perder días', () => {
    const dias = blockedDays([bloque('2027-01-30', '2027-02-02')]);
    expect([...dias].sort()).toEqual(['2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02']);
  });

  it('sin bloqueos no aparta nada', () => {
    expect(blockedDays(undefined).size).toBe(0);
    expect(blockedDays([]).size).toBe(0);
  });
});

describe('blockForRange', () => {
  const bloqueos = [bloque('2027-03-10', '2027-03-12')];

  it('no choca un alquiler que termina ANTES', () => {
    expect(blockForRange(bloqueos, dia('2027-03-05'), dia('2027-03-09'))).toBeNull();
  });

  it('no choca un alquiler que empieza DESPUÉS', () => {
    expect(blockForRange(bloqueos, dia('2027-03-13'), dia('2027-03-15'))).toBeNull();
  });

  it('⚠️ el día de la DEVOLUCIÓN cuenta: esa mañana el coche sigue fuera', () => {
    expect(blockForRange(bloqueos, dia('2027-03-07'), dia('2027-03-10'))?.id).toBe('b-2027-03-10');
  });

  it('⚠️ el día de la RECOGIDA cuenta', () => {
    expect(blockForRange(bloqueos, dia('2027-03-12'), dia('2027-03-15'))?.id).toBe('b-2027-03-10');
  });

  it('choca un alquiler que se lo traga entero', () => {
    expect(blockForRange(bloqueos, dia('2027-03-01'), dia('2027-03-31'))?.id).toBe('b-2027-03-10');
  });

  it('devuelve el bloqueo entero, para poder decir POR QUÉ', () => {
    const b = blockForRange([bloque('2027-03-10', '2027-03-12', { reason: 'rented_by_owner' })], dia('2027-03-11'), dia('2027-03-11'));
    expect(b?.reason).toBe('rented_by_owner');
  });

  it('un bloqueo ilegible no choca con nada', () => {
    expect(blockForRange([bloque('2027-03-10', '2027-03-12', { from: {} })], dia('2027-03-11'), dia('2027-03-11'))).toBeNull();
  });

  it('la hora no cuenta: se compara por días', () => {
    const tarde = new Date('2027-03-09T23:30:00');
    const manana = new Date('2027-03-10T00:30:00');
    expect(blockForRange(bloqueos, tarde, tarde)).toBeNull();
    expect(blockForRange(bloqueos, manana, manana)?.id).toBe('b-2027-03-10');
  });
});

describe('blockProblem', () => {
  const sinReservas = new Set<string>();

  it('exige al menos la fecha de inicio', () => {
    expect(blockProblem(null, null, sinReservas)).toBe('vehicles.blocks.errors.datesRequired');
  });

  it('⚠️ un SOLO día es válido: sin fin, se aparta el día de inicio', () => {
    expect(blockProblem(dia('2027-03-10'), null, sinReservas)).toBeNull();
  });

  it('rechaza un rango invertido', () => {
    expect(blockProblem(dia('2027-03-12'), dia('2027-03-10'), sinReservas)).toBe(
      'vehicles.blocks.errors.endBeforeStart'
    );
  });

  it('⚠️ rechaza pisar una reserva que bloquea, en vez de taparla', () => {
    const ocupados = new Set(['2027-03-11']);
    expect(blockProblem(dia('2027-03-10'), dia('2027-03-12'), ocupados)).toBe(
      'vehicles.blocks.errors.overlapsReservation'
    );
  });

  it('su control: el mismo rango sin reservas en medio sí vale', () => {
    const ocupados = new Set(['2027-03-20']);
    expect(blockProblem(dia('2027-03-10'), dia('2027-03-12'), ocupados)).toBeNull();
  });

  it('rechaza apartar más de un año', () => {
    const desde = dia('2027-01-01');
    const hasta = new Date(desde);
    hasta.setDate(hasta.getDate() + MAX_BLOCK_DAYS);
    expect(blockProblem(desde, hasta, sinReservas)).toBe('vehicles.blocks.errors.tooLong');
  });

  it('su control: justo un año cabe', () => {
    const desde = dia('2027-01-01');
    const hasta = new Date(desde);
    hasta.setDate(hasta.getDate() + MAX_BLOCK_DAYS - 1);
    expect(blockProblem(desde, hasta, sinReservas)).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// El día que se guarda, y el huso horario
//
// ⚠️ Este bloque existe por un fallo que se vio EN PANTALLA el 1 de diciembre
// de 2026: con las fechas a medianoche local, apartar el 10, 11 y 12 desde
// Madrid guardaba `2026-12-09T23:00:00Z` y la web pintaba ocupados el 9, 10 y
// 11. El backoffice y el cliente decían cosas distintas con un día de
// diferencia, y nada fallaba.
// ---------------------------------------------------------------------------

describe('dayAtNoonUtc', () => {
  it('guarda el día que se marcó, a mediodía UTC', () => {
    const d = dayAtNoonUtc(new Date(2026, 11, 10, 0, 0, 0));
    expect(d.toISOString()).toBe('2026-12-10T12:00:00.000Z');
  });

  it('la hora del día marcado da igual: solo cuenta el día', () => {
    const a = dayAtNoonUtc(new Date(2026, 11, 10, 0, 0, 0));
    const b = dayAtNoonUtc(new Date(2026, 11, 10, 23, 59, 59));
    expect(a.getTime()).toBe(b.getTime());
  });

  /**
   * ⚠️ El control, y la razón de ser de toda la función: leído con las partes
   * **UTC** —que es como lo lee la Cloud Function, porque corre en UTC— tiene
   * que salir el MISMO día que marcó el operador. Con medianoche local salía el
   * anterior.
   */
  it('leído en UTC sale el mismo día que se marcó', () => {
    const d = dayAtNoonUtc(new Date(2026, 11, 10, 0, 0, 0));
    expect(d.getUTCFullYear()).toBe(2026);
    expect(d.getUTCMonth()).toBe(11);
    expect(d.getUTCDate()).toBe(10);
  });

  it('y leído en local también', () => {
    const d = dayAtNoonUtc(new Date(2026, 11, 10, 0, 0, 0));
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(10);
  });

  it('lo guardado se vuelve a leer como el mismo día', () => {
    const guardado = { seconds: Math.floor(dayAtNoonUtc(new Date(2026, 11, 10)).getTime() / 1000) };
    const r = blockDayRange({ vehicleId: 'v1', reason: 'other', from: guardado, to: guardado });
    expect(r?.desde.getDate()).toBe(10);
  });
});
