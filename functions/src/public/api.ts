/**
 * La API que consume la web pública. Tres endpoints, sin autenticación.
 *
 * ⚠️ **`onRequest` y no `onCall`, a propósito.** Los callables son del SDK de
 * Firebase y la web pública es Astro: meter el SDK entero en un escaparate para
 * pedir una lista de coches es cargar medio megabyte y un cliente de Firestore
 * en la página que tiene que ser rápida. Con HTTP plano, Astro hace `fetch` y
 * además puede renderizar en servidor.
 *
 * Se llaman a través del rewrite `/api/*` de Hosting, para que la dirección viva
 * en el dominio propio. La URL de `cloudfunctions.net` sigue existiendo y no se
 * puede esconder: **nada de lo que hay aquí depende de por dónde se entre.**
 *
 * ⚠️ **Lo que estos endpoints NO pueden hacer, y por qué:**
 *
 * - **No escriben.** Ni una reserva, ni un contador, ni un log en Firestore. Un
 *   endpoint público que escribe es un endpoint que alguien llena.
 * - **No distinguen «no existe» de «no publicado».** Las dos cosas son un 404
 *   idéntico: contestar distinto confirma qué ids existen.
 * - **No devuelven el motivo de que un coche no esté libre.** Solo se enumeran
 *   los disponibles. Que falte uno ya dice bastante, pero decir *por qué* falta
 *   —«alquilado hasta el 12»— es contarle a cualquiera el calendario del
 *   negocio.
 * - **No devuelven errores con detalle.** Nada de stack traces ni de mensajes
 *   que describan la consulta. Un código y una clave, y el detalle al log.
 */

import { onRequest, Request } from 'firebase-functions/v2/https';
import * as logger from 'firebase-functions/logger';
import type { Response } from 'express';
import { firestore, storageBucket } from '../admin-guard';
import { operationSettings } from '../settings';
import { toDetail, toSummary } from './mapper';
import {
  publicPrice,
  blocksAvailability,
  calculateCalendarDays,
  diaIso,
  diasOcupados,
  rangesOverlap,
  tariffNetPrice,
  toDate,
  vehicleIsPublishable,
  ventanaDeMantenimiento,
  ventanaOcupada,
  widenToFullDays,
} from './core';
import type { VentanaOcupada } from './core';
import { ventanaDeBloqueo } from './vehicle-block';
import type { PublicAvailableVehicle } from './types';
import { defineSecret } from 'firebase-functions/params';
import { companyConfig } from '../company-config';
import { publicBaseUrl, webBaseUrl } from '../public-url';
/**
 * ⚠️ **Estático y no perezoso a propósito.** La regla del arranque en frío es
 * apartar lo que pesa, y esto son cinco funciones que devuelven cadenas, sin una
 * sola dependencia: un módulo de 432, frente a los cientos que costaría un
 * `pdf-lib`. Cargarlo perezosamente solo complicaría el único sitio que lo usa.
 */
import { renderBookingRequestEmail, type BookingRequestEmailData } from './booking-request-email';
import { renderBookingRequestClienteEmail } from './booking-request-cliente-email';
import { presupuestoDeSolicitud } from './booking-request-quote';
import { importeSenal, puedePagarSenal, type MotivoSinSenal } from './signal-core';
import { renderContactEmail } from './contact-email';
/*
 * ⚠️ Módulo puro y sin dependencias: no pesa en el arranque en frío, que es lo
 * que `arranque.spec.ts` vigila para todo lo que cuelgue de `index.ts`.
 */
import { fechaHoraEnZona, instanteEnZona } from '../zona';
import { asuntoDeCorreo } from '../entorno';
import {
  generateContactReference,
  looksAutomated as contactoAutomatizado,
  validateContact,
  CONSULTA_HORAS_POR_DEFECTO,
  DURACION_ROTULO,
  MOTIVO_ROTULO,
  type ContactFields,
  type ContactInput
} from './contact-core';
import {
  generateReference,
  looksAutomated,
  priceGuaranteedUntil,
  validateBookingRequest,
  type BookingRequestInput
} from './booking-request-core';

/**
 * ⚠️ **Declarado aquí y leído DENTRO del handler.** Un secret que existe en
 * Secret Manager pero no aparece en el `secrets: [...]` de su function no se
 * monta en el runtime: `process.env` sale `undefined` y el código se va por la
 * rama del «no está configurado», en silencio y con el despliegue en verde.
 */
const RESEND_API_KEY = defineSecret('RESEND_API_KEY');

/**
 * El bot que avisa de una pre-reserva nueva.
 *
 * ⚠️ **Lo mismo que el de arriba, y por eso está al lado:** declarado aquí,
 * montado en el `secrets: [...]` de `createBookingRequest` y leído DENTRO del
 * handler. Sin la segunda parte el aviso no sale y no se queja nadie —
 * `avisarPorTelegram()` lo toma por «no configurado», que es lo correcto cuando
 * de verdad no lo está.
 *
 * ⚠️ **Y solo en `createBookingRequest`.** Las otras diez functions de este
 * fichero no avisan por Telegram, así que no lo montan: un secret declarado en
 * una function que no lo usa es una dependencia de despliegue a cambio de nada.
 */
const TELEGRAM_BOT_TOKEN = defineSecret('TELEGRAM_BOT_TOKEN');

const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Cuánto se espera a Resend en cada uno de los tres envíos de este fichero.
 *
 * ⚠️ **Sin plazo, un envío colgado se come los 60 segundos de la function y lo
 * que va DETRÁS no llega a ejecutarse** — que es el coste de verdad, porque hay
 * un visitante de la web esperando una respuesta. Es lo que ya estaba
 * diagnosticado en el comentario de `createBookingRequest` y lo que justificó
 * poner el aviso de Telegram DELANTE del correo; esto es el arreglo de la causa
 * en vez del orden.
 *
 * Los tres valores son distintos a propósito, y lo que los separa es **qué
 * queda si se corta**:
 *
 * | envío | plazo | por qué |
 * |---|---|---|
 * | el aviso a la agencia de una pre-reserva | 6 s | tiene respaldo: el Telegram de la misma noticia ya salió, así que perder el correo no pierde la noticia. Y detrás van cuatro pasos más —el presupuesto, su enlace, el correo al cliente y la respuesta— |
 * | el correo al CLIENTE con su presupuesto | 10 s | no tiene respaldo: es automático y no hay botón de reenviar, así que si se corta solo queda llamarle. Es el último paso antes de contestar |
 * | el formulario de contacto | 12 s | el correo es el ÚNICO aviso que existe: ese formulario no manda Telegram. Cortarlo pronto es no enterarse, sin segundo canal que lo tape |
 *
 * ⚠️ **Y abortar no deshace nada**: Resend recibió la petición o no la recibió.
 * Lo que se pierde es el acuse. Por eso los tres van dentro de su `try` y lo
 * importante está escrito en Firestore **antes** del envío.
 */
const PLAZO_AVISO_AGENCIA_MS = 6_000;
const PLAZO_CORREO_CLIENTE_MS = 10_000;
const PLAZO_CONTACTO_MS = 12_000;

/** La colección de las solicitudes de la web. */
const SOLICITUDES = 'bookingRequests';

/** Cuántas solicitudes admite un mismo teléfono seguidas, y en cuánto rato. */
const LIMITE_SOLICITUDES = 3;
const LIMITE_SOLICITUDES_MINUTOS = 30;

/**
 * Cuántos coches se devuelven como mucho.
 *
 * La flota son 2–10 coches, así que esto no recorta nada hoy; está para que el
 * día que sean 200 una llamada no se lleve la colección entera. ⚠️ **Y si
 * recorta, se registra**: un tope silencioso se lee como «esto es todo lo que
 * hay».
 */
const MAX_VEHICULOS = 60;

/** El alquiler más largo que la web cotiza. Más que eso, se habla por teléfono. */
const MAX_DIAS = 90;

/**
 * Una reserva cuyas fechas no se pueden leer: ocupa **siempre**.
 *
 * ⚠️ Es duro y es lo correcto. No se sabe cuándo ocupa, así que ofrecer
 * cualquier día sería adivinar, y la regla de esta carpeta es que ante la duda
 * no se publica. Sale además en el log, que es donde alguien puede verlo y
 * arreglar el documento.
 */
const OCUPA_SIEMPRE: VentanaOcupada = { inicio: new Date(0), fin: new Date(8.64e15) };

/**
 * Todo lo que deja un coche sin alquilar: sus reservas —con el día de
 * preparación dentro— y sus citas de taller bloqueantes.
 *
 * ⚠️ **Un solo sitio para los TRES caminos** —el buscador, la solicitud y el
 * calendario de la ficha—, porque la única forma de que no discrepen es que
 * hagan literalmente la misma cuenta. Antes cada uno leía las reservas por su
 * lado; el día que uno aplicara la preparación y otro no, la web ofrecería un
 * coche y después rechazaría la solicitud con «vehicle-unavailable», con el
 * visitante ya con los datos puestos.
 *
 * ⚠️ **Son dos consultas por coche, y con esta flota está bien.** Con 2–10
 * coches son veinte lecturas; el día que no lo sea, la salida es un campo
 * plano indexable —no un filtro por fecha, que con los mapas
 * `{ seconds, nanoseconds }` que escribe esta aplicación **no filtra nada**.
 */
