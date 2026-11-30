/**
 * El correo de las 9:00 con lo que hay que hacer mañana.
 *
 * (Decía «el correo de la tarde», que es de cuando salía a las 20:00: la línea
 * que más se lee era la única que seguía contando la versión anterior.)
 *
 * ⚠️ **Existe porque el panel solo avisa si alguien entra.** Las tarjetas de
 * «próximos a vencer» y «firma pendiente» ya están, y son correctas — pero un
 * aviso que solo existe cuando abres la aplicación no avisa de nada el día que
 * no la abres, que es justo el día en que hace falta.
 *
 * ⚠️ **Sale a las 9:00 y cuenta lo de MAÑANA**, no lo de hoy. Decisión de Dorel
 * del 10 de septiembre de 2026, corrigiendo una primera versión que lo mandaba a
 * las 20:00: *«20:00 es muy tarde y si hay que hacer cosas antes no me da
 * tiempo»*. Y es el criterio bueno — lo que hace falta no es enterarse pronto,
 * es tener **jornada por delante** para resolverlo: si mañana a las nueve hay
 * una entrega sin contrato firmado, a las 20:00 de hoy ya no se puede llamar al
 * cliente ni pasar por ningún sitio. A las 9:00, queda el día entero.
 */

import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { CONSULTA_HORAS_POR_DEFECTO } from '../public/contact-core';
import * as logger from 'firebase-functions/logger';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { defineSecret } from 'firebase-functions/params';
import { firestore, storageBucket } from '../admin-guard';
import { quoteValidityDays } from '../settings';
// ⚠️ El `toDate()` de la web pública, que devuelve null ante una fecha ilegible
// en vez de la de hoy. Aquí eso es lo correcto: una solicitud con la fecha rota
// no se borra sola, se queda para que alguien la mire.
import { toDate } from '../public/core';
import { companyConfig } from '../company-config';
import {
  asuntoDe,
  caeEnElRango,
  diaDeReferencia,
  entraEnElResumen,
  ESTADOS_CON_MOVIMIENTO,
  horaEn,
  mereceEnvio,
  rangoManana,
  type MovimientoReserva,
  type Resumen,
  type SolicitudSinContestar,
  type VencimientoVehiculo
} from './daily-digest';
import { renderDigestEmail } from './digest-email';
import { avisosDelSistema, type AvisoSistema } from './system-alerts';
// ⚠️ `verifactu-client` se carga al mirar el certificado, no al arrancar: trae
// `node-forge` (34 ms, 42 módulos). Ver la nota de `sendVerifactuRecords.ts`.
import { verifactuEnabled, verifactuEndpoint } from '../invoices/verifactu';
import type { Remision } from '../invoices/verifactu-submission';
import { asuntoDeCorreo } from '../entorno';

const RESEND_API_KEY = defineSecret('RESEND_API_KEY');
/**
 * El certificado de la FNMT, aquí solo para mirarle la fecha de caducidad.
 *
 * ⚠️ **Un secret hay que DECLARARLO en la function que lo usa**, no basta con
 * que exista en Secret Manager: si no aparece aquí, `process.env` sale
 * `undefined` y el código se va por la rama del «no está configurado», en
 * silencio y con el despliegue en verde.
 */
const VELTO_SIGNING_CERT = defineSecret('VELTO_SIGNING_CERT');
const VELTO_SIGNING_CERT_PASSWORD = defineSecret('VELTO_SIGNING_CERT_PASSWORD');
const RESEND_API_URL = 'https://api.resend.com/emails';

/**
 * Cuánto se espera a Resend en el envío programado de las 9:00, donde no espera
 * nadie. La vista previa pasa el suyo, más corto. Ver `enviarResumen()`.
 */
const PLAZO_RESUMEN_MS = 30_000;

/** El de la vista previa: ahí hay un operador mirando la pantalla. */
const PLAZO_VISTA_PREVIA_MS = 15_000;

/** A cuántos días vista se avisa de una ITV o un mantenimiento. */
const VENCIMIENTO_DIAS = 30;

/** Fecha de Firestore → `Date`, venga como venga. */
function aFecha(valor: unknown): Date | null {
  if (!valor) return null;
  const v = valor as { toDate?: () => Date; seconds?: number };
  if (typeof v.toDate === 'function') return v.toDate();
  if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
  const d = new Date(valor as string);
  return isNaN(d.getTime()) ? null : d;
}

function etiquetaVehiculo(snap: Record<string, unknown> | undefined): string {
  if (!snap) return '—';
  const partes = [snap['brand'], snap['model']].filter(Boolean).join(' ');
  const matricula = snap['plateNumber'];
  return matricula ? `${partes} · ${matricula}` : partes || '—';
}

/**
 * Lo que no sale de ninguna reserva: el certificado y la remisión a la AEAT.
 *
 * ⚠️ **Solo tiene sentido donde se remite.** En un entorno con
 * `VELTO_VERIFACTU_ENABLED=false` no hay nada que remitir y el certificado no se
 * usa para nada, así que avisar de su caducidad sería mandar a resolver un
 * problema que no existe. Hoy eso es producción, hasta el 1 de enero.
 *
 * ⚠️ **Y nunca tumba el correo.** Si la comprobación del certificado falla —la
 * red, un secret sin poner, un `.p12` que no abre— se registra y se sigue: el
 * resumen de mañana tiene que salir igual. Perder el aviso del certificado es un
 * problema; perder las entregas del día siguiente, uno peor.
 */
