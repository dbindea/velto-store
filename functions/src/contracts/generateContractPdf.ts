/**
 * generateContractPdf
 *
 * Callable (auth required).
 *
 * Reads the reservation, the linked client, vehicle, pickup inspection
 * (if any) and payment summary, builds the full Contract snapshot,
 * renders the PDF, uploads it to Storage under
 * `contracts/{reservationId}/contract-original.pdf`, and creates or
 * updates the contract document.
 *
 * The contract id is the same as the reservationId for simplicity
 * (one contract per reservation in the MVP). Re-running this function
 * overwrites the previous PDF and snapshot.
 */

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import * as admin from 'firebase-admin';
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
import { CONTRACT_CLAUSES } from './clauses';
import { archivedContractPaths, firebaseDownloadUrl } from './archive-paths';
import { firestore, storageBucket } from '../admin-guard';
import { companyConfig } from '../company-config';
import { disposicionEnLinea, nombreDePdf } from '../documents/nombre-descarga';
import type { ContractLocale } from './contract-types';
import { driversForPdf, reservationForPdf, vehicleForPdf } from './contract-snapshot';

interface GenerateRequest {
  reservationId: string;
  /** Language of the platform when the operator pressed the button. */
  locale?: ContractLocale;
  /**
   * Sustituir un contrato **ya firmado** por uno nuevo, archivando el anterior.
   *
   * ⚠️ **Sin esta bandera, un contrato firmado no se toca.** Hasta el 15 de
   * septiembre de 2026 esta function escribía con `set(merge: true)` **sin
   * mirar el estado**, así que volver a llamarla sobre una reserva ya firmada
   * dejaba el documento en `generated` con un `pdfUrl` nuevo y los campos de la
   * firma —`signedAt`, la huella, el código de verificación— colgando de un
   * fichero que ya no era ese. La pantalla lo impedía (`canGenerateContract`
   * deniega si está firmado), pero eso es la interfaz, no la seguridad:
   * bastaba llamar al callable.
   *
   * Y no es un detalle interno: la verificación pública busca por
   * `verificationCode` en este mismo documento, así que el cliente que
   * escaneara el QR de **su copia en papel** se habría encontrado los datos de
   * otro contrato y una huella que no cuadra — la página le diría que su
   * contrato está alterado.
   */
  supersede?: boolean;
  /** Obligatorio con `supersede`: por qué se rehace. Se guarda en el archivo. */
  supersedeReason?: string;
}

interface GenerateResponse {
  contractId: string;
  pdfUrl: string;
  pdfPath: string;
  /** El id del contrato archivado, si esta llamada sustituyó a uno firmado. */
  supersededId?: string;
}

// El `toDate()` que vivía aquí se fue con el mapeo: ahora las fechas las
// resuelve `reservationForPdf()`, que es quien las necesita y la que usan los
// dos caminos del PDF.

function asString(value: any, fallback = ''): string {
  if (value === undefined || value === null) return fallback;
  return String(value);
}

// A `stripUndefined()` helper used to sit here and wrap every payload before
// `.set()`. It corrupted data: it rebuilt each object with `Object.entries()`,
// and a `FieldValue.serverTimestamp()` sentinel is an object with no own
// enumerable properties, so it was flattened to `{}`. Contracts were written
// with `createdAt` and `generatedAt` as empty maps instead of timestamps, and
// the contract list then crashed the Angular date pipe with "Invalid Date".
//
// It was redundant anyway: `ignoreUndefinedProperties` in admin-guard.ts
// already makes Firestore skip undefined fields, and unlike the helper it
// leaves sentinels, Timestamps and DocumentReferences untouched.
// Do not reintroduce a generic deep-clean on Firestore payloads.