async function ventanasOcupadas(vehicleId: string): Promise<VentanaOcupada[]> {
  const [reservas, mantenimientos, bloqueos] = await Promise.all([
    firestore().collection('reservations').where('vehicleId', '==', vehicleId).get(),
    firestore().collection('vehicleMaintenance').where('vehicleId', '==', vehicleId).get(),
    firestore().collection('vehicleBlocks').where('vehicleId', '==', vehicleId).get(),
  ]);

  const ventanas: VentanaOcupada[] = [];

  for (const r of reservas.docs) {
    const data = r.data();
    if (!blocksAvailability(data['reservationStatus'])) continue;
    const v = ventanaOcupada(data['pickupDateTime'], data['returnDateTime']);
    if (!v) {
      logger.warn('Reserva con fechas ilegibles: el coche se da por ocupado', {
        vehicleId,
        reserva: r.id,
      });
      ventanas.push(OCUPA_SIEMPRE);
      continue;
    }
    ventanas.push(v);
  }

  /*
   * ⚠️ **Solo las de prioridad alta, y solo su día.** Decisión de Dorel del 1
   * de octubre de 2026: un cambio de aceite puede esperar, una ITV no. La
   * regla está en `ventanaDeMantenimiento()`, con sus tests.
   */
  for (const m of mantenimientos.docs) {
    const v = ventanaDeMantenimiento(m.data());
    if (v) ventanas.push(v);
  }

  /*
   * ⚠️ **Los días apartados a mano, y aquí NO sale el motivo.** La web recibe
   * días y nada más: por qué un coche está en el taller o lo tiene alquilado su
   * propietario es asunto de la agencia. Es la misma regla de lista blanca de
   * `public/mapper.ts`.
   *
   * ⚠️ **Y esto es lo que sustituye al bloqueo automático por ITV.** Desde el 1
   * de diciembre de 2026 ni el backoffice ni la web apartan un coche porque le
   * caduque un papel —decisión de Dorel—: el día que el coche va a pasar la
   * ITV lo aparta él aquí, que es una decisión por fechas y no un trámite
   * pendiente.
   */
  for (const b of bloqueos.docs) {
    const v = ventanaDeBloqueo(b.data());
    if (v) ventanas.push(v);
  }

  return ventanas;
}

/**
 * Hasta dónde mira el calendario de la ficha.
 *
 * ⚠️ **Tiene que ir con `MAX_DIAS`, y por eso son 90 + 90.** El calendario deja
 * elegir una recogida dentro del horizonte y un alquiler de hasta 90 días, así
 * que mirando solo 90 el final de un alquiler largo caería en terreno que no
 * se ha comprobado — y la web enseñaría libre lo que no sabe. Con el doble,
 * cualquier rango que el calendario permita está dentro de lo mirado.
 *
 * ⚠️ **Y lo que hay más allá NO se pinta como libre**: el calendario corta ahí
 * (`availableUntil`). Un día en blanco se lee como disponible, y eso es
 * exactamente lo que no se puede afirmar.
 */
const HORIZONTE_DIAS = 180;

/**
 * Se acepta cualquier origen porque esto **es** público: la web de Velto, un
 * buscador o un agregador leen lo mismo. Restringirlo daría sensación de
 * control sin darlo — un `Origin` lo pone quien quiera con `curl`.
 */
function cors(res: Response, metodos = 'GET, OPTIONS'): void {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', metodos);
  /**
   * ⚠️ **`Content-Type` hace falta para el POST de la solicitud.** Un `fetch`
   * con cuerpo JSON dispara una comprobación previa, y sin esta cabecera el
   * navegador la rechaza **antes** de llamar — así que la function nunca se
   * entera y lo que se ve es un fallo de red sin explicación.
   */
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  res.set('Access-Control-Max-Age', '3600');
}

/**
 * Caché en el borde.
 *
 * ⚠️ **Es la mitigación de coste que de verdad funciona**, y por eso está aquí y
 * no en un contador de peticiones: cada respuesta servida por la CDN de Hosting
 * es una invocación que no ocurre y una lectura de Firestore que no se paga. Un
 * bucle contra `/api/fleet` se come la caché, no la base de datos.
 *
 * La disponibilidad se cachea menos: una reserva nueva tiene que notarse pronto,
 * o la web ofrece lo que ya se ha llevado otro.
 */
function cache(res: Response, segundos: number): void {
  res.set('Cache-Control', `public, max-age=60, s-maxage=${segundos}`);
}

function fallo(res: Response, code: number, key: string, detalle?: unknown): void {
  if (detalle) logger.warn('API pública: petición rechazada', { key, detalle });
  res.status(code).json({ error: key });
}

/** Una fecha `YYYY-MM-DD` o `YYYY-MM-DDTHH:mm`, en hora local. */
/**
 * ⚠️ **Lo que llega es una hora de MADRID, no del servidor.** Esto lo escribe
 * un visitante en un campo del navegador: «10:00» son las diez de la mañana en
 * Arganda, no en UTC. Y el contenedor corre en UTC, así que el
 * `new Date(y, m, d, h, min)` que había aquí las metía dos horas más tarde —
 * el 5 de octubre de 2026 una pre-reserva real pidió las 10:00 y el
 * presupuesto imprimió las 12:00.
 *
 * El descuadre no se quedaba en la hora impresa: la ventana de disponibilidad
 * sale de esta misma fecha, así que una recogida de madrugada podía caer en el
 * día que no era y cruzarse contra las reservas equivocadas.
 */
function parseFecha(valor: unknown): Date | null {
  if (typeof valor !== 'string' || valor.length > 16) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(valor);
  if (!m) return null;
  const d = instanteEnZona(
    Number(m[1]), Number(m[2]), Number(m[3]),
    m[4] ? Number(m[4]) : 0, m[5] ? Number(m[5]) : 0
  );
  return isNaN(d.getTime()) ? null : d;
}

/** Los coches publicables: `publicEnabled` y un estado que se pueda ofrecer. */
async function cochesPublicados(): Promise<Array<{ id: string; raw: Record<string, unknown> }>> {
  const snap = await firestore()
    .collection('vehicles')
    .where('publicEnabled', '==', true)
    .limit(MAX_VEHICULOS + 1)
    .get();

  if (snap.size > MAX_VEHICULOS) {
    logger.warn('La flota publicada supera el tope y se recorta', {
      tope: MAX_VEHICULOS,
      encontrados: snap.size,
    });
  }

  return snap.docs
    .slice(0, MAX_VEHICULOS)
    .map(d => ({ id: d.id, raw: d.data() as Record<string, unknown> }))
    .filter(v => vehicleIsPublishable(v.raw['status']));
}

/** GET /api/fleet — la flota publicada. */
export const publicVehicles = onRequest({ cors: false }, async (req: Request, res: Response) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
  if (req.method !== 'GET') { fallo(res, 405, 'method-not-allowed'); return; }

  try {
    const [ajustes, coches] = await Promise.all([operationSettings(), cochesPublicados()]);
    const bucket = storageBucket().bucket().name;
    cache(res, 600);
    res.json({ vehicles: coches.map(v => toSummary(v.id, v.raw, bucket, ajustes.vatRate)) });
  } catch (error) {
    logger.error('Fallo listando la flota pública', error);
    fallo(res, 500, 'internal');
  }
});

