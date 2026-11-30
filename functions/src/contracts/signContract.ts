/**
 * signContract
 *
 * Public, no auth. Accepts:
 *   - token: the one-time token
 *   - signatureDataUrl: data:image/png;base64,...
 *
 * The function:
 *   1. Validates the token (active, not expired, contract not signed).
 *   2. Decodes the data URL into a PNG buffer.
 *   3. Uploads the signature image to
 *      `contracts/{reservationId}/signature.png`.
 *   4. Re-builds the contract PDF with the embedded signature and
 *      uploads it to `contracts/{reservationId}/contract-signed.pdf`.
 *   5. Marks the contract as signed, marks the token as used, and
 *      updates the reservation.
 *
 * The function is idempotent for invalid/used tokens. Concurrent calls
 * are safe because the token transition is performed with a transaction.
 */

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import * as logger from 'firebase-functions/logger';
import * as admin from 'firebase-admin';
/**
 * ⚠️ **Los dos pesados se cargan al usarse: `./pdf` y `./sign-pdf`.**
 *
 * `index.ts` reexporta las 34 functions y el contenedor las evalúa TODAS al
 * arrancar, así que con estos imports arriba una petición de la web pública
 * cargaba `pdf-lib` (156 ms), `fontkit` (162 ms) y el trío de `@signpdf`
 * (179 ms) para listar cuatro coches.
 *
 * ⚠️ **`SIGNING_SECRETS` e `isSigningConfigured` SÍ se quedan arriba, y no es
 * un descuido.** `SIGNING_SECRETS` es la declaración de los secretos que este
 * callable monta —tiene que estar disponible cuando se declara la function, no
 * cuando se ejecuta— y `isSigningConfigured()` se consulta antes de construir
 * nada. Lo único que baja es el sellado de verdad.
 *
 * Lo vigila `arranque.spec.ts`.
 */
import { firestore, storageBucket } from '../admin-guard';
import { companyConfig } from '../company-config';
import { publicBaseUrl } from '../public-url';
import { fechaHoraEnZona } from '../zona';
import { disposicionEnLinea, nombreDePdf } from '../documents/nombre-descarga';
import { SIGNING_SECRETS, isSigningConfigured } from './sign-pdf';
import { driversForPdf, reservationForPdf, vehicleForPdf } from './contract-snapshot';
import {
  formatVerificationCode,
  generateVerificationCode,
  sha256Hex,
  verificationUrl,
  verificationUrlLabel
} from './verification';

interface SignRequest {
  token: string;
  signatureDataUrl: string;
}

interface SignResponse {
  ok: true;
  contractId: string;
  signedAt: string;
}

function toDate(value: any): Date | undefined {
  if (!value) return undefined;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  if (value.seconds) return new Date(value.seconds * 1000);
  return undefined;
}

function decodeDataUrl(dataUrl: string): { buffer: Buffer; mime: string } | null {
  if (!dataUrl) return null;
  const m = /^data:(image\/(?:png|jpe?g));base64,(.+)$/i.exec(dataUrl);
  if (!m) return null;
  return {
    mime: m[1].toLowerCase(),
    buffer: Buffer.from(m[2], 'base64')
  };
}

function downloadToken(): string {
  return require('crypto').randomUUID();
}

/**
 * El bot que avisa de que alguien ha firmado.
 *
 * ⚠️ **Declarado aquí o el aviso no sale, y en silencio.** Un secret que existe
 * en Secret Manager pero no aparece en el `secrets: [...]` de su function **no
 * se monta en el runtime**: `.value()` devuelve vacío, `avisarPorTelegram()` lo
 * toma por «no configurado» —que es lo correcto cuando de verdad no lo está— y
 * registra una línea en `info`. Despliegue en verde y ningún aviso nunca.
 */
const TELEGRAM_BOT_TOKEN = defineSecret('TELEGRAM_BOT_TOKEN');