export const generateContractPdf = onCall(
  async (request): Promise<GenerateResponse> => {
    const data = request.data as GenerateRequest;
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Debes iniciar sesión');
    }
    if (!data?.reservationId) {
      throw new HttpsError('invalid-argument', 'reservationId es requerido');
    }

    const reservationId = data.reservationId;
    logger.info(`generateContractPdf: reservation=${reservationId}`);

    const db = firestore();
    const storage = storageBucket();

    // 1. Load reservation
    const resSnap = await db.collection('reservations').doc(reservationId).get();
    if (!resSnap.exists) {
      throw new HttpsError('not-found', 'Reserva no encontrada');
    }
    const reservation = resSnap.data() as any;

    // 1 bis. ⚠️ Un contrato FIRMADO no se pisa.
    //
    // Se comprueba aquí, antes de componer y subir nada: rechazar al final
    // dejaría el PDF nuevo huérfano en Storage con su token de descarga vivo.
    //
    // Ver la nota de `supersede` arriba para lo que esto evita. El motivo es
    // obligatorio por lo mismo que en una excepción de workflow: dentro de seis
    // meses, un contrato archivado sin explicación no le sirve a nadie.
    const contractRefEarly = db.collection('contracts').doc(reservationId);
    const previo = await contractRefEarly.get();
    const previoFirmado = previo.exists && (previo.data() as any)?.status === 'signed';
    if (previoFirmado && !data.supersede) {
      throw new HttpsError(
        'failed-precondition',
        'contracts.errors.alreadySigned'
      );
    }
    if (previoFirmado && !String(data.supersedeReason || '').trim()) {
      throw new HttpsError(
        'invalid-argument',
        'contracts.errors.supersedeReasonRequired'
      );
    }

    /**
     * 1 ter. ⚠️ **Los FICHEROS del contrato que se sustituye se copian AQUÍ, no
     * en el bloque de archivado de abajo** (M-65). El archivado conservaba los
     * datos y no los ficheros: las rutas de Storage son fijas por reserva, así
     * que el contrato nuevo acababa pisando los tres objetos del anterior y la
     * `signedPdfSha256` archivada dejaba de cuadrar con lo que hubiera en esa
     * ruta — la huella que existe para poder afirmar que el PDF no se ha tocado.
     *
     * ⚠️ **Y tiene que ir antes de la línea del `file.save()`, no junto al
     * resto del archivado.** El PDF sin firmar se sube doscientas líneas más
     * abajo **sobre la misma ruta**, así que un arreglo escrito en el bloque
     * «9 bis» copiaría un objeto que ya es el nuevo. De los tres, éste es el
     * único que pisa la PROPIA llamada de sustitución; los otros dos los pisa
     * la firma siguiente.
     *
     * ⚠️ **Un fallo aquí ABORTA la sustitución**, al revés que en el borrado de
     * carpetas —donde «un fichero que se resista no aborta»—. Allí el objetivo
     * era quitar y quedarse corto es un huérfano; aquí el objetivo es
     * **conservar**, y seguir adelante pisaría el contrato firmado sin haberlo
     * copiado. En este punto no se ha escrito nada: el contrato sigue entero y
     * se puede reintentar.
     *
     * ⚠️ **Excepción: un objeto que NO ESTÁ se registra y se salta.** No hay
     * nada que perder, y abortar dejaría un contrato antiguo —uno generado
     * antes de que existiera `signature.png`, por ejemplo— imposible de
     * sustituir para siempre.
     */
    let supersededId: string | undefined;
    const archivado: Partial<
      Record<'pdf' | 'signedPdf' | 'signature', { path: string; url: string }>
    > = {};
    if (previoFirmado) {
      const anterior = previo.data() as any;
      let n = 1;
      // No hay carrera que valga aquí: sustituir un contrato es una acción de
      // mostrador, no concurrente. Lo que se evita es el despiste de dos
      // sustituciones seguidas.
      while ((await db.collection('contracts').doc(`${reservationId}-v${n}`).get()).exists) {
        n += 1;
      }
      supersededId = `${reservationId}-v${n}`;
      const destinos = archivedContractPaths(reservationId, n);
      const bucket = storage.bucket();
      const copias: [keyof typeof archivado, unknown, string][] = [
        ['pdf', anterior.pdfPath, destinos.original],
        ['signedPdf', anterior.signedPdfPath, destinos.signed],
        ['signature', anterior.signaturePath, destinos.signature]
      ];
      for (const [campo, origenPath, destinoPath] of copias) {
        const ruta = typeof origenPath === 'string' ? origenPath.trim() : '';
        if (!ruta) continue;
        const origen = bucket.file(ruta);
        const [existe] = await origen.exists();
        if (!existe) {
          logger.warn('Archivado del contrato: el objeto ya no estaba', {
            ruta,
            supersededId
          });
          continue;
        }
        try {
          /*
           * `copy()` es un rewrite de servidor a servidor: los bytes del
           * destino son los mismos, que es lo que mantiene válida la huella
           * archivada. Un `download()` + `save()` haría lo mismo pasando el
           * PDF por aquí, y cualquier diferencia de un byte invalidaría la
           * `signedPdfSha256`.
           *
           * Sin opciones a propósito: así el destino hereda el `contentType` y
           * el `contentDisposition` del origen —el nombre con matrícula y
           * cliente que impide que el PDF baje como una carpeta—.
           */
          await origen.copy(bucket.file(destinoPath));
          /*
           * ⚠️ **El token hay que ESCRIBIRLO; no se puede dar por hecho que
           * viaja con la copia.** Sin `firebaseStorageDownloadTokens` en los
           * metadatos, el SDK del frontend no puede componer ninguna URL y la
           * ficha del archivado se queda sin su botón. Token nuevo y no el del
           * origen: ese objeto está a punto de reescribirse con otro, y así
           * cada fichero tiene su propio secreto.
           *
           * `setMetadata` parchea, así que el `contentDisposition` heredado se
           * conserva.
           */
          const token = require('crypto').randomUUID();
          await bucket.file(destinoPath).setMetadata({
            metadata: { firebaseStorageDownloadTokens: token }
          });
          archivado[campo] = {
            path: destinoPath,
            url: firebaseDownloadUrl(bucket.name, destinoPath, token)
          };
        } catch (err) {
          logger.error('No se pudo archivar un fichero del contrato', {
            ruta,
            destinoPath,
            err
          });
          throw new HttpsError('internal', 'contracts.errors.archiveFailed');
        }
      }
    }

    // 2. Load client snapshot (prefer reservation snapshot to avoid extra read)
    const clientSnapshot = {
      fullName: asString(reservation.clientSnapshot?.fullName, 'Cliente'),
      phone: reservation.clientSnapshot?.phone,
      email: reservation.clientSnapshot?.email,
      documentType: reservation.clientSnapshot?.documentType,
      documentNumber: reservation.clientSnapshot?.documentNumber,
      address: reservation.clientSnapshot?.address,
      drivingLicenseNumber: reservation.clientSnapshot?.drivingLicenseNumber
    };

    // Optional: enrich with current client doc values
    if (reservation.clientId) {
      try {
        const clientSnap = await db.collection('clients').doc(reservation.clientId).get();
        if (clientSnap.exists) {
          const c = clientSnap.data() as any;
          clientSnapshot.fullName = c.fullName || clientSnapshot.fullName;
          clientSnapshot.phone = c.phone || clientSnapshot.phone;
          clientSnapshot.email = c.email || clientSnapshot.email;
          clientSnapshot.documentType = c.documentType || clientSnapshot.documentType;
          clientSnapshot.documentNumber = c.documentNumber || clientSnapshot.documentNumber;
          clientSnapshot.address = c.address || clientSnapshot.address;
          clientSnapshot.drivingLicenseNumber = c.drivingLicenseNumber || clientSnapshot.drivingLicenseNumber;
        }
      } catch (err) {
        logger.warn('Failed to enrich client snapshot, using reservation snapshot', err);
      }
    }

    /**
     * ⚠️ **Sin documento no hay contrato.** El PDF imprime la línea del
     * documento **solo si existe** (`pdf.ts`, bloque del arrendatario), así que
     * hasta hoy un cliente sin DNI producía un contrato que identificaba a la
     * otra parte **solo por su nombre**, en silencio y sin que nada avisara. Un
     * arrendamiento que no identifica a quien se lleva el coche no acredita
     * nada el día que haya que reclamar.
     *
     * ⚠️ **Esto pasó de improbable a rutinario el 19 de octubre de 2026.** El
     * alta rápida solo exige el NOMBRE, y el flujo que Dorel pidió es
     * justamente ese: crear la reserva con lo que la web trae —nombre y
     * teléfono— y completar el DNI y el carné cuando el cliente los mande. Con
     * la señal ya cobrada y la reserva confirmada, el único paso que queda es
     * generar el contrato, que es exactamente donde hace falta la identidad.
     *
     * ⚠️ **Se comprueba DESPUÉS de enriquecer, y por eso se desbloquea solo.**
     * Lo de arriba lee la ficha viva del cliente: en cuanto el operador teclea
     * el documento, el contrato sale sin tocar nada más. Comprobándolo contra
     * el `clientSnapshot` congelado, completar la ficha no habría servido de
     * nada y habría que recrear la reserva.
     *
     * ⚠️ **Y esto es el backend, no la pantalla.** La ficha apaga el botón y da
     * el motivo, pero eso es la interfaz: una pestaña abierta desde antes o una
     * llamada directa al callable no pasan por ella. Es la misma lección que
     * `generateContractPdf` ya aprendió con `supersede`.
     */
    if (!String(clientSnapshot.documentNumber || '').trim()) {
      throw new HttpsError('failed-precondition', 'contracts.errors.clientDocumentMissing');
    }

    // 3. Load vehicle snapshot
    const vehicleSnapshot: {
      brand: string;
      model: string;
      version?: string;
      plateNumber: string;
      acrissCode?: string;
      year?: number;
      fuelType?: string;
      transmission?: string;
      hasGpsTracker?: boolean;
      insurerName?: string;
      insurancePolicy?: string;
      roadsideAssistancePhone?: string;
    } = {
      brand: asString(reservation.vehicleSnapshot?.brand, ''),
      model: asString(reservation.vehicleSnapshot?.model, ''),
      version: reservation.vehicleSnapshot?.version,
      plateNumber: asString(reservation.vehicleSnapshot?.plateNumber, ''),
      acrissCode: reservation.vehicleSnapshot?.acrissCode,
      year: reservation.vehicleSnapshot?.year,
      fuelType: reservation.vehicleSnapshot?.fuelType,
      transmission: reservation.vehicleSnapshot?.transmission,
      hasGpsTracker: reservation.vehicleSnapshot?.hasGpsTracker
    };

    /**
     * El seguro se lee de la **ficha del coche**, no del snapshot de la reserva.
     *
     * Todo lo de arriba viene congelado porque describe lo que se alquiló: la
     * marca y la matrícula de ese día. El seguro no es eso — es la póliza que
     * cubre el vehículo, y se renueva. Lo que el contrato tiene que imprimir es
     * la vigente el día que se firma, no la que hubiera cuando se creó la
     * reserva: si el cliente llama al teléfono de asistencia en mitad del
     * alquiler, tiene que responder la compañía que le cubre hoy.
     *
     * Una reserva creada en enero y firmada en marzo, con renovación por medio,
     * sale con la póliza de marzo. Los contratos **ya firmados** no se mueven:
     * el PDF sellado es inmutable.
     *
     * Si el coche ya no existe —lo borraron—, no se imprime nada. Es el mismo
     * comportamiento que con los campos vacíos, y mejor que inventar un dato.
     */
    if (reservation.vehicleId) {
      try {
        const vehicleDoc = await db.collection('vehicles').doc(reservation.vehicleId).get();
        const v = vehicleDoc.data();
        if (v) {
          vehicleSnapshot.insurerName = v.insurerName;
          vehicleSnapshot.insurancePolicy = v.insurancePolicy;
          vehicleSnapshot.roadsideAssistancePhone = v.roadsideAssistancePhone;
        }
      } catch (err) {
        logger.warn('Failed to load vehicle insurance details', err);
      }
    }

    // 4. Find pickup inspection (if any)
    let pickupInspection: any = null;
    try {
      const inspQ = await db.collection('inspections')
        .where('reservationId', '==', reservationId)
        .where('type', '==', 'pickup')
        .limit(1)
        .get();
      if (!inspQ.empty) {
        pickupInspection = inspQ.docs[0].data();
      }
    } catch (err) {
      logger.warn('Failed to load pickup inspection', err);
    }

    // 5. Load payment summary (deposit)
    //
    // ⚠️ **`??` y no `||`, y aquí eso decide lo que se imprime en un contrato.**
    // Una fianza de **0 es un valor legítimo** —a los clientes conocidos no se
    // les cobra, y nace `waived` con motivo obligatorio—, pero 0 es *falsy*: con
    // `||`, una fianza bajada a 0 se saltaba el dato bueno y caía a la copia
    // desnormalizada `paymentSummary.depositRequired`, que **se queda vieja**.
    // El contrato habría impreso, y el cliente firmado, una fianza que el
    // operador acababa de quitar.
    //
    // No había estallado porque hacía falta bajar una fianza a 0 en una reserva
    // ya creada, pero estaba armado: es el mismo desfase de la copia que el 26
    // de septiembre de 2026 hizo que el panel pidiera una señal inexistente.
    // Tres ficheros más allá, el justificante de reserva ya usaba `??`
    // (`documents-pdf.ts:628`): los dos discrepaban.
    //
    // Con `??`, un 0 explícito en la reserva manda, y la copia solo se usa
    // cuando el campo de verdad **no existe** — que es lo único que un respaldo
    // debe cubrir.
    const paymentSummary = reservation.paymentSummary || {};
    const depositRequired = reservation.deposit?.requiredAmount ?? paymentSummary.depositRequired ?? 0;

    // 6. Determine contract number
    const contractNumber = `C-${reservationId.slice(0, 6).toUpperCase()}-${new Date().getFullYear()}`;

    // 6b. Contract language.
    //
    // The caller's language wins: the operator issues the document in whatever
    // language the platform is set to, which is the one they are speaking to
    // the customer in. Then anything frozen on the reservation, then the
    // configured default, and finally Spanish.
    const preferredLocale: ContractLocale = (() => {
      const candidates = [
        data.locale,
        (reservation as any).contractLocale as ContractLocale | undefined,
        process.env.VELTO_DEFAULT_CONTRACT_LOCALE as ContractLocale | undefined
      ];
      for (const candidate of candidates) {
        if (candidate && CONTRACT_CLAUSES.available.includes(candidate)) return candidate;
      }
      return 'es';
    })();

    const company = companyConfig();

    /**
     * Lo que se congela de la reserva, **antes** de dibujar nada.
     *
     * ⚠️ **El PDF se construye desde ESTE objeto, no desde la reserva**, y ese
     * es todo el arreglo: al firmar, el documento se rehace desde el snapshot
     * guardado, así que lo que no entre aquí no puede salir en el contrato
     * firmado. Mientras el generado leía la reserva y el firmado el snapshot,
     * los dos documentos decían cosas distintas — y era el firmado el que salía
     * corto. Ver `contract-snapshot.ts`.
     */
    const reservationSnapshot = {
      pickupDateTime: reservation.pickupDateTime,
      returnDateTime: reservation.returnDateTime,
      totalDays: reservation.totalDays,
      pickupLocation: reservation.pickupLocation,
      returnLocation: reservation.returnLocation,
      finalPrice: reservation.pricingSnapshot?.finalPrice,
      depositAmount: depositRequired,
      // Frozen alongside the price so re-rendering the PDF at signing time
      // reproduces exactly the same breakdown, even if the client's discount
      // or the VAT rate has moved in the meantime.
      tariffPrice: reservation.pricingSnapshot?.basePrice,
      loyaltyDiscountPercent: reservation.pricingSnapshot?.loyaltyDiscountPercent,
      loyaltyDiscount: reservation.pricingSnapshot?.loyaltyDiscount,
      manualAdjustment: reservation.pricingSnapshot?.manualAdjustment,
      netPrice: reservation.pricingSnapshot?.netPrice,
      vatRate: reservation.pricingSnapshot?.vatRate,
      // Se congelan en el contrato como el resto del dinero: el documento
      // firmado tiene que seguir diciendo qué se pactó por el desplazamiento.
      deliveryPickupFee: reservation.deliveryFees?.pickupFee,
      deliveryReturnFee: reservation.deliveryFees?.returnFee,
      /**
       * ⚠️ **El kilometraje pactado, que antes NO se guardaba.** El PDF
       * generado lo imprimía leyéndolo de la reserva, pero el firmado se rehace
       * desde este snapshot y ahí no estaba: el contrato que el cliente firma
       * salía sin los km incluidos ni el precio del kilómetro extra, que es
       * justo lo que sostiene el cargo de la devolución.
       */
      includedKmPerDay: reservation.pricingSnapshot?.includedKmPerDay,
      extraKmPrice: reservation.pricingSnapshot?.extraKmPrice
    };

    const driversSnapshot = Array.isArray(reservation.additionalDrivers)
      ? reservation.additionalDrivers
      : [];

    // 7. Build the PDF
    const { buildContractPdf } = await import('./pdf');
    const pdfBytes = await buildContractPdf(
      {
        contractNumber,
        company,
        client: clientSnapshot,
        // Conductores autorizados además del arrendatario (cláusula 2). Se
        // copian de la reserva tal cual: son un snapshot, como el cliente.
        additionalDrivers: driversForPdf(driversSnapshot),
        // Los tres por el mismo mapeo que usa `signContract` al rehacer el PDF:
        // es lo único que garantiza que el documento firmado diga lo mismo que
        // el que el cliente leyó.
        vehicle: vehicleForPdf(vehicleSnapshot),
        reservation: reservationForPdf(reservationSnapshot),
        inspection: pickupInspection
          ? {
              pickupKm: pickupInspection.km,
              pickupFuelLevel: pickupInspection.fuelLevel
            }
          : undefined,
        clauses: CONTRACT_CLAUSES,
        preferredLocale,
        generatedAt: new Date()
      },
      false
    );

    // 8. Upload to Storage
    const pdfPath = `contracts/${reservationId}/contract-original.pdf`;
    const file = storage.bucket().file(pdfPath);
    const downloadToken = require('crypto').randomUUID();
    await file.save(Buffer.from(pdfBytes), {
      contentType: 'application/pdf',
      metadata: {
        /*
         * ⚠️ **Sin esto se baja una CARPETA.** Storage no manda
         * `Content-Disposition`, así que el navegador saca el nombre de la ruta
         * y trata cada barra como un directorio. El backoffice lo tapaba con
         * `triggerDownload()`, que solo cubre sus dos botones; esto cubre
         * también el visor del navegador y cualquier enlace.
         * Ver `documents/nombre-descarga.ts`.
         */
        contentDisposition: disposicionEnLinea(
          nombreDePdf('Contrato', vehicleSnapshot.plateNumber, clientSnapshot.fullName)
        ),
        metadata: {
          firebaseStorageDownloadTokens: downloadToken
        }
      },
      resumable: false
    });
    const pdfUrl = firebaseDownloadUrl(storage.bucket().name, pdfPath, downloadToken);

    // 9. Upsert the contract document
    const now = admin.firestore.FieldValue.serverTimestamp();
    const contractRef = db.collection('contracts').doc(reservationId);
    const existing = await contractRef.get();
    const baseUpdate: any = {
      reservationId,
      clientId: reservation.clientId,
      vehicleId: reservation.vehicleId,
      status: 'generated',
      contractNumber,
      locale: preferredLocale,
      // El MISMO objeto con el que se dibujó el PDF, no una segunda copia:
      // escribirlo aparte es como el documento firmado acabó diciendo menos que
      // el generado.
      reservationSnapshot,
      clientSnapshot,
      // Se congelan en el contrato igual que el arrendatario: el documento
      // tiene que seguir diciendo quién estaba autorizado el día que se firmó,
      // aunque después se toque la reserva.
      additionalDrivers: driversSnapshot,
      vehicleSnapshot,
      companySnapshot: company,
      // Persist a copy of the clauses bundle so the contract is reproducible
      // even if clauses.ts is edited later.
      clauses: CONTRACT_CLAUSES,
      inspectionSnapshot: pickupInspection
        ? {
            pickupKm: pickupInspection.km,
            pickupFuelLevel: pickupInspection.fuelLevel
          }
        : null,
      paymentSnapshot: {
        rentalTotal: reservation.pricingSnapshot?.finalPrice,
        depositRequired,
        depositPaid: reservation.deposit?.paidAmount,
        totalPaid: paymentSummary.totalPaid
      },
      pdfUrl,
      pdfPath,
      generatedAt: now,
      updatedAt: now,
      updatedBy: request.auth!.uid || null
    };
    if (!existing.exists) {
      baseUpdate.createdAt = now;
      baseUpdate.createdBy = request.auth!.uid || null;
    }

    // 9 bis. Sustitución: el firmado se ARCHIVA, no se pierde.
    //
    // Se copia entero a un documento propio —con su PDF firmado, su huella y su
    // código de verificación— y se marca `superseded`. Así el cliente que tenga
    // la copia en papel la sigue pudiendo comprobar en `/v/:codigo`, y queda
    // escrito qué se acordó antes y por qué se rehízo.
    //
    // ⚠️ **El id lleva un sufijo `-v{n}` y se comprueba que está libre.** Con un
    // id fijo, sustituir dos veces machacaría el primer archivo — que es
    // exactamente el fallo que este bloque existe para no cometer. El id y las
    // copias de los ficheros se resolvieron en «1 ter», antes de subir nada.
    if (previoFirmado && supersededId) {
      const anterior = previo.data() as any;
      await db.collection('contracts').doc(supersededId).set({
        ...anterior,
        /*
         * ⚠️ **Apuntando a las COPIAS, no a las rutas fijas que acaban de
         * pisarse** (M-65). El `...anterior` trae `pdfPath`, `signedPdfPath` y
         * `signaturePath` con las rutas por reserva, y esas tres ya son —o van
         * a ser— del contrato nuevo. Lo que no se haya podido copiar se queda
         * con lo que traía: es lo único honesto cuando el objeto ya no estaba.
         */
        ...(archivado.pdf
          ? { pdfPath: archivado.pdf.path, pdfUrl: archivado.pdf.url }
          : {}),
        ...(archivado.signedPdf
          ? { signedPdfPath: archivado.signedPdf.path, signedPdfUrl: archivado.signedPdf.url }
          : {}),
        ...(archivado.signature
          ? { signaturePath: archivado.signature.path, signatureUrl: archivado.signature.url }
          : {}),
        status: 'superseded',
        supersededAt: now,
        supersededBy: request.auth!.uid || null,
        supersededReason: String(data.supersedeReason || '').trim(),
        supersededById: reservationId
      });
      baseUpdate.supersedesId = supersededId;

      // ⚠️ **Lo de la firma anterior hay que BORRARLO a mano.** `merge: true`
      // conserva todo lo que no se nombre, así que sin esto el contrato nuevo
      // —sin firmar— nacería con el `signedAt`, la huella y el código de
      // verificación del anterior pegados encima: la verificación pública
      // encontraría dos contratos con el mismo código y la ficha diría que hay
      // una firma donde no la hay.
      const borrar = admin.firestore.FieldValue.delete();
      for (const campo of [
        'signedAt',
        'signedPdfUrl',
        'signedPdfPath',
        'signedPdfSha256',
        'signatureUrl',
        'signaturePath',
        'verificationCode',
        'digitallySealed',
        'signingTokenId',
        'signingLinkPath',
        'emailedAt'
      ]) {
        baseUpdate[campo] = borrar;
      }
    }

    await contractRef.set(baseUpdate, { merge: true });

    // 10. Update reservation contractStatus and contractInfo
    await db.collection('reservations').doc(reservationId).set(
      {
        contractStatus: 'generated',
        contractInfo: {
          contractId: reservationId,
          contractNumber,
          pdfUrl,
          /*
           * ⚠️ **Al sustituir hay que borrar de la RESERVA lo que el contrato
           * borra de sí mismo, y era el cuarto sitio que se olvidaba.** Arriba
           * se limpian los once campos de la firma del contrato, pero la
           * reserva guarda su propia copia de cuatro de ellos —los escriben
           * `sendSignedContractEmail` y `signContract`— y `set(merge: true)`
           * **funde** los mapas anidados: lo que no se nombre sobrevive.
           *
           * El que se nota es `emailedAt`: el sobre de «correo enviado»
           * —`emailSentOf()` lee los dos campos— seguiría diciendo que el
           * contrato ya se le mandó al cliente teniendo delante uno nuevo y sin
           * firmar. El sobre existe para no mandar dos veces lo mismo; así
           * mentiría al revés.
           *
           * ⚠️ **Y los otros tres van en la misma lista aunque hoy no los lea
           * nadie.** `signedAt` afirmaría la fecha de una firma anulada y
           * `signedPdfUrl` apuntaría al PDF **sustituido** con su token vivo
           * —ese objeto sigue ahí, porque el archivado copia y no mueve—. No se
           * dejan por «no tienen lector»: el primero que pinte un «firmado el
           * …» en la tarjeta de la reserva, igual que se añadió el sobre,
           * heredaría la mentira, y entonces habría que acordarse de esto. El
           * mapa se cierra entero o el mecanismo se queda intacto para el
           * siguiente campo.
           */
          ...(previoFirmado
            ? {
                emailedAt: admin.firestore.FieldValue.delete(),
                signedAt: admin.firestore.FieldValue.delete(),
                signedPdfUrl: admin.firestore.FieldValue.delete(),
                signingUrl: admin.firestore.FieldValue.delete()
              }
            : {})
        },
        updatedAt: now
      },
      { merge: true }
    );

    return {
      contractId: reservationId,
      pdfUrl,
      pdfPath,
      supersededId
    };
  }
);