/** GET /api/vehicle?id=… — la ficha. */
export const publicVehicleDetail = onRequest({ cors: false }, async (req: Request, res: Response) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
  if (req.method !== 'GET') { fallo(res, 405, 'method-not-allowed'); return; }

  const id = req.query['id'];
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) {
    fallo(res, 400, 'bad-request');
    return;
  }

  try {
    const snap = await firestore().collection('vehicles').doc(id).get();
    const raw = snap.data() as Record<string, unknown> | undefined;
    /**
     * ⚠️ **Un coche que no existe y uno que no está publicado dan el MISMO
     * 404.** Distinguirlos —un 403 para el segundo— le confirmaría a quien
     * prueba ids cuáles corresponden a coches reales.
     */
    if (!snap.exists || !raw || raw['publicEnabled'] !== true || !vehicleIsPublishable(raw['status'])) {
      fallo(res, 404, 'not-found');
      return;
    }
    const ajustes = await operationSettings();

    /*
     * ⚠️ **El calendario de la ficha se sirve AQUÍ y no en un endpoint
     * aparte.** La página ya pide esta llamada, así que un segundo endpoint
     * serían dos viajes, dos cachés que se desincronizan y un rewrite más que
     * desplegar — y ya sabemos lo que cuesta un rewrite olvidado.
     *
     * ⚠️ **Y son DÍAS, no rangos.** Con los instantes exactos se puede saber a
     * qué hora devuelve el coche un cliente concreto; es la misma razón por la
     * que el buscador ensancha su ventana a días completos.
     */
    const ventanas = await ventanasOcupadas(id);
    const hoy = new Date();
    const ocupados = diasOcupados(ventanas, hoy, HORIZONTE_DIAS);

    /*
     * ⚠️ **La caché baja de 600 s a 120**, la misma que la disponibilidad.
     * Desde que la ficha lleva dentro los días ocupados, diez minutos de caché
     * son diez minutos enseñando libre un día que alguien acaba de reservar. Y
     * la cabecera de `firebase.json` para `/api/vehicle` va a juego: la del CDN
     * manda sobre esta.
     */
    cache(res, 120);
    res.json({
      vehicle: toDetail(id, raw, storageBucket().bucket().name, ajustes.vatRate, {
        busyDays: ocupados,
        /** Hasta dónde se ha mirado. Más allá, el calendario no puede afirmar nada. */
        availableUntil: diaIso(
          new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + HORIZONTE_DIAS - 1)
        ),
      }),
    });
  } catch (error) {
    logger.error('Fallo sirviendo la ficha pública', error);
    fallo(res, 500, 'internal');
  }
});

/**
 * GET /api/availability?from=…&to=…[&vehicleId=…] — qué hay libre y a cuánto.
 *
 * ⚠️ **La ventana se ensancha a días completos antes de cruzar nada.** Sin eso,
 * estrechando la consulta hora a hora se puede averiguar el instante exacto en
 * que un coche se libera, o sea a qué hora devuelve un cliente concreto. Ver
 * `widenToFullDays()`.
 *
 * ⚠️ **Las reservas se traen por vehículo y se filtran EN MEMORIA.** No se puede
 * acotar la consulta por fecha: `toTimestamp()` guarda un mapa
 * `{ seconds, nanoseconds }` y no un `Timestamp`, así que un
 * `where('returnDateTime', '>=', …)` **no filtra nada** — es el mismo hecho que
 * dejó el calendario vacío en producción. Con 2–10 coches leer sus reservas es
 * barato; el día que no lo sea, la salida es un campo plano indexable, no un
 * filtro que parece funcionar.
 */
export const checkPublicAvailability = onRequest({ cors: false }, async (req: Request, res: Response) => {
  cors(res);
  if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
  if (req.method !== 'GET') { fallo(res, 405, 'method-not-allowed'); return; }

  const desde = parseFecha(req.query['from']);
  const hasta = parseFecha(req.query['to']);
  if (!desde || !hasta) { fallo(res, 400, 'bad-dates'); return; }

  /*
   * ⚠️ **Dos cuentas distintas y a propósito: una para OCUPAR y otra para
   * COBRAR.** La ventana ensanchada a días completos es la que cruza con las
   * reservas —así no se puede averiguar a qué hora devuelve el coche un
   * cliente concreto—, pero los días que se cobran salen de los instantes
   * REALES.
   *
   * ⚠️ **Y hasta el 1 de octubre de 2026 se cobraban los de la ventana, que
   * son uno más.** Del 1 al 4 a las 12:00 son **72 horas, o sea 3 días**
   * —regla de Dorel, y la misma que aplica `calculateCalendarDays()` en el
   * backoffice: bloques de 24 h y se suma uno a partir de una hora de resto—.
   * Ensanchada, la ventana iba del día 1 a las 00:00 al día 5 a las 00:00 y
   * salían **4**. O sea que la web cotizaba un día de más que el contrato, y
   * esa misma cifra viajaba al `quoteSnapshot` que Dorel lee en el correo para
   * cobrar a mano.
   */
  const ventana = widenToFullDays(desde, hasta);
  const dias = calculateCalendarDays(desde, hasta);
  if (dias < 1) { fallo(res, 400, 'bad-range'); return; }
  if (dias > MAX_DIAS) { fallo(res, 400, 'range-too-long'); return; }

  // Una recogida en el pasado no se cotiza: el precio saldría bien y la reserva
  // sería imposible.
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (ventana.from < hoy) { fallo(res, 400, 'past-date'); return; }

  const soloEste = req.query['vehicleId'];
  if (soloEste !== undefined && (typeof soloEste !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(soloEste))) {
    fallo(res, 400, 'bad-request');
    return;
  }

  try {
    const ajustes = await operationSettings();
    const bucket = storageBucket().bucket().name;
    let coches = await cochesPublicados();
    if (typeof soloEste === 'string') coches = coches.filter(v => v.id === soloEste);

    const libres: PublicAvailableVehicle[] = [];
    for (const coche of coches) {
      const neto = tariffNetPrice(coche.raw['pricingRules'] as never, dias);
      /**
       * ⚠️ **Sin tarifa para esos días, el coche NO se ofrece.** La versión de
       * la app contestaba `0` y eso alquilaba el coche gratis; aquí no hay
       * operador que lo vea, así que un coche sin precio simplemente no está.
       */
      if (neto === null) {
        logger.warn('Coche publicado sin tarifa para el rango pedido', { id: coche.id, dias });
        continue;
      }

      /*
       * ⚠️ **Lo que ocupa a un coche lo decide `ventanasOcupadas()`, que es la
       * misma que usan el calendario de la ficha y la solicitud.** Lleva
       * dentro el día de preparación de cada devolución y las citas de taller
       * de prioridad alta. Contarlo aquí por separado era lo que permitía que
       * la web ofreciera un coche y después rechazara la solicitud.
       */
      const ventanas = await ventanasOcupadas(coche.id);
      if (ventanas.some(v => rangesOverlap(ventana.from, ventana.to, v.inicio, v.fin))) continue;

      libres.push({
        ...toSummary(coche.id, coche.raw, bucket, ajustes.vatRate),
        totalDays: dias,
        price: { ...publicPrice(neto, ajustes.vatRate), currency: 'EUR' },
      });
    }

    // Menos caché que el catálogo: una reserva nueva tiene que notarse.
    cache(res, 120);
    res.json({
      from: ventana.from.toISOString(),
      to: ventana.to.toISOString(),
      totalDays: dias,
      /*
       * ⚠️ **Las horas que se garantiza el precio viajan con la
       * disponibilidad, y no es un capricho.** La web lo tiene que decir
       * **antes** de que el visitante envíe la pre-reserva, y el plazo vive en
       * `settings/operation`: escrito a mano en la página, el día que Dorel lo
       * cambie seguiría prometiendo lo de antes. Es la misma regla que el
       * plazo de borrado publicado en `/privacidad`.
       */
      priceGuaranteedHours: ajustes.bookingRequestPriceHours,
      vehicles: libres,
    });
  } catch (error) {
    logger.error('Fallo calculando disponibilidad pública', error);
    fallo(res, 500, 'internal');
  }
});

/**
 * Una solicitud de la web: «que me llamen».
 *
 * ⚠️ **Es el ÚNICO endpoint público que escribe**, y por eso lleva encima todo
 * lo que los otros tres no necesitan: topes de longitud, campo trampa y un
 * límite por teléfono. Los demás solo leen; aquí cualquiera del mundo deja un
 * documento en Firestore.
 *
 * ⚠️ **No crea una reserva ni un cliente, y esa es la regla que lo sostiene.**
 * Una reserva bloquearía el coche, saldría en el calendario y contaría en
 * informes — o sea, apartar la flota gratis. Un cliente llenaría el fichero de
 * gente que nunca alquiló, con su nombre y su teléfono dentro. Los dos nacen
 * cuando el operador convierte, no antes. Es la misma regla que ya sostiene el
 * presupuesto: los documentos informativos no tocan el estado del alquiler.
 *
 * ⚠️ **Lo que se garantiza es el PRECIO, no el coche**, y el texto que ve el
 * cliente lo dice. Apartar un vehículo sin pago ni identidad deja la flota
 * bloqueable por cualquiera; mantener una cifra no quita inventario.
 */
