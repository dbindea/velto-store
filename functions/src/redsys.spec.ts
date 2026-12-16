import { describe, expect, it } from 'vitest';
import { newOrder, signRedsysParameters, signaturesMatch } from './redsys';

/**
 * Frozen test vector.
 *
 * `params` and `expectedSignature` were produced by the independent
 * `redsys-easy` library against the published Redsys sandbox merchant key,
 * then pinned here. They are the reference for HMAC_SHA256_V1.
 *
 * The signature is NOT a plain HMAC of the merchant key. The key is first
 * diversified by 3DES-encrypting the order, and the HMAC then covers only
 * `Ds_MerchantParameters`. An implementation that skips either step produces
 * a signature the gateway rejects, which is exactly the bug this pins down.
 */
const SANDBOX_KEY = 'sq7HjrUOBfKmC576ILgskD5srU870gJ7';
const ORDER = '1234ABCD5678';
const PARAMS =
  'eyJEU19NRVJDSEFOVF9NRVJDSEFOVENPREUiOiI5OTkwMDg4ODEiLCJEU19NRVJDSEFOVF9URVJNSU5BTCI6IjEiLCJE' +
  'U19NRVJDSEFOVF9PUkRFUiI6IjEyMzRBQkNENTY3OCIsIkRTX01FUkNIQU5UX0FNT1VOVCI6IjEwMCIsIkRTX01FUkNI' +
  'QU5UX0NVUlJFTkNZIjoiOTc4IiwiRFNfTUVSQ0hBTlRfVFJBTlNBQ1RJT05UWVBFIjoiMCJ9';
const EXPECTED_SIGNATURE = 'sJqKw/6QowKa3XjAoH7KhoTnhSFSl7JcU+TzSAia1kI=';

describe('signRedsysParameters', () => {
  it('matches the reference HMAC_SHA256_V1 signature', () => {
    expect(signRedsysParameters(PARAMS, ORDER, SANDBOX_KEY)).toBe(EXPECTED_SIGNATURE);
  });

  it('derives a different key per order', () => {
    const other = signRedsysParameters(PARAMS, '9999ZZZZ0000', SANDBOX_KEY);
    expect(other).not.toBe(EXPECTED_SIGNATURE);
  });

  it('changes when the parameters change', () => {
    const tampered = Buffer.from('{"DS_MERCHANT_AMOUNT":"999999"}').toString('base64');
    expect(signRedsysParameters(tampered, ORDER, SANDBOX_KEY)).not.toBe(EXPECTED_SIGNATURE);
  });

  it('rejects a key that does not decode to 16 or 24 bytes', () => {
    expect(() => signRedsysParameters(PARAMS, ORDER, 'dG9vc2hvcnQ=')).toThrow();
  });
});

describe('signaturesMatch', () => {
  it('accepts the URL-safe encoding Redsys uses in notifications', () => {
    const urlSafe = EXPECTED_SIGNATURE.replace(/\+/g, '-').replace(/\//g, '_');
    expect(signaturesMatch(EXPECTED_SIGNATURE, urlSafe)).toBe(true);
  });

  it('ignores base64 padding differences', () => {
    expect(signaturesMatch(EXPECTED_SIGNATURE, EXPECTED_SIGNATURE.replace(/=+$/, ''))).toBe(true);
  });

  it('rejects a signature that differs by one character', () => {
    const tampered = 'x' + EXPECTED_SIGNATURE.slice(1);
    expect(signaturesMatch(EXPECTED_SIGNATURE, tampered)).toBe(false);
  });

  it('rejects signatures of different lengths without throwing', () => {
    expect(signaturesMatch(EXPECTED_SIGNATURE, 'short')).toBe(false);
  });
});

/**
 * ⚠️ **Aquí vivía `describe('resolveOrder')`, y lo que protegía ya no se
 * decide aquí.**
 *
 * Aquella función reutilizaba el pedido mientras no hubiera llegado un aviso
 * del banco, para que el aviso encontrara su pago (F-32, 4 de septiembre de
 * 2026). Lo que sostiene eso hoy es `redsys.issuedOrders` y la búsqueda
 * `array-contains` del webhook, que cubre además el caso que aquello no cubría.
 *
 * Y lo que hacía de MÁS era el fallo: hay desenlaces que consumen el pedido en
 * la pasarela sin notificar nunca —un fallo de 3-D Secure, un abandono—, así
 * que el centinela se quedaba vacío, se volvía a firmar el mismo pedido y
 * Redsys lo rechazaba con `SIS0051`. Cada reintento, siempre. Hoy cada
 * formulario entregado lleva un pedido recién acuñado.
 */
describe('newOrder', () => {
  it('cumple el formato de la pasarela: 12 caracteres, los 4 primeros numéricos', () => {
    for (let i = 0; i < 50; i++) {
      const order = newOrder();
      expect(order).toHaveLength(12);
      expect(order).toMatch(/^\d{4}[0-9A-Z]{8}$/);
    }
  });

  /**
   * ⚠️ **Esta comprobación SUBE DE CATEGORÍA con la rotación.** Mientras un
   * pago tenía un pedido para toda su vida, una colisión era una curiosidad
   * estadística; con uno por pulsación, una colisión es un `SIS0051` en la cara
   * del cliente. De ahí que la muestra pase de 200 a 2.000.
   */
  it('no repite', () => {
    const orders = new Set(Array.from({ length: 2000 }, () => newOrder()));
    expect(orders.size).toBe(2000);
  });
});