export async function construirAvisos(
  p12Base64?: string,
  passphrase?: string
): Promise<AvisoSistema[]> {
  if (!verifactuEnabled()) return [];

  const db = firestore();
  let remisiones: Remision[] = [];
  try {
    const snap = await db.collection('verifactuSubmissions').get();
    remisiones = snap.docs.map((d) => d.data() as Remision);
  } catch (e) {
    logger.error('Resumen diario: no se pudo leer verifactuSubmissions', e);
  }

  let dias: number | undefined;
  try {
    const { certificadoDesdeSecreto, probarConexion } = await import(
      '../invoices/verifactu-client'
    );
    const certificado = certificadoDesdeSecreto(p12Base64, passphrase);
    const prueba = await probarConexion(verifactuEndpoint(), certificado);
    dias = prueba.diasParaCaducar;
  } catch (e) {
    logger.error('Resumen diario: no se pudo leer el certificado', e);
  }

  return avisosDelSistema(dias, remisiones);
}

/**
 * Reúne lo de mañana.
 *
 * Exportada para poder dispararla a mano desde el callable de prueba: un correo
 * que solo se puede ver esperando a las ocho de la tarde no se puede depurar.
 */
export async function construirResumen(
  ahora = new Date(),
  avisos: AvisoSistema[] = []
): Promise<Resumen> {
  const db = firestore();
  const { desde, hasta, etiqueta } = rangoManana(ahora);

  /**
   * ⚠️ **Una sola lectura, acotada por ESTADO, y los dos rangos filtrados en
   * memoria.** Aquí había dos consultas con una desigualdad sobre
   * `pickupDateTime` y `returnDateTime`, y **no devolvían nunca nada**: esas
   * fechas se guardan como un mapa `{ seconds, nanoseconds }` y Firestore no
   * compara un mapa con un timestamp. O sea que este correo llevaba desde el 10
   * de septiembre de 2026 saliendo sin una sola entrega ni devolución, y los
   * días en que no había vencimientos ni solicitudes **no salía siquiera** —
   * `mereceEnvio()` no tenía nada que contar. El motivo entero, en
   * `caeEnElRango()`.
   *
   * Lo que se acota en la consulta es el estado, que sí es una cadena; así no
   * hay que leer la colección entera todos los días. El precio conocido: lo que
   * nadie cierra se queda dentro de `ESTADOS_CON_MOVIMIENTO` y se lee cada vez.
   */
  const conMovimientoSnap = await db
    .collection('reservations')
    .where('reservationStatus', 'in', [...ESTADOS_CON_MOVIMIENTO])
    .get();

  const entregas: MovimientoReserva[] = [];
  const devoluciones: MovimientoReserva[] = [];

  for (const doc of conMovimientoSnap.docs) {
    const r = doc.data();
    /**
     * ⚠️ **`reservationStatus`, no `status`.** El filtro de aquí preguntaba por
     * `status`, que no existe en el documento: comparaba contra `undefined` y
     * por tanto **no filtraba nada**. No se notó porque el fallo de las fechas
     * llegaba antes y no había nada que filtrar.
     */
    const estado = r['reservationStatus'];
    const cliente = r['clientSnapshot'] as Record<string, unknown> | undefined;

    const comun = {
      reservationId: doc.id,
      cliente: String(cliente?.['fullName'] ?? '—'),
      telefono: cliente?.['phone'] as string | undefined,
      vehiculo: etiquetaVehiculo(r['vehicleSnapshot'] as Record<string, unknown>)
    };

    // Una cancelada no se entrega, y una ya entregada tampoco vuelve a serlo.
    if (
      (estado === 'reserved' || estado === 'confirmed') &&
      caeEnElRango(r['pickupDateTime'], { desde, hasta })
    ) {
      const cuando = aFecha(r['pickupDateTime']);
      entregas.push({
        ...comun,
        hora: cuando ? horaEn(cuando) : '—',
        /**
         * ⚠️ **Va DENTRO de la entrega, no en una lista aparte.** Duplicar la
         * misma reserva en dos bloques hace que se lean los dos por encima; el
         * aviso sirve donde está el dato que hay que mirar.
         */
        contratoSinFirmar: r['contractStatus'] !== 'signed'
      });
    }

    // Todavía sin entregar: su devolución no es cosa de mañana.
    if (
      (estado === 'delivered' || estado === 'returned') &&
      caeEnElRango(r['returnDateTime'], { desde, hasta })
    ) {
      const cuando = aFecha(r['returnDateTime']);
      devoluciones.push({ ...comun, hora: cuando ? horaEn(cuando) : '—' });
    }
  }

  /**
   * Los vencimientos de la flota: ITV, seguro, revisiones.
   *
   * ⚠️ **Se ordenan en memoria.** `nextDueDate` es opcional, y un `orderBy`
   * sobre un campo opcional deja fuera a los documentos que no lo tienen sin
   * avisar — es lo que hizo desaparecer una reparación de la ficha de un coche
   * (M-40).
   */
  const mantenimientoSnap = await db
    .collection('vehicleMaintenance')
    .where('status', 'in', ['pending', 'scheduled', 'overdue'])
    .get();

  const limite = new Date(hasta.getTime() + VENCIMIENTO_DIAS * 86_400_000);
  const vencimientos: VencimientoVehiculo[] = [];
  for (const doc of mantenimientoSnap.docs) {
    const m = doc.data();
    const cuando = aFecha(m['nextDueDate']);
    if (!cuando || cuando > limite) continue;
    /*
     * ⚠️ **Y no basta con estar dentro de la ventana: hay que tocar HOY.** Sin
     * esto, un vencimiento a 30 días salía en treinta correos seguidos, y la
     * sección se convertía en ruido que se salta — justo el día que urge
     * incluido. Ver `entraEnElResumen()`.
     */
    const dias = Math.round((cuando.getTime() - ahora.getTime()) / 86_400_000);
    if (!entraEnElResumen(dias, VENCIMIENTO_DIAS)) continue;
    vencimientos.push({
      vehiculo: etiquetaVehiculo(m['vehicleSnapshot'] as Record<string, unknown>),
      concepto: String(m['title'] || m['type'] || '—'),
      // ⚠️ Con `2-digit`: el formato por defecto de `es-ES` da «11/9/2026» y la
      // cabecera del correo dice «11/09/2026». Dos formatos de fecha en el
      // mismo correo se leen como un error, aunque digan lo mismo.
      fecha: new Intl.DateTimeFormat('es-ES', {
        timeZone: 'Europe/Madrid',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
      }).format(cuando),
      diasRestantes: Math.round((cuando.getTime() - ahora.getTime()) / 86_400_000),
      /**
       * ⚠️ **Copia FIEL de `BLOCKING_MAINTENANCE_TYPES`** (la app,
       * `vehicle-availability.util.ts`), que es quien de verdad impide alquilar.
       * Si allí se añade un concepto, aquí también — o el correo volverá a
       * decir lo contrario que la aplicación.
       */
      bloquea: m['type'] === 'itv' || m['type'] === 'insurance'
    });
  }
  vencimientos.sort((a, b) => a.diasRestantes - b.diasRestantes);

  /**
   * Las solicitudes que nadie ha contestado.
   *
   * ⚠️ **Entran en el resumen porque ahora se BORRAN**, y un borrado sin aviso
   * convierte una posible venta en una pérdida silenciosa. Con 72 horas de
   * plazo, una solicitud sale en tres resúmenes antes de desaparecer: eso es lo
   * que hace que borrarlas sea razonable.
   *
   * ⚠️ **Y se ordenan por lo que les QUEDA, no por cuándo llegaron.** Lo que
   * hay que llamar hoy es lo que se va mañana, no lo más reciente.
   */
  const solicitudesSnap = await db
    .collection('bookingRequests')
    .where('status', '==', 'new')
    .get();

  const sinContestar: SolicitudSinContestar[] = [];
  for (const doc of solicitudesSnap.docs) {
    const s = doc.data();
    const creada = aFecha(s['createdAt']);
    if (!creada) continue;
    const horasRestantes = Math.round(
      HORAS_SIN_CONTESTAR - (ahora.getTime() - creada.getTime()) / 3_600_000
    );
    const v = (s['vehicleSnapshot'] ?? {}) as Record<string, unknown>;
    sinContestar.push({
      referencia: String(s['reference'] || '—'),
      cliente: String(s['name'] || '—'),
      telefono: String(s['phone'] || '—'),
      coche: `${v['brand'] ?? ''} ${v['model'] ?? ''}`.trim() || '—',
      horasRestantes
    });
  }
  sinContestar.sort((a, b) => a.horasRestantes - b.horasRestantes);

  entregas.sort((a, b) => a.hora.localeCompare(b.hora));
  devoluciones.sort((a, b) => a.hora.localeCompare(b.hora));

  return {
    fecha: etiqueta,
    entregas,
    devoluciones,
    vencimientos,
    sinContestar,
    sinFirmar: entregas.filter((e) => e.contratoSinFirmar).length,
    avisos
  };
}

