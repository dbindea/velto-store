import { describe, expect, it } from 'vitest';

import {
  DIAS_ENCADENADOS,
  DIAS_POR_DEFECTO,
  RECOGIDA_POR_DEFECTO,
  propuestaInicial,
  sumarDias
} from './buscador';

/**
 * El recorrido encadenado de la portada: recogida → devolución → ver precios.
 *
 * ⚠️ **Lo que se comprueba aquí es la ARITMÉTICA, no la animación.** El
 * encadenado vive en el DOM —un evento del panel, dos fundidos y un
 * `requestSubmit()`— y eso se recorre en pantalla. Lo que sí se rompe en
 * silencio es la fecha que se preselecciona: una semana que se convierta en
 * seis días, o una hora que deje de ser la de apertura, no da ningún error y
 * solo se ve mirando el campo.
 */
describe('la devolución que se preselecciona al encadenar', () => {
  it('es una SEMANA, no los tres días de la propuesta inicial', () => {
    expect(DIAS_ENCADENADOS).toBe(7);
    expect(DIAS_POR_DEFECTO).toBe(3);
  });

  it('suma siete días exactos', () => {
    expect(sumarDias('2027-03-10T10:00', DIAS_ENCADENADOS)).toBe('2027-03-17T10:00');
  });

  /**
   * ⚠️ **La hora se conserva, y por eso no hay que ponerla aparte.** La
   * recogida nace a las 10:00 —la hora de apertura, la misma que propone el
   * backoffice— y `sumarDias()` no la toca. El día que alguien la cambiara por
   * una cuenta en milisegundos, un cambio de hora la movería sesenta minutos y
   * la devolución saldría a las 9 o a las 11 sin que nada avisara.
   */
  it('conserva la hora de apertura', () => {
    expect(RECOGIDA_POR_DEFECTO).toBe(10);
    const { desde } = propuestaInicial(new Date('2027-03-09T18:30:00'));
    expect(desde.endsWith('T10:00')).toBe(true);
    expect(sumarDias(desde, DIAS_ENCADENADOS).endsWith('T10:00')).toBe(true);
  });

  /** Cruzando el cambio de hora de marzo, que es cuando una cuenta en ms falla. */
  it('cruza el cambio de hora sin moverse', () => {
    expect(sumarDias('2027-03-25T10:00', DIAS_ENCADENADOS)).toBe('2027-04-01T10:00');
  });

  it('cruza el cambio de mes y el de año', () => {
    expect(sumarDias('2027-12-28T10:00', DIAS_ENCADENADOS)).toBe('2028-01-04T10:00');
  });
});
