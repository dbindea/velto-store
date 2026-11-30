/**
 * Los ajustes de la operación, leídos desde el backend.
 *
 * Mismo documento que edita la pantalla de Ajustes: `settings/operation`. Las
 * functions entran con el admin SDK, así que no pasan por `firestore.rules`.
 *
 * ⚠️ **Los valores por defecto están duplicados a propósito**, igual que el tipo
 * de IVA en `contracts/pdf.ts`: la aplicación y las functions compilan con
 * tsconfigs separados y no pueden compartir módulo. Si cambian, cambian en los
 * dos sitios. La copia de la app está en
 * `src/app/shared/models/settings.model.ts`.
 *
 * ⚠️ **Un fallo leyendo ajustes no puede tumbar un PDF.** Si Firestore no
 * responde se sigue con los valores por defecto y se registra: un presupuesto
 * con siete días de validez en vez de quince es un problema pequeño; no poder
 * emitirlo, uno grande.
 */

import * as logger from 'firebase-functions/logger';
import { firestore } from './admin-guard';

export interface OperationSettings {
  quoteValidityDays: number;
  signingLinkExpiryDays: number;
  /**
   * El IVA general, en **FRACCIÓN** (`0.21`), como `pricingSnapshot.vatRate`.
   *
   * ⚠️ **Faltaba, y el día que se usara habría mentido.** Este fichero leía dos
   * de los cinco ajustes porque los PDF solo necesitaban esos dos; en cuanto
   * algo del backend calcula un precio —la web pública— el tipo tiene que salir
   * de aquí, o se publicaría un 21 % fijo mientras Ajustes dice otra cosa. Es
   * exactamente el fallo que ya tuvo `resolveRentalPrice()` llamada sin su
   * cuarto argumento: se calculaba con un número y se guardaba con otro, y con
   * el general los dos coincidían de casualidad.
   *
   * ⚠️ **Y el 0 es un valor legítimo**, no un hueco: una reserva se puede pactar
   * sin IVA. Por eso el clamp admite desde 0.
   */
  vatRate: number;
  /**
   * Cuántas horas se mantiene el precio de una solicitud de la web.
   *
   * ⚠️ **Lo que se garantiza es el PRECIO, no el coche.** Apartar un vehículo
   * sin pago ni identidad es una forma gratuita de dejar la flota sin alquilar:
   * con cinco coches, una persona la bloquea entera en dos minutos. Mantener
   * una cifra no quita inventario y sigue siendo una promesa real.
   */
  bookingRequestPriceHours: number;
  /**
   * Cuántas horas se conserva una solicitud **ya atendida** antes de borrarla.
   *
   * ⚠️ **Solo se borra lo atendido.** Una solicitud en `nueva` no se borra
   * nunca: es trabajo pendiente, y perderla es perder un alquiler. Borrando por
   * antigüedad a secas, una que entre un viernes a las 23:40 desaparecería el
   * sábado a la misma hora sin dejar rastro — y no habría forma de distinguir
   * «no escribió nadie» de «se me pasaron tres».
   */
  bookingRequestKeepHours: number;
}

const DEFAULTS: OperationSettings = {
  quoteValidityDays: 7,
  signingLinkExpiryDays: 7,
  vatRate: 0.21,
  bookingRequestPriceHours: 24,
  bookingRequestKeepHours: 24
};

/** Una fracción de IVA creíble. El 0 entra; un 21 (porcentaje) no. */
function clampVatRate(value: unknown, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!isFinite(n) || n < 0 || n > 1) return fallback;
  return n;
}

function clampDays(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!isFinite(n)) return fallback;
  return Math.round(Math.min(max, Math.max(min, n)));
}

/**
 * ⚠️ **Sin caché entre invocaciones, y es deliberado.** Una instancia de Cloud
 * Functions vive minutos u horas; guardar los ajustes en una variable de módulo
 * haría que un cambio en la pantalla tardara un tiempo impredecible en surtir
 * efecto, distinto en cada instancia. Es una lectura de documento por PDF.
 */
export async function operationSettings(): Promise<OperationSettings> {
  try {
    const snap = await firestore().doc('settings/operation').get();
    if (!snap.exists) return { ...DEFAULTS };
    const data = snap.data() as Partial<OperationSettings>;
    return {
      quoteValidityDays: clampDays(data.quoteValidityDays, 1, 365, DEFAULTS.quoteValidityDays),
      signingLinkExpiryDays: clampDays(
        data.signingLinkExpiryDays,
        1,
        90,
        DEFAULTS.signingLinkExpiryDays
      ),
      vatRate: clampVatRate(data.vatRate, DEFAULTS.vatRate),
      // Entre una hora y un mes: menos no da tiempo a llamar, y más convierte
      // el «precio garantizado» en una tarifa que nadie revisa.
      bookingRequestPriceHours: clampDays(
        data.bookingRequestPriceHours,
        1,
        720,
        DEFAULTS.bookingRequestPriceHours
      ),
      bookingRequestKeepHours: clampDays(
        data.bookingRequestKeepHours,
        1,
        8760,
        DEFAULTS.bookingRequestKeepHours
      )
    };
  } catch (err) {
    logger.warn('No se pudieron leer los ajustes; se usan los valores por defecto', err);
    return { ...DEFAULTS };
  }
}

/**
 * Cuántos días se ofrece un presupuesto, con el respaldo del `.env` por delante.
 *
 * ⚠️ **Vive aquí porque lo preguntan DOS sitios y tienen que contestar lo
 * mismo.** Lo resolvía solo `generateQuotePdf`, que es quien imprime «Válido
 * hasta» dentro del papel; desde el 30 de noviembre de 2026 lo necesita también
 * el barrido que **borra** los PDF de presupuesto, porque no se puede borrar un
 * papel que la propia aplicación sigue declarando vigente. Con la resolución
 * copiada en los dos, subir la validez a 90 días en Ajustes dejaría presupuestos
 * borrándose antes de caducar, y el que lo descubriría es un cliente.
 *
 * El `VELTO_QUOTE_VALIDITY_DAYS` del entorno gana si está puesto —hoy no lo está
 * en ninguno de los dos—; si no, manda Ajustes, y sin documento, los 7 del
 * código.
 */
export async function quoteValidityDays(): Promise<number> {
  const delEntorno = Number(process.env.VELTO_QUOTE_VALIDITY_DAYS || 0);
  if (isFinite(delEntorno) && delEntorno > 0) return delEntorno;
  return (await operationSettings()).quoteValidityDays;
}
