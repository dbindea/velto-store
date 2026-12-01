import { describe, expect, it } from 'vitest';

import { diasOcupados } from './core';
import { ventanaDeBloqueo } from './vehicle-block';

/**
 * ⚠️ Estos casos están **duplicados a propósito** en
 * `src/app/shared/utils/vehicle-block.util.spec.ts`. Es lo único que impide que
 * las dos copias de la regla diverjan, igual que con el IVA y la curva.
 */

const ts = (iso: string) => ({ seconds: Math.floor(new Date(`${iso}T00:00:00`).getTime() / 1000), nanoseconds: 0 });

describe('ventanaDeBloqueo', () => {
  it('convierte el `to` INCLUSIVO en un `fin` EXCLUSIVO', () => {
    const v = ventanaDeBloqueo({ from: ts('2027-03-10'), to: ts('2027-03-12') })!;
    expect(v.inicio.getDate()).toBe(10);
    // El 13 a medianoche: el día 12 queda dentro.
    expect(v.fin.getDate()).toBe(13);
  });

  it('un bloqueo de UN solo día ocupa ese día', () => {
    const v = ventanaDeBloqueo({ from: ts('2027-03-10'), to: ts('2027-03-10') })!;
    expect(v.inicio.getDate()).toBe(10);
    expect(v.fin.getDate()).toBe(11);
  });

  it('⚠️ un bloqueo ilegible se SALTA, no aparta medio calendario', () => {
    expect(ventanaDeBloqueo({ from: 'no soy una fecha', to: ts('2027-03-12') })).toBeNull();
    expect(ventanaDeBloqueo({ from: ts('2027-03-10') })).toBeNull();
    expect(ventanaDeBloqueo({})).toBeNull();
  });

  it('descarta un bloqueo invertido', () => {
    expect(ventanaDeBloqueo({ from: ts('2027-03-12'), to: ts('2027-03-10') })).toBeNull();
  });

  it('cruza el cambio de mes', () => {
    const v = ventanaDeBloqueo({ from: ts('2027-01-30'), to: ts('2027-01-31') })!;
    expect(v.fin.getMonth()).toBe(1); // febrero
    expect(v.fin.getDate()).toBe(1);
  });
});

describe('los días que la web acaba pintando', () => {
  it('marca las DOS puntas, igual que el gemelo de la app', () => {
    const v = ventanaDeBloqueo({ from: ts('2027-03-10'), to: ts('2027-03-12') })!;
    const dias = diasOcupados([v], new Date('2027-03-08T00:00:00'), 10);
    expect(dias).toContain('2027-03-10');
    expect(dias).toContain('2027-03-11');
    expect(dias).toContain('2027-03-12');
    expect(dias).not.toContain('2027-03-09');
    expect(dias).not.toContain('2027-03-13');
  });

  it('un solo día apartado pinta un solo día', () => {
    const v = ventanaDeBloqueo({ from: ts('2027-03-10'), to: ts('2027-03-10') })!;
    const dias = diasOcupados([v], new Date('2027-03-08T00:00:00'), 6);
    expect(dias).toEqual(['2027-03-10']);
  });
});

/**
 * ⚠️ El lado que destapó el fallo. La function corre en **UTC**, así que lee el
 * día con las partes UTC del instante guardado. Con los bloqueos a medianoche
 * de Madrid, apartar el 10 guardaba `2026-12-09T23:00:00Z` y aquí salía el
 * **9**: la web pintaba un día antes que el backoffice. Hoy se guardan a
 * mediodía UTC (`dayAtNoonUtc()` en la app) y las dos lecturas coinciden.
 */
describe('el día guardado se lee igual desde UTC', () => {
  const mediodiaUtc = (y: number, m: number, d: number) => ({
    seconds: Math.floor(Date.UTC(y, m - 1, d, 12, 0, 0) / 1000),
    nanoseconds: 0
  });

  it('un bloqueo guardado a mediodía UTC pinta los días que se marcaron', () => {
    const v = ventanaDeBloqueo({ from: mediodiaUtc(2026, 12, 10), to: mediodiaUtc(2026, 12, 12) })!;
    const dias = diasOcupados([v], new Date(2026, 11, 8), 10);
    expect(dias).toEqual(['2026-12-10', '2026-12-11', '2026-12-12']);
  });

  /**
   * ⚠️ **Lo que NO se puede comprobar aquí, y conviene saber por qué.** El
   * desajuste solo se ve cuando quien LEE está en UTC, y esta suite corre en la
   * hora de la máquina —Madrid—: con medianoche de Madrid guardada, aquí sale
   * el día bueno y en la function el anterior. O sea que un test de esto en
   * este fichero pasaría siempre y no cazaría nada.
   *
   * El control de verdad está en `vehicle-block.util.spec.ts` de la app, y es
   * la propiedad que hace que las dos lecturas coincidan: el instante que se
   * guarda cae en el **mismo día natural** leído con las partes UTC y con las
   * locales. Eso sí es cierto en cualquier huso.
   */
  it('y el primer día del rango sigue siendo el marcado', () => {
    const v = ventanaDeBloqueo({ from: mediodiaUtc(2026, 12, 10), to: mediodiaUtc(2026, 12, 10) })!;
    expect(v.inicio.getDate()).toBe(10);
  });
});