export const createBookingRequest = onRequest(
  { cors: false, secrets: [RESEND_API_KEY, TELEGRAM_BOT_TOKEN] },
  async (req: Request, res: Response) => {
    cors(res, 'POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (req.method !== 'POST') { fallo(res, 405, 'method-not-allowed'); return; }

    const cuerpo = (req.body ?? {}) as BookingRequestInput;

    /**
     * ⚠️ **Al robot se le contesta que sí.** Devolviendo un error aprende a no
     * rellenar el campo escondido y la trampa deja de servir para siempre. La
     * referencia que se lleva no existe en ninguna parte.
     */
    if (looksAutomated(cuerpo)) {
      logger.info('Solicitud descartada por el campo trampa');
      res.json({ reference: generateReference(), priceGuaranteedUntil: null });
      return;
    }

    const validado = validateBookingRequest(cuerpo);
    if (!validado.ok) { fallo(res, 400, validado.error); return; }
    const { vehicleId, name, phone, note, email, place } = validado.fields;

    const desde = parseFecha(cuerpo.from);
    const hasta = parseFecha(cuerpo.to);
    if (!desde || !hasta) { fallo(res, 400, 'bad-dates'); return; }

    // La ventana ensanchada ocupa; los días que se cobran salen de los
    // instantes reales. Ver la nota larga en checkPublicAvailability.
    const ventana = widenToFullDays(desde, hasta);
    const dias = calculateCalendarDays(desde, hasta);
    if (dias < 1) { fallo(res, 400, 'bad-range'); return; }
    if (dias > MAX_DIAS) { fallo(res, 400, 'range-too-long'); return; }

    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    if (ventana.from < hoy) { fallo(res, 400, 'past-date'); return; }

    try {
      /**
       * ⚠️ **El límite va por TELÉFONO y no por IP.** Detrás de un móvil hay
       * una IP compartida por media provincia, así que limitar por ahí deja
       * fuera a clientes de verdad; y el teléfono es obligatorio, que es lo que
       * lo hace posible. No pretende parar a un atacante decidido —cambiar de
       * número es fácil—: pretende que un formulario reenviado veinte veces no
       * llene la bandeja.
       */
      /**
       * ⚠️ **Un solo `where` y el resto en memoria, a propósito.** Cruzar
       * `phone` con un rango de `createdAt` exige un índice compuesto, y eso
       * ataría el único endpoint público que escribe a que un índice esté
       * construido: mientras se crea, la function devuelve 500 y el visitante
       * ve «no hemos podido enviarlo». Lo comprobé desplegándolo así.
       *
       * Para un teléfono dado hay siempre un puñado de documentos —el límite de
       * abajo y la limpieza diaria lo garantizan—, así que traerlos y filtrar
       * aquí cuesta lo mismo y no depende de nada.
       */
      const desdeVentana = Date.now() - LIMITE_SOLICITUDES_MINUTOS * 60 * 1000;
      const mismoTelefono = await firestore()
        .collection(SOLICITUDES)
        .where('phone', '==', phone)
        .limit(50)
        .get();
      const recientes = mismoTelefono.docs.filter((d) => {
        const cuando = toDate(d.data()['createdAt']);
        return cuando !== null && cuando.getTime() >= desdeVentana;
      });
      if (recientes.length >= LIMITE_SOLICITUDES) {
        fallo(res, 429, 'too-many-requests', { phone });
        return;
      }

      const ajustes = await operationSettings();

      /**
       * ⚠️ **El coche se comprueba AQUÍ otra vez**, aunque la web solo ofrezca
       * los libres: entre que se pintó la lista y se envió el formulario cabe
       * una reserva. Y se recalcula el precio, que no viaja en la petición.
       */
      const doc = await firestore().collection('vehicles').doc(vehicleId).get();
      const raw = doc.data() as Record<string, unknown> | undefined;
      if (!doc.exists || !raw || raw['publicEnabled'] !== true || !vehicleIsPublishable(raw['status'])) {
        fallo(res, 409, 'vehicle-unavailable');
        return;
      }

      const neto = tariffNetPrice(raw['pricingRules'] as never, dias);
      // Sin tarifa para esos días no se cotiza: la regla de toda la web pública.
      if (neto === null) { fallo(res, 409, 'vehicle-unavailable'); return; }

      // La misma cuenta que hizo el buscador para ofrecer este coche: si aquí
      // se contara distinto, aceptaríamos lo que la web dijo que no había —y
      // al revés, que es peor: el visitante rellena sus datos y se lleva un
      // error por algo que la página acababa de ofrecerle.
      const ventanas = await ventanasOcupadas(vehicleId);
      if (ventanas.some(v => rangesOverlap(ventana.from, ventana.to, v.inicio, v.fin))) {
        fallo(res, 409, 'vehicle-unavailable');
        return;
      }

      const precio = publicPrice(neto, ajustes.vatRate);
      const ahora = new Date();
      const garantia = priceGuaranteedUntil(ahora, ajustes.bookingRequestPriceHours);
      const reference = generateReference();

      const solicitud = {
        reference,
        status: 'new',
        createdAt: ahora,
        name,
        phone,
        /**
         * ⚠️ **Vacío si no lo dejó, y es opcional a propósito.** Lo que hace
         * falta para atender una pre-reserva es el teléfono; cada campo
         * exigido de más es gente que abandona. Quien lo deja recibe el
         * presupuesto por correo, y quien no, lo descarga en la pantalla.
         */
        email,
        note,
        /**
         * ⚠️ **Dónde recoge el coche, y hasta el 2 de octubre de 2026 NO se
         * guardaba.** El buscador lo pide desde que existe y el dato moría en
         * la URL: una pre-reserva del aeropuerto —la que cuesta 30 € y una
         * furgoneta— llegaba aquí indistinguible de una de oficina.
         *
         * ⚠️ **Es el lugar PEDIDO, no un importe.** El suplemento no viaja ni
         * se suma al precio: la entrega a domicilio se teclea a mano por
         * reserva en el backoffice (`deliveryFees`, fuera del
         * `pricingSnapshot`), así que meterlo aquí sería una segunda fuente de
         * verdad para el mismo euro. Lo que hace falta es que el operador sepa
         * dónde hay que llevarlo.
         */
        pickupPlace: place,
        vehicleId,
        /**
         * Lo que el cliente VIO, congelado. No es comodidad: el operador va a
         * llamar citando esa cifra, y el coche puede cambiar de tarifa mañana.
         * Misma razón que `pricingSnapshot`.
         */
        vehicleSnapshot: {
          brand: String(raw['brand'] ?? ''),
          model: String(raw['model'] ?? ''),
          category: String(raw['category'] ?? '')
        },
        quoteSnapshot: {
          totalDays: dias,
          net: precio.net,
          gross: precio.gross,
          vatRate: precio.vatRate,
          currency: 'EUR'
        },
        /**
         * La **ventana de disponibilidad**, en días completos: es lo que se
         * cruza contra las reservas. `to` es **exclusivo** —el día siguiente a
         * medianoche—, así que no vale como fecha de devolución.
         */
        pickupDate: ventana.from,
        returnDate: ventana.to,
        /**
         * Y lo que el visitante pidió de verdad, con su hora.
         *
         * ⚠️ **Campos nuevos del 5 de octubre de 2026, y nacen opcionales**
         * porque hay solicitudes anteriores sin ellos: la regla de producción
         * es que un campo se añade, no se renombra ni se rellena en masa. Para
         * las viejas sigue valiendo el respaldo del backoffice
         * (`DEFAULT_REQUEST_HOUR`), que desde el 6 de noviembre de 2026 son
         * las 10:00 y no el mediodía.
         *
         * Hasta hoy **no se guardaban**, y eso hacía que el backoffice
         * propusiera las 12:00 para una pre-reserva pedida a las 10:00: la
         * hora existía en la petición, se usaba para cotizar, y se tiraba al
         * escribir.
         */
        pickupDateTime: desde,
        returnDateTime: hasta,
        priceGuaranteedUntil: garantia,
        /** El plazo de borrado, congelado: ver `bookingRequestKeepHours`. */
        keepHours: ajustes.bookingRequestKeepHours
      };

      const ref = await firestore().collection(SOLICITUDES).add(solicitud);

      /**
       * ⚠️ **Nada de lo que viene ahora puede tumbar la solicitud.** Se escribe
       * primero y se adorna después: perder el correo o el presupuesto es un
       * problema, perder la pre-reserva que el cliente acaba de mandar es uno
       * mucho mayor. Misma regla que el sellado del contrato, que se guarda sin
       * sellar antes que perder la firma.
       */
      /**
       * El pitido, que es otra cosa que el correo.
       *
       * ⚠️ **El correo ya salía; lo que faltaba era enterarse.** Es el mismo
       * motivo con el que Dorel pidió el aviso de cobro —«hasta que no vea el
       * email o entre no me entero»— aplicado al evento de entrada: detrás de
       * una pre-reserva hay una persona esperando una llamada y un precio que
       * **caduca** (`priceGuaranteedUntil`). Pedido el 30 de noviembre de 2026.
       *
       * ⚠️ **En su propio `try`, no dentro del del correo.** Son dos canales
       * independientes y el valor entero está en que no se tapen: con los dos en
       * el mismo bloque, un fallo de Resend —una clave caducada, un 403 por el
       * dominio— se llevaría por delante el aviso de Telegram, que es
       * precisamente el que queda cuando el correo falla.
       *
       * ⚠️ **Y va DELANTE del correo, que es lo que lo hace de verdad
       * independiente.** Dos `try` separados protegen del correo que **lanza**,
       * no del que **no contesta**: el `fetch` a Resend no lleva plazo ninguno,
       * así que una petición colgada se come los 60 s de esta function y lo que
       * va detrás no llega a ejecutarse. Puesto después, el aviso que existe
       * para «quedar cuando el correo falla» desaparecía justo en la forma de
       * fallo más probable. Este tiene plazo propio de 4 s, así que lo que
       * retrasa al correo está acotado; al revés no lo estaba.
       *
       * ⚠️ **Y ninguno de los dos puede tumbar la solicitud**, que ya está
       * escrita: ver la nota de arriba.
       */
      try {
        const { mensajeSolicitud, avisarPorTelegram } = await import('../alerts/telegram');
        await avisarPorTelegram(
          mensajeSolicitud(
            {
              id: ref.id,
              referencia: reference,
              cliente: name,
              // Ya normalizado por `validateBookingRequest()`: dígitos con
              // prefijo. No se vuelve a tocar.
              telefono: phone,
              coche: [raw['brand'], raw['model']].filter(Boolean).join(' '),
              dias,
              importe: precio.gross,
              /*
               * ⚠️ **Los instantes PEDIDOS, no la ventana guardada.** `ventana`
               * se ensancha a días completos y su fin es **exclusivo** —el día
               * siguiente a medianoche—, así que usarlo aquí anunciaría un día
               * más de alquiler: es el fallo que le costó un día al asistente el
               * 3 de octubre de 2026. Y formateado con `fechaHoraEnZona()`, la
               * única autoridad para una fecha que lee una persona: esta
               * function corre en UTC y un `getHours()` diría una hora menos.
               */
              recogida: fechaHoraEnZona(desde),
              devolucion: fechaHoraEnZona(hasta),
              ...(place ? { lugar: place } : {}),
              ...(note ? { nota: note } : {})
            },
            publicBaseUrl()
          ),
          TELEGRAM_BOT_TOKEN.value(),
          process.env.TELEGRAM_CHAT_ID,
          /*
           * ⚠️ **4 s y no 8, porque hay un visitante esperando.** Esta function
           * tiene un plazo propio de 60 s y antes de contestar ya ha escrito la
           * solicitud, generado el presupuesto en PDF y mandado hasta dos
           * correos: ocho segundos más de una petición colgada podrían pasarse
           * del límite, y entonces quien acaba de pedir que le llamen ve un
           * error de una pre-reserva que **sí** se ha creado — y la manda otra
           * vez. El aviso es el eslabón sacrificable, no al revés.
           */
          4000
        );
      } catch (error) {
        logger.error('No se pudo avisar por Telegram de la solicitud', { id: ref.id, error });
      }

      try {
        await avisarSolicitud(ref.id, solicitud);
      } catch (error) {
        logger.error('No se pudo avisar de la solicitud', { id: ref.id, error });
      }

      /*
       * El presupuesto en PDF, con la misma validez que el precio garantizado.
       *
       * ⚠️ **Se genera AQUÍ y no cuando alguien lo pida.** Un endpoint que
       * generase el PDF a demanda tendría que aceptar la referencia como
       * llave, y esa referencia es corta y se dicta por teléfono: cualquiera
       * probando combinaciones se bajaría presupuestos con el nombre y el
       * teléfono de otro. Generado ahora, el secreto es el id de la carpeta
       * (~95 bits), como en el resto de los enlaces `/d/…`.
       */
      const presupuesto = await presupuestoDeSolicitud({
        nombre: name,
        telefono: phone,
        email,
        coche: raw,
        recogida: desde,
        devolucion: hasta,
        dias,
        precio,
        validoHasta: garantia,
        // El presupuesto imprime el lugar de recogida si se dijo: es el mismo
        // `pickupLocation` que lleva el del operador y el contrato.
        ...(place ? { lugar: place } : {}),
        ...(typeof raw['defaultDepositAmount'] === 'number'
          ? { fianza: raw['defaultDepositAmount'] as number }
          : {}),
      });

      /*
       * ⚠️ **El enlace se guarda en la solicitud.** Así el operador puede
       * reenviar el MISMO papel que recibió el cliente, en vez de hacer otro
       * con otra fecha y otro importe — que es como se acaba discutiendo cuál
       * de los dos vale.
       */
      if (presupuesto) {
        await ref.update({ quoteUrl: presupuesto }).catch((error) => {
          logger.error('No se pudo guardar el enlace del presupuesto', { id: ref.id, error });
        });
      }

      /*
       * ⚠️ **El correo al cliente, solo si lo ha dejado.** Es opcional en el
       * formulario a propósito: lo que hace falta para atender una pre-reserva
       * es el teléfono, y cada campo exigido de más es gente que abandona.
       */
      if (email) {
        try {
          await avisarCliente(
            solicitud,
            { recogida: desde, devolucion: hasta },
            presupuesto ?? '',
            ref.id
          );
          /*
           * ⚠️ **Que el correo salió se GUARDA, y hasta el 9 de noviembre de
           * 2026 no se guardaba.** Era el único correo al cliente que no
           * dejaba rastro, así que el panel no podía distinguir «se le avisó»
           * de «no se le avisó» y la única salida era volver a escribirle. Lo
           * pidió Dorel junto al sobre del contrato, con la misma frase: para
           * no duplicar envíos.
           *
           * ⚠️ **Va DESPUÉS del envío y su fallo no tumba nada**, igual que
           * `quoteUrl` arriba: la solicitud ya existe y el correo ya salió, así
           * que tirar aquí dejaría al visitante viendo un error de una
           * pre-reserva que sí se creó — y volviendo a enviarla.
           *
           * ⚠️ **Un `Date`, no un centinela.** El resto del documento usa
           * `ahora`, que el admin SDK escribe como `Timestamp`; mezclar formas
           * para la misma clase de dato es lo que obligó a que
           * `emailSentOf()` lleve un lector de cinco ramas.
           */
          await ref.update({ clientEmailedAt: new Date() }).catch((error) => {
            logger.error('Correo enviado pero no anotado', { id: ref.id, error });
          });
        } catch (error) {
          logger.error('No se pudo mandar el correo al cliente', { id: ref.id, error });
        }
      }

      res.json({
        reference,
        priceGuaranteedUntil: garantia.toISOString(),
        /** El presupuesto para descargar. `null` si no se pudo generar. */
        quoteUrl: presupuesto,
        /** Para que la pantalla pueda decir «te lo hemos mandado a…». */
        emailed: !!email,
        /**
         * Si en este entorno se puede pagar la señal, y de cuánto es.
         *
         * ⚠️ **Lo tiene que contestar el BACKEND, y no hay alternativa.** La
         * web pública se construye **igual** para los dos entornos —mismo
         * `web/dist`, sin `fileReplacements` ni `.env`—, así que no hay forma
         * de que el bundle sepa si está sirviendo desarrollo o producción. Es
         * exactamente el mismo problema que hizo que la pantalla de firma
         * enseñara el correo de desarrollo a un cliente real (F-33): lo que
         * distingue entorno vive en `functions/.env.<proyecto>` y, si una
         * pantalla lo necesita, **se lo sirve la function**.
         *
         * ⚠️ **Y el id viaja aquí porque es la LLAVE del cobro.** La
         * referencia corta no vale: se dicta por teléfono. Esto se le entrega
         * solo a quien acaba de crear la solicitud, que es su dueño.
         */
        signal: {
          enabled: pagoDeSenalActivo(),
          amount: importeSenal(precio.gross),
          id: ref.id
        },
      });
    } catch (error) {
      logger.error('Fallo creando la solicitud', error);
      fallo(res, 500, 'internal');
    }
  }
);

/**
 * ¿Este entorno deja pagar la señal desde la web?
 *
 * ⚠️ **Bandera propia, y no se cuelga de ninguna de las que ya hay.** Es la
 * lección de `VELTO_INVOICING_ENABLED` y `VELTO_VERIFACTU_ENABLED`, que
 * funcionaron **de casualidad** mientras estuvieron apagadas a la vez y
 * rompieron una pantalla el día que dejaron de ir juntas: cada pregunta se
 * contesta con su propia bandera, aunque hoy coincidan.
 *
 * ⚠️ **Y se compara con `'true'` en vez de mirar si hay algo.** Un
 * `VELTO_WEB_SIGNAL_PAYMENT_ENABLED=false` es una cadena no vacía, así que
 * `!!process.env.X` lo daría por encendido — que es el error que enciende
 * cobros con tarjeta en producción leyendo un fichero que dice que no.
 */
function pagoDeSenalActivo(): boolean {
  return (process.env.VELTO_WEB_SIGNAL_PAYMENT_ENABLED || '').trim().toLowerCase() === 'true';
}

/** Qué código HTTP le corresponde a cada negativa. */
const CODIGO_SIN_SENAL: Record<MotivoSinSenal, number> = {
  disabled: 403,
  'not-found': 404,
  closed: 409,
  expired: 410,
  'no-amount': 409
};

/**
 * Crea el cobro de la señal de una pre-reserva y devuelve dónde pagarlo.
 *
 * Es la pieza que **quita a Dorel del medio**: hasta hoy el cobro lo creaba él
 * desde el panel (`cobrarSenal`) y copiaba el enlace a WhatsApp, así que un
 * cliente decidido a las dos de la mañana esperaba a que alguien se levantara.
 *
 * ⚠️ **El id de la solicitud ES el secreto**, como en los enlaces `/d/…` y en
 * `/pay/:id`. Por eso la referencia corta (`P-4K7M9X`) **no vale como llave**:
 * se dicta por teléfono y se teclea, así que con ella cualquiera probando
 * combinaciones lanzaría cobros a nombre de otro.
 *
 * ⚠️ **Y por eso el id se valida contra el alfabeto URL-safe antes de tocar
 * Firestore.** Aterriza directo en una ruta de documento; es la misma defensa
 * que `resolveDocumentPath()`.
 *
 * ⚠️ **La decisión la toma `puedePagarSenal()`, que es pura y tiene tests.**
 * Aquí solo se lee, se escribe y se traduce a HTTP. Lo que NO se comprueba es
 * la disponibilidad del coche, por decisión expresa de Dorel — el motivo
 * completo está en el docblock de aquella función.
 *
 * ⚠️ **Se escribe en TRANSACCIÓN, y no es ceremonia.** Dos pestañas abiertas,
 * o un doble toque en el móvil, crearían dos cobros de 50 € para la misma
 * señal; el cliente pagaría el enlace que le llegue y el otro se quedaría
 * pendiente para siempre, pidiendo un dinero que ya entró. El `signalPaymentId`
 * se lee **dentro** de la transacción, que es lo único que cierra la ventana.
 */
export const createSignalPayment = onRequest(
  { cors: false },
  async (req: Request, res: Response) => {
    cors(res, 'POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (req.method !== 'POST') { fallo(res, 405, 'method-not-allowed'); return; }

    const id = String((req.body as { id?: unknown })?.id ?? '').trim();
    if (!id || !/^[A-Za-z0-9_-]{6,64}$/.test(id)) { fallo(res, 400, 'bad-id'); return; }

    /**
     * ⚠️ **La bandera se mira ANTES de abrir la transacción, y no es un
     * adorno.** Estaba solo dentro de `puedePagarSenal()`, así que con el pago
     * apagado se leía igualmente el documento de Firestore para después
     * negarse — y esto es un endpoint **público** que en producción solo sabe
     * decir que no: cualquiera podía hacerle gastar una lectura por petición.
     *
     * ⚠️ **Y lo que de verdad lo motivó es que el comentario MENTÍA.** Aquí y
     * en `.env.rentalcar-veltomobility` ponía «contesta 403 sin mirar siquiera
     * la solicitud», y no era cierto. Se vio comprobando producción el 19 de
     * octubre de 2026. La regla de la casa es que un comentario que describe
     * algo que no pasa es peor que no tenerlo: o se corrige la frase, o se
     * corrige el código. Aquí el código era además lo mejorable.
     *
     * ⚠️ **La comprobación de `puedePagarSenal()` SE QUEDA**, con lo que esto
     * es defensa en profundidad y no un traslado. Allí está probada, y es la
     * que sigue siendo la autoridad; ésta solo evita el viaje a Firestore.
     */
    const activo = pagoDeSenalActivo();
    if (!activo) { fallo(res, CODIGO_SIN_SENAL.disabled, 'disabled'); return; }

    try {
      const solicitudRef = firestore().collection(SOLICITUDES).doc(id);

      const salida = await firestore().runTransaction(async (tx) => {
        const snap = await tx.get(solicitudRef);
        const s = (snap.exists ? snap.data() : null) as Record<string, unknown> | null;

        const decision = puedePagarSenal(s, new Date(), activo);
        if (!decision.ok) return { motivo: decision.motivo };

        const reference = String(s?.['reference'] ?? '');
        if (decision.yaCreado) {
          return { paymentId: decision.yaCreado, importe: decision.importe, reference };
        }

        const coche = s?.['vehicleSnapshot'] as { brand?: string; model?: string } | undefined;
        const nombreCoche = `${coche?.brand ?? ''} ${coche?.model ?? ''}`.trim();
        const pagoRef = firestore().collection('payments').doc();
        const ahora = new Date();

        tx.set(pagoRef, {
          /**
           * ⚠️ **Cobro LIBRE, y no puede ser otra cosa.** Aquí todavía no hay
           * reserva: hay un teléfono, un coche elegido y un precio prometido.
           * Un `initial_payment` necesita una reserva a la que pertenecer.
           * Es la misma forma exacta que escribe `cobrarSenal()` en el panel,
           * y eso es lo que permite que `signal-adoption.util.ts` adopte esta
           * señal al convertir sin distinguir de dónde vino.
           */
          isFreePayment: true,
          bookingRequestId: id,
          vehicleId: String(s?.['vehicleId'] ?? ''),
          type: 'free_payment',
          direction: 'income',
          /**
           * ⚠️ **`redsys` y no `manual_card`.** Aquel es el datáfono del
           * mostrador, y confundirlos deja el histórico contando cobros
           * presenciales que nunca ocurrieron.
           */
          method: 'redsys',
          /**
           * ⚠️ **`system` y no `manual`, que es lo que pone el del panel.** Es
           * la única diferencia entre los dos cobros, y dice la verdad: a éste
           * no lo tecleó nadie. Hoy no lo mira ningún filtro; está para que el
           * día que alguien pregunte cuántas señales entraron solas, la
           * respuesta esté en el dato y no haya que deducirla.
           */
          source: 'system',
          status: 'pending',
          /**
           * ⚠️ **Nace con `paidAmount: 0`.** Lo que se crea es la petición de
           * cobro, no el cobro: quien dice que el dinero entró es el webhook.
           */
          amount: decision.importe,
          paidAmount: 0,
          pendingAmount: decision.importe,
          currency: 'EUR',
          /**
           * ⚠️ **El concepto nombra la referencia**, con las mismas palabras
           * que `bookingRequests.signal.concept`. Este cobro vive suelto en la
           * lista de Pagos hasta que se asigne a una reserva; sin la referencia
           * dentro, dentro de una semana es un apunte de 50 € sin dueño.
           */
          concept: `Señal de la pre-reserva ${reference}`,
          /** Lo lee el aviso de Telegram como «el coche». */
          notes: nombreCoche,
          payerName: String(s?.['name'] ?? ''),
          payerPhone: String(s?.['phone'] ?? ''),
          ...(s?.['email'] ? { payerEmail: String(s['email']) } : {}),
          internalReference: `FRE-${Date.now().toString(36).toUpperCase()}-${Math.random()
            .toString(36)
            .substring(2, 6)
            .toUpperCase()}`,
          createdAt: ahora
        });

        /**
         * ⚠️ **No se toca el estado de la solicitud**, igual que hace
         * `attachSignalPayment()` en el panel. Que haya un cobro en marcha no
         * es haber hablado con el cliente: marcarla «contactada» la sacaría de
         * la lista de trabajo pendiente justo cuando hay que estar MÁS
         * pendiente, porque hay dinero en camino.
         */
        tx.update(solicitudRef, { signalPaymentId: pagoRef.id });
        return { paymentId: pagoRef.id, importe: decision.importe, reference };
      });

      if ('motivo' in salida && salida.motivo) {
        fallo(res, CODIGO_SIN_SENAL[salida.motivo], salida.motivo, { id });
        return;
      }

      /**
       * ⚠️ **El pago se hace en la pantalla que YA existe**, la del backoffice
       * (`/pay/:id`), no en una nueva de la web pública. Es la que Dorel ya
       * manda por WhatsApp, la que hace el POST a Redsys —la pasarela solo
       * admite POST— y la que lleva la razón social, el NIF y el enlace a la
       * política de devoluciones que el banco exige. Una segunda pantalla de
       * pago sería un segundo sitio donde arreglar lo mismo.
       */
      const base = publicBaseUrl();
      const salidaOk = salida as { paymentId: string; importe: number; reference: string };
      res.json({
        amount: salidaOk.importe,
        reference: salidaOk.reference,
        payUrl: base ? `${base}/pay/${salidaOk.paymentId}` : ''
      });
    } catch (error) {
      logger.error('Fallo creando el cobro de la señal', { id, error });
      fallo(res, 500, 'internal');
    }
  }
);

/**
 * El correo que avisa de una solicitud nueva.
 *
 * ⚠️ **Lleva dentro todo lo que hace falta para decidir sin abrir nada**: coche,
 * fechas, días, precio y teléfono. Un aviso que obliga a entrar en la
 * aplicación para saber si merece la pena es un aviso que se mira más tarde, y
 * más tarde el cliente ya ha llamado a otro.
 *
 * ⚠️ **Aquí solo se manda; cómo se ve está en `booking-request-email.ts`.**
 *
 * ⚠️ **Y NO es un WhatsApp, aunque sería lo natural.** Mandarlo exigiría la
 * WhatsApp Business Cloud API: un número dedicado que no puede ser el del móvil
 * de la agencia, verificación de empresa con Meta, plantilla aprobada y pago por
 * mensaje —sería una plantilla de utilidad fuera de ventana de servicio—. Lo
 * gratuito es al revés: contestar dentro de las 24 h a quien te escribe. Por eso
 * el WhatsApp va en el otro sentido, desde la ficha del panel con un enlace
 * `wa.me`, que no cuesta nada y sale del número de siempre.
 */
/**
 * El correo que recibe **el cliente** con su pre-reserva.
 *
 * ⚠️ **No sustituye al aviso a la agencia: son dos correos distintos.** Aquel
 * le dice a Dorel que hay alguien esperando; este le dice al cliente qué ha
 * pedido y hasta cuándo le vale el precio. Mezclarlos daría un correo que no
 * sirve del todo a ninguno de los dos.
 *
 * ⚠️ **Y dice LO MISMO que la pantalla.** El coche no queda reservado, lo que
 * se garantiza es el precio, y el plazo es el que devuelve la function. Si el
 * correo lo contara distinto, el cliente se quedaría con la versión que más le
 * conviene — y con razón, porque se la hemos dado por escrito.
 */
async function avisarCliente(
  s: {
    reference: string;
    name: string;
    email: string;
    pickupPlace?: string;
    vehicleSnapshot: { brand: string; model: string };
    quoteSnapshot: { totalDays: number; gross: number };
    priceGuaranteedUntil: Date;
  },
  /*
   * ⚠️ **La recogida y la devolución de VERDAD, no `pickupDate`/`returnDate`.**
   * Aquellos son la **ventana de disponibilidad**: `widenToFullDays()` los
   * ensancha a días completos, así que valen 00:00 y el final es **exclusivo**
   * —el día siguiente—. Imprimiéndolos, el correo del 5 de octubre de 2026 le
   * dijo a un cliente que recogía «a las 00:00» y devolvía **el 26** un coche
   * que devolvía el 25. Son correctos para cruzar contra las reservas y
   * mentira como hora de entrega.
   */
  horas: { recogida: Date; devolucion: Date },
  presupuesto: string,
  /**
   * El id del documento de la solicitud.
   *
   * ⚠️ **Es la llave del cobro, y por eso NO es la referencia.** `P-4K7M9X` se
   * dicta por teléfono y se teclea: con ella como llave, cualquiera probando
   * combinaciones lanzaría cobros a nombre de otro. Éste mide ~95 bits y solo
   * lo recibe quien acaba de crear la solicitud, igual que los enlaces `/d/…`.
   */
  id: string
): Promise<void> {
  const apiKey = RESEND_API_KEY.value();
  if (!apiKey) {
    logger.warn('Cliente sin avisar: RESEND_API_KEY no está configurada', {
      referencia: s.reference,
    });
    return;
  }

  const empresa = companyConfig();
  /*
   * ⚠️ **En la zona del negocio, no en la del proceso.** Aquí había un
   * `getDate()`/`getHours()`, que leen la zona del contenedor —UTC—, mientras
   * el presupuesto en PDF fija `Europe/Madrid`: el mismo alquiler salía con una
   * hora en el correo y otra en el papel adjunto a ese mismo correo.
   */
  const cuando = (d: Date) => fechaHoraEnZona(d);

  const { subject, html, text } = renderBookingRequestClienteEmail({
    nombre: s.name,
    referencia: s.reference,
    coche: `${s.vehicleSnapshot.brand} ${s.vehicleSnapshot.model}`.trim(),
    dias: s.quoteSnapshot.totalDays,
    importe: `${s.quoteSnapshot.gross.toFixed(2).replace('.', ',')} €`,
    recogida: cuando(horas.recogida),
    devolucion: cuando(horas.devolucion),
    ...(s.pickupPlace ? { lugar: s.pickupPlace } : {}),
    garantia: `hasta el ${cuando(s.priceGuaranteedUntil)}`,
    presupuesto,
    /*
     * ⚠️ **Lleva a una página de la web, no a un enlace de pago ya emitido.**
     * Un enlace de pago congela el importe: metido en un correo seguiría
     * cobrando la señal de un presupuesto vencido. Esta página pregunta al
     * backend al pulsar, así que el plazo se comprueba en ese momento —y es
     * `puedePagarSenal()` quien lo decide, en un solo sitio.
     *
     * ⚠️ **Vacío si el entorno no lo ofrece**, y entonces el correo no enseña
     * el botón. Es la misma bandera que mira la pantalla.
     */
    pagarSenal: pagoDeSenalActivo() && webBaseUrl()
      ? `${webBaseUrl()}/pagar-senal?s=${encodeURIComponent(id)}`
      : '',
    importeSenal: `${importeSenal(s.quoteSnapshot.gross).toFixed(2).replace('.', ',')} €`,
    marca: empresa.brandName,
    telefonoEmpresa: empresa.phone,
  });

  const r = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${empresa.brandName} <${empresa.email}>`,
      to: [s.email],
      /*
       * ⚠️ **El `reply-to` es el correo de la empresa**, que es el mismo
       * remitente: así una respuesta del cliente llega a alguien. Sin esto,
       * contestar a un correo transaccional se pierde.
       */
      reply_to: empresa.email,
      subject: asuntoDeCorreo(subject),
      html,
      text,
    }),
    // El más largo de los tres: este correo no tiene respaldo. Ver PLAZO_*.
    signal: AbortSignal.timeout(PLAZO_CORREO_CLIENTE_MS),
  });
  if (!r.ok) {
    throw new Error(`Resend respondió ${r.status}: ${await r.text()}`);
  }
}

async function avisarSolicitud(id: string, s: BookingRequestEmailData): Promise<void> {
  const apiKey = RESEND_API_KEY.value();
  if (!apiKey) {
    logger.warn('Solicitud sin avisar: RESEND_API_KEY no está configurada', { id });
    return;
  }

  const empresa = companyConfig();
  const base = publicBaseUrl();
  const { subject, html, text } = renderBookingRequestEmail(s, {
    brandName: empresa.brandName,
    enlace: base ? `${base}/booking-requests/${id}` : ''
  });

  const r = await fetch(RESEND_API_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${empresa.brandName} <${empresa.email}>`,
      to: [empresa.email],
      subject: asuntoDeCorreo(subject),
      html,
      text
    }),
    // El más corto: el Telegram de esta misma noticia ya salió. Ver PLAZO_*.
    signal: AbortSignal.timeout(PLAZO_AVISO_AGENCIA_MS)
  });
  if (!r.ok) {
    throw new Error(`Resend respondió ${r.status}: ${await r.text()}`);
  }
}