export const signContract = onCall(
  {
    // ⚠️ Declarar el secret no es opcional: uno que existe en Secret Manager
    // pero no aparece aquí **no se monta en el runtime**, así que `.value()`
    // sale vacío y el contrato se guardaría sin sellar sin decir por qué. Es
    // exactamente lo que le pasó a `RESEND_API_KEY` durante meses (M-22).
    secrets: [...SIGNING_SECRETS, TELEGRAM_BOT_TOKEN]
  },
  async (request): Promise<SignResponse> => {
    const data = request.data as SignRequest;
    if (!data?.token || !data?.signatureDataUrl) {
      throw new HttpsError('invalid-argument', 'Token y firma son requeridos');
    }
    const decoded = decodeDataUrl(data.signatureDataUrl);
    if (!decoded) {
      throw new HttpsError('invalid-argument', 'Firma no válida');
    }

    const db = firestore();
    const storage = storageBucket();

    // 1. Find the token
    const tokenQ = await db.collection('contractSigningTokens')
      .where('token', '==', data.token)
      .limit(1)
      .get();
    if (tokenQ.empty) {
      throw new HttpsError('not-found', 'Token no encontrado');
    }
    const tokenDoc = tokenQ.docs[0];
    const tokenData = tokenDoc.data() as any;

    // 2. Validate token state
    const now = new Date();
    if (tokenData.status === 'used') {
      throw new HttpsError('failed-precondition', 'El contrato ya está firmado');
    }
    if (tokenData.status === 'cancelled') {
      throw new HttpsError('failed-precondition', 'El link fue cancelado');
    }
    const expiresAt = toDate(tokenData.expiresAt);
    if (!expiresAt || expiresAt < now) {
      // Mark expired and reject
      await tokenDoc.ref.update({
        status: 'expired',
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
      throw new HttpsError('failed-precondition', 'El link ha caducado');
    }

    // 3. Load contract
    const contractRef = db.collection('contracts').doc(tokenData.contractId);
    const contractSnap = await contractRef.get();
    if (!contractSnap.exists) {
      throw new HttpsError('not-found', 'Contrato no encontrado');
    }
    const contract = contractSnap.data() as any;
    if (contract.status === 'signed') {
      throw new HttpsError('failed-precondition', 'El contrato ya está firmado');
    }

    const reservationId: string = contract.reservationId;
    const userAgent = (request as any).rawRequest?.headers?.['user-agent'];

    // 4. Upload signature image
    const sigPath = `contracts/${reservationId}/signature.png`;
    const sigFile = storage.bucket().file(sigPath);
    const sigToken = downloadToken();
    await sigFile.save(decoded.buffer, {
      contentType: decoded.mime,
      metadata: {
        metadata: {
          firebaseStorageDownloadTokens: sigToken
        }
      },
      resumable: false
    });
    const sigUrl = `https://firebasestorage.googleapis.com/v0/b/${storage.bucket().name}/o/${encodeURIComponent(sigPath)}?alt=media&token=${sigToken}`;

    // 5. Build the signed PDF
    //
    // Use the persisted clauses bundle (frozen at generation time), falling
    // back to the current static bundle if the contract predates the schema.
    let clauses = contract.clauses;
    if (!clauses) {
      const { CONTRACT_CLAUSES } = await import('./clauses');
      clauses = CONTRACT_CLAUSES;
    }
    // The snapshot taken when the contract was generated wins: the signed PDF
    // has to reproduce the document the customer agreed to, not today's
    // company details.
    const companySnapshot = contract.companySnapshot || companyConfig();

    /**
     * Código Seguro de Verificación (N-9).
     *
     * Se decide **antes** de construir el PDF porque el QR va dentro del
     * documento que después se sella: un PDF firmado no admite cambios, así que
     * no hay una segunda oportunidad de dibujarlo. Si el contrato ya tuviera
     * código se respeta — el que el cliente tenga impreso tiene que seguir
     * valiendo.
     */
    const verificationCode: string = contract.verificationCode || generateVerificationCode();

    /**
     * Se construye a demanda porque puede haber que rehacerlo.
     *
     * `anunciarFirma` gobierna la línea «Firmado digitalmente con certificado
     * digital». Si el sellado acaba fallando, se vuelve a construir con `false`
     * y se guarda ese: el documento no puede afirmar una firma que no lleva.
     */
    /*
     * ⚠️ Se resuelve ANTES de la flecha y esta lo captura. El uso no es un
     * `await` directo —es una función que se llama dos veces, una por si el
     * sellado falla— así que no hay dónde meter el `await import()` dentro.
     */
    const { buildContractPdf } = await import('./pdf');

    const construirPdf = (anunciarFirma: boolean) => buildContractPdf(
      {
        contractNumber: contract.contractNumber,
        company: companySnapshot,
        client: {
          fullName: contract.clientSnapshot?.fullName || '',
          documentType: contract.clientSnapshot?.documentType,
          documentNumber: contract.clientSnapshot?.documentNumber,
          phone: contract.clientSnapshot?.phone,
          email: contract.clientSnapshot?.email,
          address: contract.clientSnapshot?.address,
          drivingLicenseNumber: contract.clientSnapshot?.drivingLicenseNumber
        },
        /**
         * ⚠️ **Por el mapeo compartido, nunca a mano.** Aquí se copiaban cinco
         * campos del vehículo y el PDF **firmado** —el que tiene valor— salía
         * sin la aseguradora, la póliza, el teléfono de asistencia, el
         * combustible, la transmisión, el aviso de GPS, el desplazamiento a
         * domicilio, el kilometraje pactado y los conductores autorizados,
         * mientras el generado los llevaba todos. Ver `contract-snapshot.ts`.
         */
        additionalDrivers: driversForPdf(contract.additionalDrivers),
        vehicle: vehicleForPdf(contract.vehicleSnapshot),
        reservation: reservationForPdf(contract.reservationSnapshot),
        inspection: contract.inspectionSnapshot
          ? {
              pickupKm: contract.inspectionSnapshot.pickupKm,
              pickupFuelLevel: contract.inspectionSnapshot.pickupFuelLevel,
              returnKm: contract.inspectionSnapshot.returnKm,
              returnFuelLevel: contract.inspectionSnapshot.returnFuelLevel
            }
          : undefined,
        clauses,
        preferredLocale: contract.locale,
        generatedAt: toDate(contract.generatedAt) || toDate(contract.createdAt),
        signaturePng: new Uint8Array(decoded.buffer),
        signedAt: now,
        signerName: contract.clientSnapshot?.fullName,
        willBeDigitallySigned: anunciarFirma,
        verification: {
          code: formatVerificationCode(verificationCode),
          url: verificationUrl(verificationCode),
          urlLabel: verificationUrlLabel()
        }
      },
      true
    );

    /**
     * Sellado con el certificado de la empresa (N-8).
     *
     * Va el último porque un PDF firmado no admite cambios: cualquier cosa que
     * se le haga después rompe la firma. Y no lanza — si falla se guarda sin
     * sellar, porque perder el sello es un problema y perder la firma que el
     * cliente acaba de hacer es uno mucho peor.
     *
     * ⚠️ **Si se anunció la firma y el sellado falla, se rehace el PDF.**
     * La primera versión decidía la frase antes de intentar sellar, y la
     * primera prueba con el certificado real dio un documento que decía estar
     * firmado digitalmente sin estarlo: exactamente el problema que N-8 venía a
     * arreglar, pero ahora intermitente. La frase y la realidad se deciden
     * juntas o no valen.
     */
    const anuncioPrevisto = isSigningConfigured();
    const { signPdfWithCompanyCertificate } = await import('./sign-pdf');
    const sealed = await signPdfWithCompanyCertificate(
      await construirPdf(anuncioPrevisto),
      `Contrato de alquiler ${contract.contractNumber || ''}`.trim()
    );
    const pdfParaGuardar =
      anuncioPrevisto && !sealed.signed
        ? await construirPdf(false)
        : sealed.bytes;

    /**
     * ⚠️ **La huella se calcula sobre lo que se guarda, no sobre lo que se
     * construyó.** El sellado cambia los bytes —es lo que hace—, y si el
     * anuncio se retira el PDF se rehace entero. Calcularla antes daría un
     * valor que no coincide con ningún fichero existente, y la página de
     * verificación diría que el contrato del cliente está alterado.
     */
    const fingerprint = sha256Hex(pdfParaGuardar);

    const signedPath = `contracts/${reservationId}/contract-signed.pdf`;
    const signedFile = storage.bucket().file(signedPath);
    const pdfToken = downloadToken();
    await signedFile.save(Buffer.from(pdfParaGuardar), {
      contentType: 'application/pdf',
      metadata: {
        // El contrato firmado es el que más se descarga, y el que más se manda
        // por correo. Sin esto baja como carpeta. Ver `documents/nombre-descarga.ts`.
        contentDisposition: disposicionEnLinea(
          nombreDePdf(
            'Contrato',
            contract.vehicleSnapshot?.plateNumber,
            contract.clientSnapshot?.fullName,
            'firmado'
          )
        ),
        metadata: {
          firebaseStorageDownloadTokens: pdfToken
        }
      },
      resumable: false
    });
    const signedUrl = `https://firebasestorage.googleapis.com/v0/b/${storage.bucket().name}/o/${encodeURIComponent(signedPath)}?alt=media&token=${pdfToken}`;

    // 6. Apply state changes in a transaction to prevent double-sign
    const nowServer = admin.firestore.FieldValue.serverTimestamp();
    await db.runTransaction(async (tx) => {
      const freshToken = await tx.get(tokenDoc.ref);
      if (!freshToken.exists) {
        throw new HttpsError('failed-precondition', 'Token no encontrado');
      }
      const ft = freshToken.data() as any;
      if (ft.status === 'used') {
        throw new HttpsError('failed-precondition', 'El contrato ya está firmado');
      }
      tx.update(tokenDoc.ref, {
        status: 'used',
        usedAt: nowServer,
        updatedAt: nowServer,
        clientAccessInfo: {
          userAgent: userAgent || null
        }
      });
      tx.update(contractRef, {
        status: 'signed',
        signedAt: nowServer,
        signedPdfUrl: signedUrl,
        signedPdfPath: signedPath,
        signatureUrl: sigUrl,
        signaturePath: sigPath,
        // N-9. El código es lo que se busca desde la página pública, y la
        // huella lo que permite decirle a quien la abre si el fichero que
        // tiene delante es el que emitimos. `digitallySealed` guarda lo que de
        // verdad pasó al sellar, no lo que se pretendía: es la misma regla que
        // la frase impresa, y por el mismo motivo.
        verificationCode,
        signedPdfSha256: fingerprint,
        digitallySealed: sealed.signed,
        updatedAt: nowServer
      });
      tx.set(
        db.collection('reservations').doc(reservationId),
        {
          contractStatus: 'signed',
          contractInfo: {
            contractId: tokenData.contractId,
            contractNumber: contract.contractNumber,
            pdfUrl: contract.pdfUrl,
            signedPdfUrl: signedUrl,
            signedAt: nowServer
          },
          updatedAt: nowServer
        },
        { merge: true }
      );
    });

    logger.info(`Contract ${tokenData.contractId} signed by token ${tokenDoc.id}`);

    /**
     * El aviso de que el cliente acaba de firmar.
     *
     * ⚠️ **Esta function era la única que lo sabía y no avisaba a nadie**, igual
     * que el webhook de Redsys antes del 18 de octubre de 2026. Y aquí el
     * agujero es peor que allí: `signContract` es **pública** y la llama el
     * cliente desde su móvil cuando le viene bien —puede ser de noche—, el
     * correo con el contrato firmado lo manda **una persona** pulsando un botón,
     * y lo único que quedaba de la firma era la línea de log de arriba. Hasta
     * que alguien abriera la pantalla, nadie sabía que ya se podía cobrar el
     * resto y entregar el coche. Lo pidió Dorel el 30 de noviembre de 2026.
     *
     * ⚠️ **Va DESPUÉS de la transacción, y eso no es negociable.** Cuando esto
     * corre, la firma del cliente ya está guardada y el PDF sellado ya está en
     * Storage: lo que se pueda perder aquí es el aviso. Es la misma regla que el
     * sellado —antes guardar sin sello que perder la firma— y la del webhook de
     * la pasarela.
     *
     * ⚠️ **Y se ESPERA, aunque el cliente esté esperando al otro lado.** Un
     * `void` sin `await` parece lo considerado y es lo que hace que el aviso no
     * llegue: el contenedor puede congelarse en cuanto se contesta a la llamada,
     * así que el trabajo pendiente se descarta sin un error en ninguna parte.
     * El precio está acotado a propósito: se le pasa un plazo de **4 s** en vez
     * del de 8 que vale para el webhook de la pasarela. Este callable tiene un
     * límite propio de 60 s, así que una firma que ya fuera lenta —arranque en
     * frío, construcción del PDF, sellado— más ocho segundos de una petición
     * colgada podría pasarse de ese límite: el cliente vería un **error de una
     * firma que sí se guardó**, y lo siguiente que hace es volver a firmar, que
     * contesta «el contrato ya está firmado». Cuatro segundos son más de ocho
     * veces lo que tarda esta API sana, así que no se pierde ningún aviso de
     * verdad y lo que se recorta es la cola.
     *
     * ⚠️ **El `try` es por la composición, no por el envío.** `avisarPorTelegram()`
     * no lanza; leer el snapshot sí puede, y un fallo ahí no puede convertir una
     * firma buena en un error en el móvil del cliente.
     */
    try {
      const { mensajeContratoFirmado, avisarPorTelegram } = await import('../alerts/telegram');

      /*
       * Cuándo recoge, que es lo que dice si hay prisa. Sale del snapshot
       * congelado —lo mismo que imprime el PDF— y se formatea con la única
       * autoridad para una fecha que lee una persona: en la zona del negocio y
       * nunca con `getHours()`, que aquí leería UTC. Si no se puede leer, el
       * mensaje se calla la línea en vez de inventarse un día.
       */
      const recogida = toDate(contract.reservationSnapshot?.pickupDateTime);

      await avisarPorTelegram(
        mensajeContratoFirmado(
          {
            reservationId,
            cliente: String(contract.clientSnapshot?.fullName || ''),
            coche: [contract.vehicleSnapshot?.brand, contract.vehicleSnapshot?.model]
              .filter(Boolean)
              .join(' '),
            ...(contract.vehicleSnapshot?.plateNumber
              ? { matricula: String(contract.vehicleSnapshot.plateNumber) }
              : {}),
            ...(contract.contractNumber
              ? { numeroContrato: String(contract.contractNumber) }
              : {}),
            ...(recogida ? { recogida: fechaHoraEnZona(recogida) } : {}),
            /*
             * ⚠️ **`anuncioPrevisto` y no `isSigningConfigured()` otra vez.** Lo
             * que se avisa es que el sello se **intentó y falló**; sin
             * certificado configurado no ha fallado nada, es que no está puesto,
             * y un aviso de avería por una integración sin dar de alta es ruido
             * que acaba haciendo que no se lean los avisos.
             */
            selladoFallido: anuncioPrevisto && !sealed.signed
          },
          publicBaseUrl()
        ),
        TELEGRAM_BOT_TOKEN.value(),
        process.env.TELEGRAM_CHAT_ID,
        // Hay un cliente mirando la pantalla de firma: ver la nota de arriba.
        4000
      );
    } catch (error) {
      logger.warn('No se pudo avisar de la firma', { contractId: tokenData.contractId, error });
    }

    return {
      ok: true,
      contractId: tokenData.contractId,
      signedAt: now.toISOString()
    };
  }
);