/**
 * Manda el correo si hay algo que contar. Devuelve qué hizo y por qué.
 *
 * ⚠️ **El plazo es PARÁMETRO y no constante, y eso lo obliga el segundo
 * llamador.** Este mismo cuerpo lo comparten el `onSchedule` de las 9:00
 * —donde no espera nadie— y la vista previa, que es un `onCall` con un operador
 * mirando. Con un valor fijo de 30 segundos, la vista previa se quedaría medio
 * minuto colgada para enseñarle el fallo de un correo que probablemente salió.
 * Es la misma forma que `avisarPorTelegram()`.
 */
export async function enviarResumen(
  apiKey: string | undefined,
  ahora = new Date(),
  cert?: { p12Base64?: string; passphrase?: string },
  plazoMs = PLAZO_RESUMEN_MS
): Promise<{ enviado: boolean; motivo?: string; asunto?: string; resumen: Resumen }> {
  const avisos = await construirAvisos(cert?.p12Base64, cert?.passphrase);
  const resumen = await construirResumen(ahora, avisos);

  if (!mereceEnvio(resumen)) {
    // No es un fallo: es que mañana no hay nada. Ver `mereceEnvio()`.
    return { enviado: false, motivo: 'sin novedades', resumen };
  }
  if (!apiKey) {
    logger.error('Resumen diario: falta RESEND_API_KEY');
    return { enviado: false, motivo: 'sin RESEND_API_KEY', resumen };
  }

  const company = companyConfig();
  const asunto = asuntoDe(resumen, company.brandName);
  const { html, text } = renderDigestEmail(resumen, company);

  const res = await fetch(RESEND_API_URL, {
    method: 'POST',
    /**
     * ⚠️ **Con plazo, y no vale el «nadie espera, da igual».** Es cierto que a
     * las nueve de la mañana no hay nadie delante, pero la **limpieza de datos
     * personales vencidos** corre detrás de este bloque y fuera de su `try`:
     * un `fetch` colgado se come los 60 segundos de la function y ese día no se
     * borra nada de lo que tocaba borrar —con un plazo publicado en
     * `/privacidad` diciendo que se borra—. Eso es lo que convierte un correo
     * lento en un incumplimiento, y es el motivo de que esto tenga plazo.
     */
    signal: AbortSignal.timeout(plazoMs),
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      // ⚠️ Resend solo acepta remitentes de un dominio verificado, y el correo
      // de la empresa cambia con el entorno: sale del `.env`, no del código.
      from: company.email,
      to: [company.email],
      subject: asuntoDeCorreo(asunto),
      html,
      text
    })
  });

  if (!res.ok) {
    const body = await res.text();
    logger.error('Resumen diario: Resend rechazó el envío', { status: res.status, body });
    return { enviado: false, motivo: `resend ${res.status}`, asunto, resumen };
  }

  logger.info('Resumen diario enviado', {
    asunto,
    entregas: resumen.entregas.length,
    devoluciones: resumen.devoluciones.length,
    sinFirmar: resumen.sinFirmar,
    vencimientos: resumen.vencimientos.length
  });
  return { enviado: true, asunto, resumen };
}