/* ===========================================================================
 * EL FORMULARIO DE CONTACTO
 * ======================================================================== */

/** Las consultas del formulario, separadas de las solicitudes de reserva. */
const CONSULTAS = 'contactRequests';

/**
 * ⚠️ **Más holgado que el de las solicitudes (3 en 30 minutos), y a propósito.**
 * Una solicitud es siempre la misma acción —pedir precio de un coche—, pero por
 * aquí alguien puede escribir, darse cuenta de que se dejó un dato y volver a
 * enviar. Dos de más no llenan una bandeja; cinco seguidos sí son un robot que
 * ha pasado la trampa.
 */
const LIMITE_CONSULTAS = 5;
const LIMITE_CONSULTAS_MINUTOS = 30;

/**
 * «Escríbenos»: el formulario guiado de `/contacto`.
 *
 * ⚠️ **Es el SEGUNDO endpoint público que escribe**, y por eso lleva lo mismo
 * que el primero: topes de longitud, campo trampa y límite por teléfono. Los de
 * lectura no necesitan nada de esto; aquí cualquiera del mundo deja un
 * documento en Firestore.
 *
 * ⚠️ **No crea cliente, ni reserva, ni solicitud de reserva.** Es una consulta:
 * queda un documento y sale un correo. Quien decide si eso se convierte en algo
 * es Dorel, llamando — igual que con las solicitudes de la web, y por la misma
 * razón: un fichero lleno de gente que nunca alquiló es un fichero que hay que
 * justificar ante la AEPD.
 *
 * ⚠️ **Y no se guarda nada que no se haya pedido.** Ni la IP, ni el navegador,
 * ni de qué página venía. Lo que no se guarda no hay que protegerlo, ni
 * declararlo en la política de privacidad, ni borrarlo cuando alguien lo pida.
 */
