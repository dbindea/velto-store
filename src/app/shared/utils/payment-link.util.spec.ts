import { describe, expect, it } from 'vitest';
import { paymentLink } from './payment-link.util';

/**
 * Lo que se prueba aquí es una cadena que acaba en el WhatsApp de un cliente
 * con dinero detrás. Un enlace mal compuesto no falla: abre una pantalla que
 * no es, o el login del backoffice.
 */
describe('paymentLink', () => {
  it('compone la ruta pública del cobro', () => {
    expect(paymentLink('abc123', 'https://rentalcar.veltomobility.com')).toBe(
      'https://rentalcar.veltomobility.com/pay/abc123'
    );
  });

  it('no duplica la barra cuando el origen trae una al final', () => {
    expect(paymentLink('abc123', 'https://store.veltorent.com/')).toBe(
      'https://store.veltorent.com/pay/abc123'
    );
  });

  /**
   * Devolver `https://…/pay/` con el id vacío sería peor que no devolver nada:
   * es un enlace que parece bueno, se copia igual y lleva al cliente a una
   * pantalla que no encuentra ningún cobro.
   */
  it('devuelve cadena vacía sin id, para que quien llame pueda no ofrecerlo', () => {
    expect(paymentLink('', 'https://x.com')).toBe('');
    expect(paymentLink(null, 'https://x.com')).toBe('');
    expect(paymentLink(undefined, 'https://x.com')).toBe('');
    expect(paymentLink('   ', 'https://x.com')).toBe('');
  });
});
