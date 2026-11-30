/**
 * generateQuotePdf
 *
 * Callable (auth required).
 *
 * Renders a rental quote from what the operator is looking at in the booking
 * wizard, uploads it to `quotes/{uuid}/quote.pdf` and returns a shareable URL.
 *
 * ⚠️ This function writes NOTHING to Firestore. There is no `quote` document,
 * no `quote` reservation status, and no effect on vehicle availability — a
 * quote does not hold a car. The only trace left behind is the PDF itself,
 * which has to live somewhere for the link to work.
 *
 * Unlike the reservation service, this does NOT recompute the price. The
 * figures arrive in the payload because no reservation exists yet to derive
 * them from, and duplicating the whole pricing engine here would give us two
 * copies to keep in step. That is acceptable precisely because the document is
 * non-binding and the caller is an authenticated operator who can already
 * agree any price by hand.
 */

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import { randomUUID } from 'crypto';
/**
 * ⚠️ **El generador de PDF se carga al USARSE, no al arrancar.**
 *
 * Este fichero es uno de los treinta y cuatro que `index.ts` reexporta, y el
 * contenedor los evalúa TODOS al arrancar. Con el import arriba, una petición
 * para listar cuatro coches en la web pública cargaba `pdf-lib` y `fontkit`
 * enteros: medido, 156 ms y 162 ms, dentro de 921 módulos y 105 MB de memoria
 * que se pagan en cada arranque en frío de CUALQUIERA de las 34.
 *
 * El `await import()` compila a `Promise.resolve().then(() => require(...))`
 * con este tsconfig —comprobado sobre la salida real—, o sea perezoso de verdad
 * y con la misma semántica de `require` que antes. Y el especificador se sigue
 * comprobando de tipos: una ruta mal escrita es un error de compilación, no un
 * fallo en producción.
 *
 * ⚠️ Lo vigila `arranque.spec.ts`. Si alguien vuelve a subir este import
 * arriba, la mejora se pierde entera y **nada más avisa**: compila, pasa los
 * tests y despliega bien.
 */
import { nombreDePdf, palabraDocumento } from './nombre-descarga';
import { uploadPdf } from './storage';
import { documentLinkUrl, shortIdFor } from './documentLink';
import { companyConfig } from '../company-config';
import { quoteValidityDays } from '../settings';
import type { ContractLocale } from '../contracts/contract-types';

/*
 * Cuántos días se ofrece el presupuesto es un compromiso comercial, no técnico:
 * nada respeta ese precio automáticamente, porque el presupuesto no se
 * persiste. Sale de **Ajustes**, con el `.env` como respaldo, y la resolución
 * vive en `settings.ts` —`quoteValidityDays()`— porque la comparte el barrido
 * que borra estos PDF.
 */

const LOCALES: ContractLocale[] = ['es', 'en', 'ro'];

interface QuoteRequest {
  client?: {
    fullName: string;
    documentNumber?: string;
    phone?: string;
    email?: string;
  };
  vehicle: {
    brand: string;
    model: string;
    version?: string;
    plateNumber: string;
    year?: number;
    fuelType?: string;
    transmission?: string;
  };
  rental: {
    pickupDateTime: string;
    returnDateTime: string;
    totalDays?: number;
    pickupLocation?: string;
    returnLocation?: string;
  };
  pricing: {
    finalPrice: number;
    depositAmount?: number;
    tariffPrice?: number;
    loyaltyDiscountPercent?: number;
    loyaltyDiscount?: number;
    manualAdjustment?: number;
    netPrice?: number;
    vatRate?: number;
    /** Entrega y recogida a domicilio, en neto. Ver `DocumentPricing`. */
    deliveryPickupFee?: number;
    deliveryReturnFee?: number;
  };
  locale?: ContractLocale;
}

interface QuoteResponse {
  /** Short branded link, for pasting into WhatsApp. */
  pdfUrl: string;
  /** Direct Storage URL. Kept for the operator's own "open" button. */
  storageUrl: string;
  pdfPath: string;
  validUntil: string;
}

/**
 * URL-safe id, short enough to read over the phone and long enough to be the
 * secret that guards the document (~95 bits).
 */
function shortRandomId(): string {
  return randomUUID().replace(/-/g, '').slice(0, 16);
}

function toDate(value: any): Date | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return isNaN(d.getTime()) ? undefined : d;
}