export const createContactRequest = onRequest(
  /*
   * ⚠️ **El token del bot hay que MONTARLO aquí, y sin esto el aviso no sale
   * sin que nadie se queje**: `avisarPorTelegram()` lo toma por «no
   * configurado», escribe una línea de `info` y devuelve `false`, con el
   * despliegue en verde. Se comprueba en el manifiesto de descubrimiento
   * mirando `secretEnvironmentVariables`, no buscando «TELEGRAM» en
   * `functions:list`.
   */
  { cors: false, secrets: [RESEND_API_KEY, TELEGRAM_BOT_TOKEN] },
  async (req: Request, res: Response) => {
    cors(res, 'POST, OPTIONS');
    if (req.method === 'OPTIONS') { res.status(204).send(''); return; }
    if (req.method !== 'POST') { fallo(res, 405, 'method-not-allowed'); return; }

    const cuerpo = (req.body ?? {}) as ContactInput;

    /**
     * ⚠️ **Al robot se le contesta que sí.** Devolviendo un error aprende a no
     * rellenar el campo escondido y la trampa deja de servir para siempre. La
     * referencia que se lleva no existe en ninguna parte.
     */
    if (contactoAutomatizado(cuerpo)) {
      logger.info('Consulta descartada por el campo trampa');
      res.json({ reference: generateContactReference() });
      return;
    }

    const validado = validateContact(cuerpo);
    if (!validado.ok) { fallo(res, 400, validado.error); return; }
    const campos = validado.fields;

    try {
      /**
       * ⚠️ **Un solo `where` y el resto en memoria**, igual que en las
       * solicitudes y por el mismo motivo: cruzar `phone` con un rango de
       * `createdAt` exige un índice compuesto, y eso ataría un endpoint público
       * a que un índice esté construido. Mientras se crea, la function devuelve
       * 500 y el visitante ve «no hemos podido enviarlo».
       */
      const desdeVentana = Date.now() - LIMITE_CONSULTAS_MINUTOS * 60 * 1000;
      const mismoTelefono = await firestore()
        .collection(CONSULTAS)
        .where('phone', '==', campos.phone)
        .limit(50)
        .get();
      const recientes = mismoTelefono.docs.filter((d) => {
        const cuando = toDate(d.data()['createdAt']);
        return cuando !== null && cuando.getTime() >= desdeVentana;
      });
      if (recientes.length >= LIMITE_CONSULTAS) {
        fallo(res, 429, 'too-many-requests', { phone: campos.phone });
        return;
      }

      const reference = generateContactReference();
      const consulta = {
        reference,
        status: 'new',
        createdAt: new Date(),
        /**
         * ⚠️ **El plazo de borrado se congela AQUÍ, en el propio documento.**
         * Leído al barrer, cambiar la constante movería la caducidad de todo lo
         * que ya existe; guardado, se puede ampliar el de un mensaje concreto
         * sin tocar los demás. Es la misma regla que congela el IVA en
         * `pricingSnapshot` y el plazo en una solicitud de reserva.
         *
         * Y el número está **publicado** en `/privacidad`: si se cambia, se
         * cambia esa página el mismo día.
         */
        keepHours: CONSULTA_HORAS_POR_DEFECTO,
        ...campos
      };

      const ref = await firestore().collection(CONSULTAS).add(consulta);

      /**
       * ⚠️ **El aviso NUNCA tumba la consulta.** Se escribe primero y se avisa
       * después: perder el correo es un problema, perder lo que la persona
       * acaba de escribir es uno mucho mayor. Misma regla que el sellado del
       * contrato, que se guarda sin sellar antes que perder la firma.
       */
      let correoSalio: 'enviado' | 'sin-clave' | 'fallo' = 'fallo';
      try {
        const empresa = companyConfig();
        const { subject, html, text } = renderContactEmail(
          { reference, ...campos },
          { brandName: empresa.brandName }
        );
        correoSalio = await enviarCorreo(subject, html, text);
      } catch (error) {
        logger.error('No se pudo avisar de la consulta', { id: ref.id, error });
      }

      /**
       * ⚠️ **El Telegram va DETRÁS del correo aquí, al revés que en
       * `createBookingRequest`**, y la diferencia tiene motivo: este aviso
       * **dice si el correo salió**, así que no puede salir antes de saberlo.
       *
       * Lo que sostenía el orden en su hermana era lo que iba detrás —el PDF del
       * presupuesto, el correo al cliente, dos escrituras más—, que una petición
       * colgada se llevaba por delante. Aquí detrás del correo solo está el
       * `res.json`, y el documento ya está escrito arriba. Con el plazo de 12 s
       * del correo y 4 s de éste, el peor caso son ~16 s de los 60 del
       * presupuesto.
       *
       * ⚠️ **Y 4 s y no 8**, como en la firma y en la pre-reserva: aquí hay un
       * visitante mirando el formulario. El aviso es el eslabón sacrificable.
       *
       * ⚠️ **Nada de contestar primero y avisar después**: el contenedor puede
       * congelarse en cuanto se responde, así que un `void` sin `await` es lo
       * que hace que el aviso no llegue, sin un error en ninguna parte.
       */
      try {
        const { mensajeContacto, avisarPorTelegram } = await import('../alerts/telegram');
        await avisarPorTelegram(
          mensajeContacto({
            referencia: reference,
            motivo: MOTIVO_ROTULO[campos.motivo],
            nombre: campos.name,
            telefono: campos.phone,
            ...(campos.email ? { correo: campos.email } : {}),
            filas: filasDeContacto(campos),
            ...(campos.mensaje ? { mensaje: campos.mensaje } : {}),
            correoSalio
          }),
          TELEGRAM_BOT_TOKEN.value(),
          process.env.TELEGRAM_CHAT_ID,
          4000
        );
      } catch (error) {
        logger.error('No se pudo avisar por Telegram de la consulta', { id: ref.id, error });
      }

      res.json({ reference });
    } catch (error) {
      logger.error('Fallo creando la consulta', error);
      fallo(res, 500, 'internal');
    }
  }
);

