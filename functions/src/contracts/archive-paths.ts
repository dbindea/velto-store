/**
 * Dónde se guarda el contrato ARCHIVADO, y cómo se compone su URL de descarga.
 *
 * ⚠️ **Existe porque el archivado conservaba los DATOS y no los FICHEROS**
 * (M-65). `generateContractPdf` con `supersede` copia el documento entero a
 * `contracts/{reservaId}-v{n}` —número, fecha de firma, huella SHA-256, código
 * de verificación y los snapshots—, pero las rutas de Storage eran **fijas por
 * reserva**, así que el contrato nuevo acababa pisando los ficheros del
 * anterior. Son **tres** objetos y no uno, que es lo que no se veía:
 *
 * | fichero | quién lo pisa |
 * |---|---|
 * | `contract-original.pdf` | la PROPIA llamada de sustitución, al subir el PDF nuevo |
 * | `contract-signed.pdf` | la firma del contrato nuevo |
 * | `signature.png` | esa misma firma — el trazo manuscrito del cliente |
 *
 * Y lo que se pierde no es solo el papel: la `signedPdfSha256` archivada deja
 * de cuadrar con lo que hay en esa ruta, y esa huella existe precisamente para
 * poder afirmar que el PDF no se ha tocado. Un contrato firmado no se pisa — lo
 * dicen `firestore.rules`, que deniegan su `delete` incluso al administrador, y
 * el bloque de archivado entero.
 *
 * ⚠️ **Puro y aparte, como `qrRects()` y `contract-snapshot.ts`.** Lo que hay
 * que acertar aquí es una ruta y un escapado, y las dos cosas se rompen en
 * silencio: una ruta mal compuesta sube el fichero a otro sitio sin error, y un
 * `encodeURIComponent` olvidado da una URL que parece buena y contesta 404.
 * Lo que NO se puede probar con un spec es lo único que de verdad decide M-65
 * —que la copia ocurra ANTES de subir el PDF nuevo—: eso es orden dentro de un
 * handler, y se comprueba firmando un contrato de verdad en desarrollo.
 */

/** Los tres ficheros de un contrato, en su carpeta de archivo. */
export interface ArchivedContractPaths {
  /** El PDF sin firmar, tal y como se generó. */
  original: string;
  /** El PDF firmado y sellado, que es el que tiene valor. */
  signed: string;
  /** El trazo manuscrito del cliente. */
  signature: string;
}

/**
 * Las rutas del archivo `v{n}` de una reserva.
 *
 * ⚠️ **Anidado bajo la reserva (`contracts/{id}/v{n}/…`) y no al lado
 * (`contracts/{id}-v{n}/…`).** Los dos encajan en la regla de Storage
 * —`match /contracts/{reservationId}/{allPaths=**}`, un segmento de id más
 * `**`—, así que la decisión no es de permisos: anidado, **todo lo de una
 * reserva queda bajo un solo prefijo**. Hoy nadie barre `contracts/` por
 * prefijo —`deleteReservation` no lo toca, y con razón—, pero el día que algo
 * lo haga, un archivo que viva fuera del prefijo de su reserva es justo el que
 * se queda huérfano sin que nadie lo note. El id del DOCUMENTO de Firestore
 * sigue siendo `{reservaId}-v{n}`: ahí no hay carpetas y el guion es lo que
 * deja ver la familia de un vistazo.
 *
 * ⚠️ **Y valida lo que recibe, aunque venga de dentro.** La ruta aterriza en
 * `bucket.file(...)`, donde una barra crea una carpeta y un `..` no significa
 * nada pero tampoco falla: el objeto se escribiría en un sitio que ninguna
 * regla contempla. Es la misma razón por la que `resolveDocumentPath()` rechaza
 * todo lo que no sea su alfabeto.
 */
export function archivedContractPaths(reservationId: string, n: number): ArchivedContractPaths {
  const id = String(reservationId || '').trim();
  if (!id || /[^A-Za-z0-9_-]/.test(id)) {
    throw new Error(`archivedContractPaths: id de reserva no utilizable (${reservationId})`);
  }
  if (!Number.isInteger(n) || n < 1) {
    throw new Error(`archivedContractPaths: la versión tiene que ser un entero >= 1 (${n})`);
  }
  const base = `contracts/${id}/v${n}`;
  return {
    original: `${base}/contract-original.pdf`,
    signed: `${base}/contract-signed.pdf`,
    signature: `${base}/signature.png`
  };
}

/**
 * La URL de descarga de un objeto de Storage servida por el token de sus
 * metadatos.
 *
 * ⚠️ **Está copiada a mano en CUATRO sitios más, y esta función no los
 * sustituye.** La misma cadena se compone con su propio `encodeURIComponent` en
 * `signContract.ts` dos veces —la firma manuscrita y el PDF sellado— y en
 * `documents/storage.ts` (`uploadPdf`, que la sirve a los seis generadores de
 * PDF). Aquí se usa para el contrato y para sus copias archivadas, que es lo que
 * hacía falta hoy; migrar los otros obligaría a redesplegar `signContract` y los
 * seis generadores, y eso no se hace de paso.
 *
 * ⚠️ **Así que NO es «el único sitio donde mirar», y conviene no creerlo**: el
 * día que se retome N-39 —servir los privados con enlaces firmados de corta vida
 * en vez de con un token que **se salta `storage.rules`**— cambiar esta función
 * deja fuera el PDF firmado, la firma manuscrita y los cuatro documentos que
 * pasan por `uploadPdf`. Lo que sí vale es que esto existe para que el siguiente
 * no sea el quinto.
 *
 * ⚠️ **El token se escapa también.** Hoy es un `randomUUID()` y no lo necesita;
 * lo lleva porque lo que esta función promete es una URL válida, no «una URL
 * válida mientras quien llame use UUID».
 */
export function firebaseDownloadUrl(bucket: string, path: string, token: string): string {
  return (
    `https://firebasestorage.googleapis.com/v0/b/${bucket}` +
    `/o/${encodeURIComponent(path)}?alt=media&token=${encodeURIComponent(token)}`
  );
}
