import { toDate, VentanaOcupada } from './core';

/**
 * Los días que un coche tiene **apartados** a mano, vistos desde la web.
 *
 * ⚠️ **GEMELO de `src/app/shared/utils/vehicle-block.util.ts`**, duplicado por
 * lo mismo que la aritmética del IVA y la curva de precios: la app y las
 * functions compilan con tsconfigs separados y no pueden compartir módulo
 * (`rootDir`). Si cambia la regla allí, cambia aquí — y los dos tests afirman
 * los mismos casos a propósito.
 *
 * ⚠️ **Aquí solo salen DÍAS, nunca el motivo.** Por qué un coche está apartado
 * es asunto de la agencia: es la misma regla de lista blanca de
 * `public/mapper.ts`, donde cada campo que sale a internet se nombra uno a uno.
 */

/**
 * La ventana que ocupa un bloqueo, o `null` si no se puede interpretar.
 *
 * ⚠️ **El `to` guardado es INCLUSIVO y `VentanaOcupada.fin` es EXCLUSIVO**, así
 * que aquí se suma un día. Es la única conversión entre las dos convenciones
 * que conviven en el repositorio, y por eso vive en un solo sitio: la de
 * `widenToFullDays()` ya costó un día de alquiler dos veces.
 *
 * ⚠️ **Un bloqueo ilegible se SALTA, al revés que una reserva ilegible.** Allí
 * la regla de la web es «ante la duda, ocupar» —`OCUPA_SIEMPRE`— porque dejar
 * de bloquear ofrecería un coche alquilado. Aquí es al contrario: un bloqueo
 * que nadie puede leer no describe ningún día concreto, y apartar «por si
 * acaso» dejaría el coche sin alquilar sin que nada lo explique. Es el mismo
 * criterio que `ventanaDeMantenimiento()` aplica a un mantenimiento sin fecha.
 */
export function ventanaDeBloqueo(raw: Record<string, unknown>): VentanaOcupada | null {
  const desde = toDate(raw['from']);
  const hasta = toDate(raw['to']);
  if (!desde || !hasta) return null;

  const inicio = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  const ultimo = new Date(hasta.getFullYear(), hasta.getMonth(), hasta.getDate());
  if (ultimo < inicio) return null;

  // `fin` es exclusivo: el día siguiente al último apartado.
  const fin = new Date(ultimo.getFullYear(), ultimo.getMonth(), ultimo.getDate() + 1);
  return { inicio, fin };
}