/**
 * A las 9:00 de Madrid, todos los días, con lo del día siguiente.
 *
 * ⚠️ **`timeZone` no es decorativo.** Sin ella la programación es UTC y el
 * correo saldría a las 10:00 o a las 11:00 según la época del año, corriéndose
 * solo dos veces al año sin que nadie tocara nada.
 */
export const sendDailyDigest = onSchedule(
  {
    schedule: '0 9 * * *',
    timeZone: 'Europe/Madrid',
    secrets: [RESEND_API_KEY, VELTO_SIGNING_CERT, VELTO_SIGNING_CERT_PASSWORD]
  },
  async () => {
    try {
      await enviarResumen(RESEND_API_KEY.value(), new Date(), {
        // ⚠️ Se leen DENTRO del handler. En el módulo se evaluarían antes de que
        // el runtime resuelva los secrets, y saldrían vacíos (F-12).
        p12Base64: VELTO_SIGNING_CERT.value(),
        passphrase: VELTO_SIGNING_CERT_PASSWORD.value()
      });
    } catch (err) {
      // Que falle una tarde no puede tumbar la siguiente.
      logger.error('Resumen diario: falló', { err });
    }

    /**
     * ⚠️ **La limpieza va AQUÍ y no en una function programada propia**, y era
     * una decisión de coste: un `onSchedule` más es un trabajo más de Cloud
     * Scheduler, y el plan da tres gratis **por cuenta de facturación** para
     * los dos proyectos. Sigue siendo razonable tenerla colgada de esta, que ya
     * corre a las nueve, pero el argumento de que así «no se activa Scheduler
     * en producción» era **falso**: esta function ya es programada y está
     * desplegada allí desde el 10 de septiembre de 2026, así que Scheduler
     * llevaba activo en los dos proyectos desde entonces.
     *
     * Hoy hay tres programadas —este resumen, el recordatorio de devolución de
     * las 10:00 y el barrido de la AEAT, que solo está en desarrollo—, o sea
     * dos trabajos en producción y tres en desarrollo.
     *
     * Va **fuera del `try` del resumen**: que falle el correo no puede dejar
     * datos personales sin borrar, ni al revés.
     *
     * ⚠️ **Y va DESPUÉS, que desde el 5 de octubre de 2026 no es indiferente.**
     * El resumen nombra las solicitudes sin contestar con lo que les queda, y
     * con 72 horas de plazo y un correo al día eso son **tres** avisos antes de
     * que el barrido se las lleve. Barriendo primero, la última —la que sale
     * como «ÚLTIMO DÍA»— desaparecería antes de que el correo la nombrara, y el
     * aviso que justifica el borrado se perdería justo en la vuelta que
     * importa. Los dos bloques parecen independientes y no lo son del todo.
     */
    try {
      const borradas = await limpiarSolicitudesCaducadas(new Date());
      if (borradas) logger.info('Solicitudes caducadas borradas', { borradas });
    } catch (err) {
      logger.error('No se pudieron limpiar las solicitudes', { err });
    }

    /*
     * ⚠️ **En su propio `try`, no dentro del de arriba.** Si el barrido de las
     * solicitudes fallara, el de las consultas tiene que correr igualmente: lo
     * contrario dejaría datos personales sin borrar **y** con un plazo
     * publicado en `/privacidad` diciendo que se borran. Es la misma razón por
     * la que la limpieza entera va fuera del `try` del resumen.
     */
    try {
      const borradas = await limpiarConsultasCaducadas(new Date());
      if (borradas) logger.info('Consultas de contacto borradas', { borradas });
    } catch (err) {
      logger.error('No se pudieron limpiar las consultas', { err });
    }

    /*
     * ⚠️ **El tercer barrido, y el único que toca STORAGE** (M-62). Va al final
     * y en su propio `try` por lo mismo que los otros dos: lo que borra son
     * datos personales —el nombre de una persona y su precio, dentro de un PDF
     * que vivía indefinidamente— y un fallo aquí no puede dejar los otros sin
     * correr, ni al revés.
     *
     * ⚠️ **Y es el más lento de los tres**, porque lista objetos y los borra de
     * uno en uno. Por eso va detrás del correo y de los dos barridos de
     * Firestore: si algún día se come el presupuesto de la function, lo que se
     * queda sin hacer es esto —que se vuelve a intentar mañana sin consecuencia
     * ninguna— y no el aviso de las nueve ni el borrado de datos personales con
     * un plazo publicado en `/privacidad`.
     */
    try {
      const borrados = await limpiarPresupuestosCaducados(new Date());
      if (borrados) logger.info('Presupuestos caducados borrados', { borrados });
    } catch (err) {
      logger.error('No se pudieron limpiar los presupuestos', { err });
    }
  }
);

