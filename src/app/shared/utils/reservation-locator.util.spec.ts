import { describe, expect, it } from 'vitest';
import { reservationLocator } from './reservation-locator.util';

/**
 * ⚠️ **Estos casos están DUPLICADOS a propósito** en
 * `functions/src/documents/locator.spec.ts`, con los mismos valores. Es lo
 * único que impide que las dos copias de la fórmula diverjan y que el cliente
 * acabe con dos papeles del mismo alquiler y dos referencias distintas.
 */
describe('reservationLocator', () => {
  it('son los seis primeros caracteres del id, en mayúsculas y con prefijo R-', () => {
    // El caso real de producción, que es el que Dorel tiene delante.
    expect(reservationLocator('JtUe6Uy13SX2Q2lop0eX')).toBe('R-JTUE6U');
  });

  it('un id más corto que seis no se rellena', () => {
    expect(reservationLocator('abc')).toBe('R-ABC');
  });

  /**
   * ⚠️ Ausencia no es error: la pantalla llama a esto con `reservation.id`, que
   * el modelo declara opcional. Lo que no puede pasar es que reviente.
   */
  it('sin id devuelve solo el prefijo en vez de romper', () => {
    expect(reservationLocator(undefined)).toBe('R-');
    expect(reservationLocator(null)).toBe('R-');
    expect(reservationLocator('')).toBe('R-');
  });
});