/**
 * Manda un correo a la propia empresa.
 *
 * ⚠️ **El remitente y el destinatario son el mismo**, que es lo que hace que
 * Resend lo acepte: solo admite remitentes de un dominio verificado. Si el
 * dominio de `companyConfig().email` no lo está, esto falla con un 403 que
 * **no dice «dominio sin verificar»** — dice «Error al enviar el email (403)».
 */
/*
 * ⚠️ **Devuelve qué pasó, y eso NO es cosmética.** La falta de clave sale por un
 * `return` y no por una excepción, así que «no saltó el `catch`» nunca
 * significó «el correo salió»: con un `Promise<void>`, el aviso de Telegram
 * diría «correo enviado» justo el día que el secret no esté montado — la clase
 * de frase falsa que este proyecto persigue.
 */
async function enviarCorreo(
  subject: string,
  html: string,
  text: string
): Promise<'enviado' | 'sin-clave'> {
  const apiKey = RESEND_API_KEY.value();
  if (!apiKey) {
    logger.warn('Consulta sin avisar: RESEND_API_KEY no está configurada');
    return 'sin-clave';
  }
  const empresa = companyConfig();
  const r = await fetch(RESEND_API_URL, {
    method: 'POST',
    // Doce segundos: aquí el correo es el único aviso que existe, porque el
    // formulario de contacto no manda Telegram. Ver PLAZO_*.
    signal: AbortSignal.timeout(PLAZO_CONTACTO_MS),
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: `${empresa.brandName} <${empresa.email}>`,
      to: [empresa.email],
      subject: asuntoDeCorreo(subject),
      html,
      text
    })
  });
  if (!r.ok) {
    throw new Error(`Resend respondió ${r.status}: ${await r.text()}`);
  }
  return 'enviado';
}

