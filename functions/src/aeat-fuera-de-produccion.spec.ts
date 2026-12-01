import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * Las cinco functions de la AEAT **no pueden acabar en producción por error**.
 *
 * Decisión de Dorel del 1 de diciembre de 2026: *«verifactu queda aparcado
 * hasta el año que viene… protege para que no se suban las funciones por
 * error»*. El guardián está en `index.ts` y se apoya en `GCLOUD_PROJECT`, que
 * es lo único con identidad que `firebase-tools` inyecta al **descubrir** las
 * functions —los `.env.<projectId>` se cargan después—.
 *
 * ⚠️ **El tercer caso es el que fija la DIRECCIÓN del fallo**, y es la mitad
 * que hace cumplible el encargo: sin `GCLOUD_PROJECT`, las cinco tienen que
 * seguir ahí. La condición contraria —exportarlas solo cuando una variable
 * está puesta— las haría desaparecer del manifiesto de desarrollo en silencio,
 * y el siguiente `--only functions` las **borraría** del proyecto que sí las
 * usa. El guardián puede dejar de proteger; lo que no puede es destruir.
 */

const DE_LA_AEAT = [
  'sendVerifactuRecords',
  'sweepVerifactuRecords',
  'getVerifactuStatus',
  'checkVerifactuConnection',
  'retryVerifactuRecord'
] as const;

/**
 * ⚠️ **Plazo propio, como los imports perezosos de `arranque.spec.ts`.**
 *
 * Cada caso importa `index.ts` entero, o sea que evalúa las 40 definiciones de
 * function. Suelto cabe de sobra —medido: 3,5 s los cuatro—; dentro de la suite
 * completa y con la máquina cargada se pasa de los 5 s por defecto, y entonces
 * falla un test que no tiene nada roto. Pasó al escribirlo: verde en solitario,
 * rojo en la tanda, que es la peor clase de rojo.
 */
const PLAZO = 60_000;

const PRODUCCION = 'rentalcar-veltomobility';
const DESARROLLO = 'velto-store';

/**
 * Enumera los endpoints como lo hace el CLI.
 *
 * ⚠️ **La regla se repite aquí a mano a propósito.** El cargador de
 * `firebase-functions` vive detrás del campo `exports` del paquete y pedirlo
 * por su subpath falla con `ERR_PACKAGE_PATH_NOT_EXPORTED`. Son tres líneas y
 * se declara como la duplicación que es.
 */
async function endpointsCon(proyecto?: string): Promise<Set<string>> {
  vi.resetModules();
  if (proyecto === undefined) vi.stubEnv('GCLOUD_PROJECT', '');
  else vi.stubEnv('GCLOUD_PROJECT', proyecto);

  const mod = await import('./index');
  const nombres = new Set<string>();
  for (const [k, v] of Object.entries(mod as Record<string, unknown>)) {
    if (typeof v === 'function' && (v as { __endpoint?: unknown }).__endpoint) nombres.add(k);
  }
  return nombres;
}

describe('las cinco de la AEAT fuera de producción', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('en PRODUCCIÓN no se exporta ninguna de las cinco', async () => {
    const hay = await endpointsCon(PRODUCCION);
    for (const n of DE_LA_AEAT) expect(hay.has(n), n).toBe(false);
  }, PLAZO);

  /**
   * ⚠️ El control de que la condición no se lleva nada de más. Una que apartara
   * más functions de la cuenta no daría ningún error: el despliegue iría bien y
   * lo que fallaría es lo que dejó de existir.
   */
  it('en PRODUCCIÓN sigue estando TODO lo demás', async () => {
    const enProduccion = await endpointsCon(PRODUCCION);
    const enDesarrollo = await endpointsCon(DESARROLLO);
    expect(enDesarrollo.size - enProduccion.size).toBe(DE_LA_AEAT.length);
    for (const n of enDesarrollo) {
      if ((DE_LA_AEAT as readonly string[]).includes(n)) continue;
      expect(enProduccion.has(n), n).toBe(true);
    }
  }, PLAZO);

  it('en DESARROLLO están las cinco', async () => {
    const hay = await endpointsCon(DESARROLLO);
    for (const n of DE_LA_AEAT) expect(hay.has(n), n).toBe(true);
  }, PLAZO);

  it('⚠️ SIN `GCLOUD_PROJECT` están las cinco: el fallo es dejar de proteger, no borrar', async () => {
    const hay = await endpointsCon(undefined);
    for (const n of DE_LA_AEAT) expect(hay.has(n), n).toBe(true);
  }, PLAZO);
});
