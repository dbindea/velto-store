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