/**
 * Los cuatro estados que el barrido puede borrar — o sea, todos.
 *
 * ⚠️ **`new` entró el 5 de octubre de 2026, y hasta ese día la regla era la
 * contraria.** Aquí ponía que lo que sigue en `new` no se borra nunca: una
 * solicitud sin atender es trabajo pendiente, y la que entra un viernes a las
 * 23:40 no puede desaparecer el sábado sin que se distinga «no escribió nadie»
 * de «se me pasaron tres». Decisión de Dorel ese día: se borran igual a las 72
 * h. Lo que hace que el argumento viejo ya no aplique son **dos** cosas, y las
 * dos tienen que seguir siendo ciertas: el plazo es más largo que el de las
 * atendidas (72 h frente a 24) y el resumen de las 9:00 las **nombra** cada
 * mañana con lo que les queda. Quitando cualquiera de las dos, esto vuelve a
 * ser un borrado silencioso de trabajo pendiente.
 *
 * ⚠️ **La lista se queda aunque hoy estén los cuatro estados.** Es lo que hace
 * que un estado nuevo —uno que signifique «en negociación», por ejemplo— no
 * empiece a borrarse solo por existir: entrar aquí hay que escribirlo.
 *
 * ⚠️ **El plazo de las atendidas se lee de la PROPIA solicitud** (`keepHours`),
 * congelado al crearla, no de Ajustes. Cambiar el ajuste no puede mover la
 * caducidad de las que ya existen: es la misma regla que congela el IVA en
 * `pricingSnapshot`. El de las sin contestar es una constante — ver
 * `HORAS_SIN_CONTESTAR`.
 */
export const ESTADOS_BORRABLES = ['new', 'contacted', 'discarded', 'converted'] as const;

/**
 * Lo que se espera a una solicitud que **nadie ha contestado**, antes de
 * borrarla.
 *
 * ⚠️ **Hasta el 5 de octubre de 2026 no se borraban NUNCA.** El argumento era
 * bueno —una solicitud sin atender es trabajo pendiente, y perderla es perder
 * un alquiler— y se quedaba corto por el otro lado: lo que no se contesta nunca
 * acaba siendo un nombre y un teléfono de alguien guardados para siempre, y la
 * política de privacidad no lo cubría. Decisión de Dorel ese día: 72 horas.
 *
 * ⚠️ **Y 72 h son TRES avisos antes de borrar**, no uno. El resumen de las 9:00
 * las lista cada mañana, así que una solicitud sin contestar sale en tres
 * correos antes de desaparecer. Eso es lo que hace que borrarlas sea razonable
 * y no una pérdida silenciosa: con 24 h habría casos de llegar un viernes por
 * la noche y no verse nunca.
 *
 * ⚠️ **Es una constante y no un ajuste, a propósito.** Un plazo de borrado de
 * datos personales editable desde una pantalla es un número que se puede bajar
 * a 1 por error y llevarse el trabajo de la semana; cambiarlo aquí pide un
 * despliegue, que es exactamente la fricción que conviene. El de las atendidas
 * sí es ajuste porque va **congelado en cada solicitud** al crearla, así que
 * tocarlo no afecta a las que ya existen; esto se lee al barrer y sí las
 * afectaría a todas.
 */
export const HORAS_SIN_CONTESTAR = 72;

/**
 * ¿Se puede borrar ya esta solicitud?
 *
 * ⚠️ **Pura y aparte, como `blockingMaintenance()`.** Esto decide un borrado
 * definitivo de datos personales, corre una vez al día sin nadie delante y no
 * tenía **ni un test**: lo único que impedía que se llevara trabajo pendiente
 * era un `where` que nadie comprobaba. Con la regla fuera de la consulta se
 * puede probar sin Firestore, que es la única forma de cubrir los casos raros.
 *
 * ⚠️ **En la duda NO se borra.** Sin fecha desde la que contar, o con un
 * `keepHours` ilegible, se conserva: un dato de más se puede borrar mañana, y
 * uno borrado no vuelve.
 *
 * ⚠️ **Y mientras el precio siga PROMETIDO, tampoco.** Este es el fallo que
 * encontró la revisión del 29 de septiembre de 2026 y que costaría un alquiler:
 * el botón «Ampliar 24 h» alarga lo que se le dice al cliente —«te mantengo el
 * precio hasta el jueves»— y **no alargaba el registro que sostiene esa
 * promesa**. Con los plazos por defecto, una solicitud contactada el lunes y
 * ampliada hasta el jueves se borraba el miércoles: el cliente llamaba dentro
 * de su plazo citando la referencia y aquí no había nada. Los dos plazos son
 * ajustes independientes —`bookingRequestPriceHours` llega a 720 h y
 * `bookingRequestKeepHours` baja a 1—, así que no basta con que «suelan»
 * cuadrar: la aplicación no puede borrar aquello a lo que ella misma sigue
 * comprometida.
 */
export function solicitudCaducada(d: Record<string, unknown>, ahora: Date): boolean {
  /**
   * ⚠️ **Las sin contestar cuentan desde que LLEGARON, no desde que se
   * atendieron**, que es lo obvio en cuanto se dice: no las ha atendido nadie.
   * Y con su propio plazo, que es más largo — ver `HORAS_SIN_CONTESTAR`.
   */
  const sinContestar = d['status'] === 'new';

  const desde = sinContestar
    ? toDate(d['createdAt'])
    : toDate(d['handledAt']) || toDate(d['createdAt']);
  if (!desde) return false;

  const horas = sinContestar ? HORAS_SIN_CONTESTAR : Number(d['keepHours']);
  if (!isFinite(horas) || horas <= 0) return false;
  if (ahora.getTime() - desde.getTime() < horas * 60 * 60 * 1000) return false;

  const garantia = toDate(d['priceGuaranteedUntil']);
  if (garantia && garantia.getTime() > ahora.getTime()) return false;

  return true;
}

/**
 * Borra las solicitudes de la web que ya cumplieron su plazo.
 *
 * ⚠️ **Se llamaba `limpiarSolicitudesAtendidas` y el nombre pasó a mentir** el
 * día que `new` entró en `ESTADOS_BORRABLES`: desde entonces también se lleva
 * las que no ha atendido nadie, que son justo las que más duele perder. Un
 * nombre que dice menos de lo que la función hace es el que deja a alguien
 * tranquilo al leer la llamada.
 */
