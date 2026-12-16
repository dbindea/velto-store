import { describe, expect, it } from 'vitest';
import { tituloDeDocumento } from './document-title.util';

const MARCA = 'VELTO MOBILITY';

describe('tituloDeDocumento', () => {
  it('sin parte deja la marca a secas', () => {
    expect(tituloDeDocumento(undefined, MARCA)).toBe(MARCA);
    expect(tituloDeDocumento(null, MARCA)).toBe(MARCA);
    expect(tituloDeDocumento('', MARCA)).toBe(MARCA);
  });

  it('compone «parte · MARCA»', () => {
    expect(tituloDeDocumento('Pago seguro con tarjeta', MARCA)).toBe(
      'Pago seguro con tarjeta · VELTO MOBILITY'
    );
  });

  /**
   * El caso que de verdad importa: el router llama a la estrategia en cada
   * navegación, así que una pantalla titulada con la propia marca dejaría
   * «VELTO MOBILITY · VELTO MOBILITY» en la pestaña.
   */
  it('no duplica la marca cuando la parte ya es la marca', () => {
    expect(tituloDeDocumento('VELTO MOBILITY', MARCA)).toBe(MARCA);
    expect(tituloDeDocumento('velto mobility', MARCA)).toBe(MARCA);
  });

  it('recorta los espacios sobrantes de la parte', () => {
    expect(tituloDeDocumento('  Pago seguro con tarjeta  ', MARCA)).toBe(
      'Pago seguro con tarjeta · VELTO MOBILITY'
    );
  });

  /**
   * Una clave que falte sale en crudo, y tiene que salir: es lo que hace
   * visible un `i18n:audit` que alguien se saltó. Aquí solo se afirma que esta
   * función no la esconde.
   */
  it('no esconde una clave sin traducir', () => {
    expect(tituloDeDocumento('payments.checkout.pageTitle', MARCA)).toBe(
      'payments.checkout.pageTitle · VELTO MOBILITY'
    );
  });
});
