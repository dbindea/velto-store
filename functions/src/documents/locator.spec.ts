import { describe, expect, it } from 'vitest';
import { reservationLocator } from './locator';

/**
 * ⚠️ **Este es el lado que decide lo que va IMPRESO.** El localizador sale en
 * tres documentos del cliente —el justificante de reserva, el parte de
 * inspección y el recibo de cobro— y hasta ahora **ningún test lo tocaba**: se
 * podía cambiar el prefijo de los tres papeles sin que nada protestara.
 *
 * ⚠️ **Los casos están duplicados a propósito** en
 * `src/app/shared/utils/reservation-locator.util.spec.ts`, con los mismos
 * valores. Es la misma técnica que el IVA y la curva de precios: dos copias de
 * la fórmula solo son seguras mientras los dos tests afirmen lo mismo.
 */
describe('reservationLocator', () => {
  it('son los seis primeros caracteres del id, en mayúsculas y con prefijo R-', () => {
    expect(reservationLocator('JtUe6Uy13SX2Q2lop0eX')).toBe('R-JTUE6U');
  });

  it('un id más corto que seis no se rellena', () => {
    expect(reservationLocator('abc')).toBe('R-ABC');
  });

  it('sin id devuelve solo el prefijo en vez de romper', () => {
    expect(reservationLocator('')).toBe('R-');
  });
});