export async function limpiarSolicitudesCaducadas(ahora: Date): Promise<number> {
  const db = firestore();
  const snap = await db
    .collection('bookingRequests')
    .where('status', 'in', [...ESTADOS_BORRABLES])
    .get();

  let borradas = 0;
  let lote = db.batch();
  let enLote = 0;

  for (const doc of snap.docs) {
    if (!solicitudCaducada(doc.data(), ahora)) continue;

    lote.delete(doc.ref);
    borradas++;
    // Un `writeBatch` admite 500 operaciones.
    if (++enLote === 400) {
      await lote.commit();
      lote = db.batch();
      enLote = 0;
    }
  }
  if (enLote) await lote.commit();
  return borradas;
}

/**
 * ¿Se puede borrar ya este mensaje de contacto?
 *
 * ⚠️ **Al revés que una solicitud de reserva, aquí SÍ se borra por antigüedad
 * a secas**, sin mirar el estado. Y es deliberado: una solicitud sin atender es
 * trabajo pendiente y perderla es perder un alquiler, pero de un mensaje de
 * contacto **ya salió un correo** en el instante en que se envió — Dorel lo
 * tiene en su bandeja, y él mismo dijo que si hace falta más tiempo se queda
 * con el correo. Lo que se borra aquí es la copia, no el original.
 *
 * ⚠️ **El plazo se lee del PROPIO mensaje** (`keepHours`), congelado al
 * crearlo, no de una constante leída al barrer. Es lo que permite ampliarlo
 * para uno concreto sin mover los demás, y la misma regla que congela el IVA en
 * `pricingSnapshot`: cambiar el ajuste no puede mover lo que ya existe.
 *
 * ⚠️ **Y en la duda NO se borra.** Sin fecha desde la que contar, o con un
 * `keepHours` ilegible, se conserva: un dato de más se puede borrar mañana, y
 * uno borrado no vuelve.
 */
export function consultaCaducada(d: Record<string, unknown>, ahora: Date): boolean {
  const creada = toDate(d['createdAt']);
  if (!creada) return false;

  const horas = Number(d['keepHours'] ?? CONSULTA_HORAS_POR_DEFECTO);
  if (!isFinite(horas) || horas <= 0) return false;

  return ahora.getTime() - creada.getTime() >= horas * 60 * 60 * 1000;
}

/**
 * Borra los mensajes de contacto que ya han cumplido su plazo.
 *
 * ⚠️ **Sin esto, la política de privacidad sería falsa desde el primer día.**
 * El barrido de arriba mira SOLO `bookingRequests`; una colección nueva no la
 * limpia nadie, y eso no falla en ninguna parte — simplemente los datos se
 * quedan ahí para siempre.
 *
 * ⚠️ **Corre una vez al día, a las nueve**, así que entre que se cumplen las 24
 * horas y el mensaje desaparece pueden pasar unas horas más. La página de
 * privacidad lo dice con esas palabras: publicar «24 horas» a secas sería
 * publicar algo que no se cumple exactamente.
 */
export async function limpiarConsultasCaducadas(ahora: Date): Promise<number> {
  const db = firestore();
  // Sin `where`: son pocos documentos por definición —se borran a diario— y
  // filtrar por fecha en la consulta exigiría un índice que ataría el barrido a
  // que esté construido. Es la misma decisión que el límite por teléfono.
  const snap = await db.collection('contactRequests').get();

  let borradas = 0;
  let lote = db.batch();
  let enLote = 0;

  for (const doc of snap.docs) {
    if (!consultaCaducada(doc.data(), ahora)) continue;

    lote.delete(doc.ref);
    borradas++;
    if (++enLote === 400) {
      await lote.commit();
      lote = db.batch();
      enLote = 0;
    }
  }
  if (enLote) await lote.commit();
  return borradas;
}

/**
 * Cuántos días se guarda el PDF de un presupuesto antes de borrarlo.
 *
 * ⚠️ **No es un número a ojo: tiene suelo, techo y un caso que lo fija dentro
 * del rango.**
 *
 * - **SUELO: la validez que el propio papel declara.** El presupuesto imprime
 *   «Válido hasta» con su fecha, así que borrarlo antes sería retirar una oferta
 *   que la aplicación sigue haciendo. Es la lección que ya costó un alquiler en
 *   `solicitudCaducada()`: *la aplicación no puede borrar aquello a lo que ella
 *   misma sigue comprometida*. Por eso el plazo real es el **mayor** de los dos
 *   —ver `diasDeGuardaDePresupuesto()`—: `quoteValidityDays` se puede subir
 *   hasta 365 desde Ajustes.
 * - **TECHO: más allá de 90 días no queda valor y sí responsabilidad.** El
 *   precio ha cambiado, el coche puede estar vendido, y lo que queda es el
 *   nombre de una persona y su precio en un PDF que nadie va a mirar. Las
 *   solicitudes de la web ya borran nombre y teléfono a las 24-72 horas:
 *   conservar el mismo dato tres años en un papel contradice ese criterio.
 * - **EL CLIENTE QUE VUELVE TARDE es el que fija el número.** A 7 días —la
 *   validez a secas— quien llama a los diez citando su presupuesto se encuentra
 *   un enlace muerto y el operador no tiene nada que reenviar, porque **el PDF
 *   es la única constancia que existe**: `generateQuotePdf` no escribe nada en
 *   Firestore. A 90 cabe la temporada: quien pregunta en junio para agosto sigue
 *   teniendo su papel.
 */
const DIAS_GUARDA_PRESUPUESTO = 90;