/**
 * Las filas propias de la rama elegida, ya rotuladas, para el aviso de Telegram.
 *
 * ⚠️ **Los rótulos salen de `contact-core.ts`, que es donde viven con el
 * validador.** Es el mismo contenido que las filas del correo
 * (`contact-email.ts`), en el mismo orden y con las mismas palabras: son dos
 * renderizados del mismo hecho y tienen que decir lo mismo. Lo que no se puede
 * es duplicar la tabla de enumerados — la que se olvide de actualizar es la que
 * acabará mintiendo.
 */
function filasDeContacto(c: ContactFields): string[] {
  const filas: string[] = [];
  if (c.motivo === 'alquilar') {
    if (c.duracion) filas.push(`Cuánto tiempo: ${DURACION_ROTULO[c.duracion]}`);
    if (c.queCoche) filas.push(`Qué coche busca: ${c.queCoche}`);
    if (c.domicilio) {
      filas.push(`Lo quiere a domicilio: ${c.lugar || 'sí, sin decir dónde'}`);
    }
  }
  if (c.motivo === 'poner-en-alquiler') {
    if (c.coche) filas.push(`Su coche: ${c.coche}${c.anio ? `, del ${c.anio}` : ''}`);
    if (c.poblacion) filas.push(`Dónde está: ${c.poblacion}`);
    if (c.parado) filas.push(`Lleva parado: ${c.parado}`);
  }
  return filas;
}