function finiteOrUndefined(value: any): number | undefined {
  return typeof value === 'number' && isFinite(value) ? value : undefined;
}

export const generateQuotePdf = onCall(
  async (request): Promise<QuoteResponse> => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Debes iniciar sesión');
    }

    const data = request.data as QuoteRequest;
    if (!data?.vehicle?.plateNumber) {
      throw new HttpsError('invalid-argument', 'Falta el vehículo');
    }
    const pickupDateTime = toDate(data.rental?.pickupDateTime);
    const returnDateTime = toDate(data.rental?.returnDateTime);
    if (!pickupDateTime || !returnDateTime) {
      throw new HttpsError('invalid-argument', 'Fechas no válidas');
    }
    const finalPrice = finiteOrUndefined(data.pricing?.finalPrice);
    if (finalPrice === undefined || finalPrice < 0) {
      throw new HttpsError('invalid-argument', 'Precio no válido');
    }

    const locale: ContractLocale =
      data.locale && LOCALES.includes(data.locale)
        ? data.locale
        : ((process.env.VELTO_DEFAULT_CONTRACT_LOCALE as ContractLocale) || 'es');

    const generatedAt = new Date();
    /*
     * El `.env` gana si está puesto; si no, manda lo que diga Ajustes. La
     * resolución vive en `settings.ts` desde el 30 de noviembre de 2026, porque
     * la pregunta la hace también el barrido que borra estos PDF y las dos
     * respuestas tienen que ser la misma.
     */
    const validityDays = await quoteValidityDays();
    const validUntil = new Date(generatedAt.getTime() + validityDays * 24 * 60 * 60 * 1000);

    logger.info(
      `generateQuotePdf: plate=${data.vehicle.plateNumber} locale=${locale}`
    );

    const { buildQuotePdf } = await import('./documents-pdf');
    const pdfBytes = await buildQuotePdf({
      company: companyConfig(),
      client: data.client?.fullName ? data.client : undefined,
      vehicle: data.vehicle,
      rental: {
        pickupDateTime,
        returnDateTime,
        totalDays: finiteOrUndefined(data.rental?.totalDays),
        pickupLocation: data.rental?.pickupLocation,
        returnLocation: data.rental?.returnLocation
      },
      pricing: {
        finalPrice,
        depositAmount: finiteOrUndefined(data.pricing?.depositAmount),
        tariffPrice: finiteOrUndefined(data.pricing?.tariffPrice),
        loyaltyDiscountPercent: finiteOrUndefined(data.pricing?.loyaltyDiscountPercent),
        loyaltyDiscount: finiteOrUndefined(data.pricing?.loyaltyDiscount),
        manualAdjustment: finiteOrUndefined(data.pricing?.manualAdjustment),
        netPrice: finiteOrUndefined(data.pricing?.netPrice),
        vatRate: finiteOrUndefined(data.pricing?.vatRate),
        // El presupuesto tiene que decir lo mismo que el contrato: sin esto el
        // cliente acepta un precio y firma otro.
        deliveryPickupFee: finiteOrUndefined(data.pricing?.deliveryPickupFee),
        deliveryReturnFee: finiteOrUndefined(data.pricing?.deliveryReturnFee)
      },
      locale,
      generatedAt,
      validUntil
    });

    // A fresh folder per quote: two quotes for the same car on the same day are
    // different offers, and overwriting one with the other would change a
    // document already sent to somebody.
    const quoteId = shortRandomId();
    const uploaded = await uploadPdf(
      `quotes/${quoteId}/quote.pdf`,
      pdfBytes,
      nombreDePdf(
        palabraDocumento('quote', locale),
        data.vehicle.plateNumber,
        data.client?.fullName
      ),
      /*
       * ⚠️ **La misma fecha que el PDF imprime como «Válido hasta», guardada en
       * el objeto.** Es lo que impide que el barrido de presupuestos se lleve un
       * papel que todavía se declara vigente: sin ella, el plazo se decidiría
       * con el ajuste de hoy y bajar la validez en Ajustes borraría lo que ya
       * está prometido. Ver `uploadPdf` y `presupuestoCaducado()`.
       */
      validUntil
    );

    return {
      ...uploaded,
      // What the operator sends: short, on the company's own domain.
      pdfUrl: documentLinkUrl(shortIdFor('quote', quoteId)),
      storageUrl: uploaded.pdfUrl,
      validUntil: validUntil.toISOString()
    };
  }
);