/**
 * El plazo de verdad: el mayor entre los 90 días y lo que el papel promete.
 *
 * ⚠️ **Y en la duda, el plazo largo.** Una validez ilegible no puede acortar la
 * guarda: un PDF de más se borra mañana, uno borrado no vuelve.
 */
export function diasDeGuardaDePresupuesto(validezDias: unknown): number {
  const validez = Number(validezDias);
  if (!isFinite(validez) || validez <= 0) return DIAS_GUARDA_PRESUPUESTO;
  return Math.max(DIAS_GUARDA_PRESUPUESTO, Math.ceil(validez));
}

/**
 * ¿Se puede borrar ya este PDF de presupuesto?
 *
 * ⚠️ **Puro y aparte, como `solicitudCaducada()` y por el mismo motivo**: esto
 * decide un borrado definitivo, corre una vez al día sin nadie delante y lo que
 * se lleva es la única constancia de un precio que se le ofreció a una persona.
 *
 * ⚠️ **En la duda NO se borra.** Sin fecha de creación legible —el metadato
 * `timeCreated` del objeto— se conserva.
 */
export function presupuestoCaducado(
  timeCreated: unknown,
  ahora: Date,
  dias = DIAS_GUARDA_PRESUPUESTO,
  /**
   * La fecha que ese papel imprime como «Válido hasta», si la lleva guardada en
   * sus metadatos (`uploadPdf`, desde el 30 de noviembre de 2026).
   *
   * ⚠️ **Mientras siga vigente NO se borra, pase el plazo que pase**, y es la
   * mitad que faltaba del suelo: el plazo general se calcula con el ajuste de
   * **hoy**, pero el papel promete con la validez que había el día que se
   * generó. Subir la validez a 180 en temporada, mandar un presupuesto y
   * devolverla a 15 después hacía que ese papel se borrase a los 90 días con su
   * «Válido hasta» tres meses en el futuro — justo lo que el suelo existe para
   * impedir. Aditivo: lo que no lo lleve se rige por el plazo general.
   */
  validoHasta?: unknown
): boolean {
  const creado = typeof timeCreated === 'string' ? new Date(timeCreated) : null;
  if (!creado || isNaN(creado.getTime())) return false;
  if (!isFinite(dias) || dias <= 0) return false;
  if (ahora.getTime() - creado.getTime() < dias * 24 * 60 * 60 * 1000) return false;

  const vigenteHasta = typeof validoHasta === 'string' ? new Date(validoHasta) : null;
  if (vigenteHasta && !isNaN(vigenteHasta.getTime()) && vigenteHasta.getTime() > ahora.getTime()) {
    return false;
  }
  return true;
}

/**
 * Borra los PDF de presupuesto que ya cumplieron su plazo (M-62).
 *
 * ⚠️ **`quotes/` es el ÚNICO prefijo de Storage que se puede borrar por
 * fecha**, y conviene saber por qué, porque el vecindario es delicado: en el
 * mismo bucket viven `contracts/` —cuyo `delete` deniegan las reglas incluso al
 * administrador— y las **fotografías** de los partes de inspección, que son la
 * prueba que sostiene un cargo por daños. Un presupuesto, en cambio, no
 * persiste nada por diseño: no hay documento de Firestore que lo nombre, su
 * enlace `/d/q…` es el único secreto y el papel se autodeclara caducado.
 *
 * ⚠️ **Por eso el prefijo va con la BARRA.** `quotes` a secas casaría también
 * con un hipotético `quotes-archivo/`, y aquí un prefijo de más no es un
 * fichero de más: es un fichero borrado.
 *
 * ⚠️ **Y se borra POR GENERACIÓN, que es lo que lo hace de verdad.** Los dos
 * buckets tienen el **versionado encendido** —medido el 30 de noviembre de
 * 2026— y en un bucket con versiones, borrar el objeto vivo **no borra nada**:
 * lo pasa a versión no actual, y como no hay ninguna regla de ciclo de vida,
 * esa copia se quedaría ahí para siempre. O sea que el barrido habría hecho
 * desaparecer el enlace del cliente y **no** el dato, que es la mitad que M-62
 * pide. Pidiendo `versions: true` cada generación se borra con su número y se
 * va de verdad; el borrado reversible del bucket la conserva 30 días más, que
 * es la red de siempre y es igual para todo lo demás.
 *
 * ⚠️ **Se eligió una function y no una regla de ciclo de vida del bucket**, que
 * sería gratis y la ejecutaría Google, por un motivo que no es de gusto: una
 * regla de bucket **no puede leer `quoteValidityDays`**. Solo sabe de edad en
 * días, así que tendría el plazo grabado fuera del repositorio mientras Ajustes
 * puede subir la validez a 365 desde una pantalla, y el suelo dejaría de
 * cumplirse sin que nada avisara. Y hay un segundo motivo: una regla que borra
 * no tiene test, ni tipo, ni despliegue que proteste, no deja rastro en ningún
 * log del proyecto y vive fuera de cualquier revisión — con `contracts/` en el
 * mismo bucket, un `matchesPrefix` mal escrito se descubriría cuando un cliente
 * escanease el QR de su contrato.
 *
 * ⚠️ **No estrena ningún trabajo de Cloud Scheduler**: cuelga del resumen de
 * las 9:00, como los otros dos barridos y por la misma razón de coste.
 */
export async function limpiarPresupuestosCaducados(
  ahora: Date,
  opciones: { ensayo?: boolean } = {}
): Promise<number> {
  const dias = diasDeGuardaDePresupuesto(await quoteValidityDays());
  const [ficheros] = await storageBucket()
    .bucket()
    .getFiles({ prefix: 'quotes/', versions: true });

  let borrados = 0;
  for (const fichero of ficheros) {
    const propios = fichero.metadata?.metadata as Record<string, unknown> | undefined;
    if (!presupuestoCaducado(fichero.metadata?.timeCreated, ahora, dias, propios?.validoHasta)) {
      continue;
    }
    /*
     * ⚠️ **El ensayo existe para poder EJECUTAR esto antes de que borre algo**,
     * y no es un lujo: el presupuesto más viejo de producción tiene 68 días, así
     * que con 90 de guarda este barrido no se lleva nada hasta finales de
     * diciembre. Escrito hoy y estrenado dentro de un mes, sería justo el patrón
     * de fallo que más se repite en este proyecto —código que nadie recorrió— y
     * el día que por fin corra, lo que haga es borrar ficheros.
     *
     * Con `ensayo` cuenta y no toca nada, así que la vista previa puede
     * contestar «cuántos se llevaría hoy» y, con su parámetro `fecha`, «cuántos
     * se llevaría el 1 de marzo». Es la misma idea que hizo visible que el
     * resumen llevaba dos meses saliendo sin entregas.
     */
    if (opciones.ensayo) {
      borrados++;
      continue;
    }
    /*
     * Uno a uno: Storage no tiene borrado por lotes, y son pocos por definición
     * —medidos el 30 de noviembre de 2026: 7 objetos en producción y 39 en
     * desarrollo—.
     *
     * ⚠️ **Y cada uno con su `try`, que es la regla de `deleteFolder()`: «un
     * fichero que se resista no aborta el borrado, solo se registra».** Sin
     * esto, un solo fallo que no sea un 404 —`ignoreNotFound` solo tapa ése—
     * saldría del bucle y dejaría sin borrar **todo lo que viniera detrás**; y
     * como el listado llega en orden de nombre, mañana volvería a tropezar con
     * el mismo fichero en el mismo sitio y los de después no se borrarían
     * nunca. Un objeto que se resiste es un dato personal que se queda, y
     * dejaría de haber forma de enterarse.
     */
    try {
      await fichero.delete({ ignoreNotFound: true });
      borrados++;
    } catch (err) {
      logger.warn('No se pudo borrar un presupuesto caducado', {
        objeto: fichero.name,
        generacion: fichero.generation,
        err
      });
    }
  }
  return borrados;
}

/**
 * Ver el resumen ahora, sin esperar a las ocho.
 *
 * ⚠️ **Con `enviar: true` manda el correo de verdad.** Sirve para comprobar lo
 * que no se puede leer en un log: cómo se ve en el móvil. Por defecto solo
 * devuelve lo que habría mandado.
 *
 * ⚠️ **Y `fecha` («haz como si hoy fuera este día») es lo que permitió ver que
 * las entregas y las devoluciones llevaban dos meses saliendo vacías.** Sin
 * ella, comprobar este correo exige que mañana haya movimiento de verdad, o
 * cambiarle la fecha a una reserva para provocarlo. Ver `diaDeReferencia()`.
 */
export const previewDailyDigest = onCall(
  { secrets: [RESEND_API_KEY, VELTO_SIGNING_CERT, VELTO_SIGNING_CERT_PASSWORD] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'invoices.errors.unauthenticated');
    }
    // ⚠️ La vista previa monta los mismos secrets que el envío de verdad. Si no,
    // enseñaría un correo sin el aviso del certificado y el primero con aviso
    // sería el que sale solo a las nueve, que es el que no se puede ensayar.
    const cert = {
      p12Base64: VELTO_SIGNING_CERT.value(),
      passphrase: VELTO_SIGNING_CERT_PASSWORD.value()
    };
    const datos = (request.data ?? {}) as { enviar?: boolean; fecha?: string };

    let ahora = new Date();
    if (datos.fecha) {
      const referencia = diaDeReferencia(datos.fecha);
      if (!referencia) {
        throw new HttpsError('invalid-argument', 'La fecha tiene que ser un YYYY-MM-DD real.');
      }
      ahora = referencia;
    }

    const enviar = datos.enviar === true;
    if (!enviar) {
      const avisos = await construirAvisos(cert.p12Base64, cert.passphrase);
      const resumen = await construirResumen(ahora, avisos);
      const company = companyConfig();
      /*
       * ⚠️ **Cuántos presupuestos se llevaría el barrido, SIN llevárselos.** De
       * los tres barridos que cuelgan de las nueve es el único que toca ficheros
       * y el único que no se puede comprobar después mirando una colección: un
       * PDF borrado no deja documento. Con `fecha` se puede además preguntar por
       * un día futuro, que es lo que permite ejecutarlo de verdad hoy — con 90
       * días de guarda y el presupuesto más viejo a 68, lo que contesta ahora
       * mismo es cero.
       *
       * Los otros dos no se informan a propósito: lo que harían se ve en
       * `bookingRequests` y en `contactRequests` sin tener que preguntar.
       */
      return {
        enviado: false,
        motivo: mereceEnvio(resumen) ? 'solo vista previa' : 'sin novedades',
        presupuestosQueSeBorrarian: await limpiarPresupuestosCaducados(ahora, { ensayo: true }),
        /*
         * ⚠️ **Por `asuntoDeCorreo()`, igual que el envío de verdad.** Sin él,
         * la vista previa enseñaba el asunto SIN el «(DEV)» que el correo sí
         * lleva: una vista previa que no coincide con lo que sale es peor que
         * no tenerla, porque es justo donde uno va a comprobarlo.
         */
        asunto: mereceEnvio(resumen)
          ? asuntoDeCorreo(asuntoDe(resumen, company.brandName))
          : undefined,
        resumen
      };
    }
    // Plazo más corto que el de las 9:00: aquí hay alguien esperando. Ver
    // `enviarResumen()`.
    return enviarResumen(RESEND_API_KEY.value(), ahora, cert, PLAZO_VISTA_PREVIA_MS);
  }
);
