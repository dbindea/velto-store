/**
 * i18n audit for velto-store.
 *
 * The es/en/ro JSON files are the single source of truth. This script only
 * reads them and reports; it never writes. Run it with `npm run i18n:audit`.
 *
 * It replaces an earlier four-script pipeline (used.js -> filter.js ->
 * build-schema.js -> build-translations.js) that kept a second, hand-written
 * copy of the key tree in build-schema.js and regenerated the JSON files from
 * it. The two copies drifted, and because the old audit filtered BOTH the used
 * keys and the present keys through the same module allow-list, any key with an
 * unlisted prefix vanished from both sides and could never be reported missing.
 * It reported a clean bill of health while the UI showed raw keys.
 *
 * What is checked:
 *
 *   1. MISSING   — a key referenced from src/app that no locale file defines.
 *                  At runtime TranslateService returns the key itself, so the
 *                  user sees `vehicles.status.rented` on screen.
 *   2. ORPHAN    — a key defined in es.json that nothing references.
 *   3. PARITY    — es.json is the reference. en/ro must have exactly the same
 *                  key set, otherwise those users fall back to the raw key
 *                  (there is no Spanish fallback in TranslateService).
 *   4. UNTRANSLATED — en/ro values byte-identical to Spanish. Reported as a
 *                  warning only: "Premium", "SUV" and "Mini" are legitimately
 *                  identical across the three languages.
 *
 * Exit code is 1 when 1, 2 or 3 fail, so CI can gate on it.
 */

const fs = require('fs');
const path = require('path');

const I18N_DIR = __dirname;
const APP_DIR = path.resolve(__dirname, '../../app');
const LOCALES = ['es', 'en', 'ro'];
const REFERENCE = 'es';

/**
 * Los ficheros donde puede haber una clave i18n.
 *
 * ⚠️ **Los `.spec.ts` quedan fuera, y no es por rapidez.** Un test no le enseña
 * texto a nadie, así que sus literales no son claves — pero tienen su forma.
 * `storage-name.util.spec.ts` usa `'a.jpg'` y `'a.pdf'` como nombres de fichero
 * de prueba, y el auditor los reclamó como claves que faltaban en los tres
 * idiomas. Traducirlos habría sido absurdo, y silenciarlos a mano es un parche
 * que hay que repetir con el siguiente test.
 */
function* walk(dir) {
  for (const entry of fs.readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (fs.statSync(full).isDirectory()) yield* walk(full);
    else if (/\.(ts|html)$/.test(entry) && !/\.spec\.ts$/.test(entry)) yield full;
  }
}

function flatten(obj, prefix = '') {
  const out = {};
  for (const key of Object.keys(obj || {})) {
    const full = prefix ? `${prefix}.${key}` : key;
    const value = obj[key];
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(out, flatten(value, full));
    } else {
      out[full] = value;
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Collect the keys the app actually references.
// ---------------------------------------------------------------------------

// `'x.y' | translate` in templates.
const RE_PIPE = /['"]([^'"]+)['"]\s*\|\s*translate/g;
// `translateService.translate('x.y')` in components.
const RE_SERVICE = /\.translate\(\s*['"]([^'"]+)['"]/g;
// Values of the *_LABELS maps, which hold keys rather than display text.
const RE_LABEL_VALUE = /:\s*'([a-z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)+)'/g;
// Prefixes built at runtime, e.g. `'clients.trustLevel.' + level`.
const RE_DYNAMIC_PREFIX = /['"]([a-z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)*\.)['"]\s*\+/g;
// Same idea via template literal: `reservations.timeline.${key}`.
const RE_DYNAMIC_TEMPLATE = /`([a-z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)*\.)\$\{/g;
// Any dotted string literal. Deliberately loose.
const RE_ANY_LITERAL = /['"]([a-z][a-zA-Z0-9_]*(?:\.[a-zA-Z0-9_]+)+)['"]/g;

// Two sets on purpose, because the two questions need opposite biases:
//
//   `referenced`  — only patterns that are certainly i18n keys. Used for the
//                   MISSING check, where a false positive would fail the build
//                   over something that was never a key.
//   `anyLiteral`  — every dotted literal in the codebase. Used for the ORPHAN
//                   check, where a false negative would delete a key that IS
//                   used through a call shape we did not anticipate, such as
//                   `deny('workflow.cancelled')` in reservation-workflow.util.
const referenced = new Set();
const anyLiteral = new Set();
const dynamicPrefixes = new Set();

for (const file of walk(APP_DIR)) {
  const text = fs.readFileSync(file, 'utf8');
  let m;
  while ((m = RE_PIPE.exec(text))) referenced.add(m[1]);
  while ((m = RE_SERVICE.exec(text))) referenced.add(m[1]);
  while ((m = RE_LABEL_VALUE.exec(text))) referenced.add(m[1]);
  while ((m = RE_DYNAMIC_PREFIX.exec(text))) dynamicPrefixes.add(m[1]);
  while ((m = RE_DYNAMIC_TEMPLATE.exec(text))) dynamicPrefixes.add(m[1]);
  while ((m = RE_ANY_LITERAL.exec(text))) anyLiteral.add(m[1]);
}

/**
 * Expected leaves for every composed key, e.g. `'reservations.steps.' + step`.
 *
 * A composed key cannot be matched literally, so without this registry the
 * audit can only tell that the PREFIX is used — never that the leaves exist.
 * That blind spot is why the four wizard step labels and the ten timeline
 * milestones shipped missing while the audit reported a clean run.
 *
 * The value lists mirror the TypeScript unions that feed each site. When one of
 * those unions gains a member, add it here too; the check below fails on any
 * prefix found in the code that is not registered, so a new composed key cannot
 * be introduced without declaring its leaves.
 */
const DYNAMIC_KEY_SETS = {
  // theme.service.ts › Theme. Cuatro paletas: la clara, la oscura y dos
  // intermedias. El oscuro se volvió casi negro al adoptar la rampa del design
  // system y cansaba la vista en jornada completa, así que se abrió la
  // elección en vez de retocarlo y dejar a medias a quien lo prefiera.
  'settings.themes.': ['light', 'dark', 'forest', 'ocean'],
  // reservation.model.ts › ReservationStatus
  'reservations.status.': ['reserved', 'confirmed', 'delivered', 'returned', 'closed', 'cancelled'],
  // booking-requests.component.ts › Filtro. Son los cuatro estados de
  // BookingRequestStatus más los dos agregados de la pantalla: `open` —lo que
  // sigue sin cerrar, que es como se abre— y `all`.
  'bookingRequests.filters.': [
    'open',
    'new',
    'contacted',
    'converted',
    'discarded',
    'all'
  ],
  // reservation-create.component.ts › Step
  'reservations.steps.': ['dates', 'vehicle', 'client', 'summary'],
  // calendar.component.ts › dayRole(): qué pasa ese día con la reserva. La
  // plantilla compone 'calendar.dayRole.' + dayRole(r).
  'calendar.dayRole.': ['pickup', 'return', 'ongoing'],
  // payment.model.ts › PaymentStatus. Lo compone la ficha de una solicitud de
  // la web para pintar el estado del cobro de la señal.
  //
  // ⚠️ **Los SEIS, no los dos que se ven el primer día.** Si un día aparece un
  // `refunded` y su clave no existe, el operador lee «payments.status.refunded»
  // en crudo — `translate()` devuelve la clave cuando no la encuentra y no hay
  // respaldo a español.
  'payments.status.': ['pending', 'paid', 'partial', 'failed', 'cancelled', 'refunded'],
  // payment-groups.util.ts › PaymentGroupKey. Los bloques en los que la ficha
  // de la reserva reparte sus filas de cobro; `groupLabel()` compone la clave.
  'reservations.money.groups.': ['rental', 'services', 'extras', 'deposit', 'other'],
  // reservation-edit.util.ts › EditableField. Son los nombres con los que la
  // nota interna dice qué se cambió: «Reserva modificada: precio, señal».
  'reservations.edit.fields.': [
    'client',
    'pickupDateTime',
    'returnDateTime',
    'locations',
    'agreedPrice',
    'vatExempt',
    'deliveryFees',
    'depositAmount',
    'initialPaymentAmount',
    'additionalDrivers'
  ],
  // reservation-workflow.util.ts › TimelineStepKey
  'reservations.timeline.': [
    'reservationCreated',
    'initialPaymentPaid',
    'contractGenerated',
    'contractSigned',
    'remainingPaymentPaid',
    'depositPaid',
    'pickupCompleted',
    'returnCompleted',
    'depositSettled',
    'reservationClosed'
  ],
  // reservation-workflow.util.ts › EXCEPTIONABLE_ACTIONS
  //
  // Los pasos que se pueden saltar con una excepción documentada. La ficha de
  // la reserva los pinta con `'workflow.' + action`, así que sus hojas no se
  // pueden encontrar buscando el literal.
  'workflow.': [
    'generateContract',
    'generateSigningLink',
    'startPickup',
    'startReturn',
    'closeReservation'
  ],
  // client.model.ts › ClientDocumentType
  'clients.documentTypes.': ['dni', 'nie', 'passport', 'other'],
  // client.model.ts › ClientTrustLevel
  'clients.trustLevel.': ['new', 'known', 'regular', 'risk', 'blocked'],
  // vehicle-maintenance.model.ts › MaintenanceType
  'maintenance.type.': [
    'oilChange',
    'tires',
    'itv',
    'insurance',
    'generalRevision',
    'brakes',
    'battery',
    'breakdown',
    'cleaning',
    'other'
  ],
  // events.util.ts › EventSource. La plantilla los pinta con
  // `'events.sources.' + e.source`, así que sus hojas no se pueden encontrar
  // buscando el literal.
  'events.sources.': ['pickup', 'return', 'maintenance', 'invoiceDeadline', 'reminder'],
  // events.util.ts › EVENT_HORIZONS. Los tres plazos que ofrece la pantalla:
  // hoy, una semana y un mes.
  'events.horizons.': ['0', '7', '30'],
  // analytics.util.ts › MethodFamily. El donut de Informes las pinta con
  // `reports.methods.${s.family}`. Son familias y no `PaymentMethod` a secas:
  // tarjeta, TPV físico y cobro manual con tarjeta son el mismo medio para
  // quien mira el reparto de cobros.
  'reports.methods.': ['card', 'transfer', 'bizum', 'cash', 'other'],
  // verifactu-submission.ts › EstadoRemision, menos `aceptado`: la lista de la
  // pantalla es la de pendientes, y una aceptada ya no lo está.
  'settings.verifactu.state.': ['pendiente', 'error', 'rechazado'],
  // sendVerifactuRecords.ts › ResumenEnvio['resultado']
  'settings.verifactu.result.': ['disabled', 'waiting', 'blocked', 'empty', 'sent']
};

// A key under a dynamic prefix counts as referenced: the leaf is only known at
// runtime, so it cannot be matched literally.
const coveredByPrefix = (key) => [...dynamicPrefixes].some((p) => key.startsWith(p));

// ---------------------------------------------------------------------------
// Load locales and report.
// ---------------------------------------------------------------------------

const flat = {};
for (const locale of LOCALES) {
  flat[locale] = flatten(JSON.parse(fs.readFileSync(path.join(I18N_DIR, `${locale}.json`), 'utf8')));
}

let failed = false;
const list = (items, limit = 30) =>
  items
    .slice(0, limit)
    .map((k) => `      - ${k}`)
    .join('\n') + (items.length > limit ? `\n      … y ${items.length - limit} más` : '');

console.log(`Claves referenciadas desde src/app: ${referenced.size}`);
console.log(`Prefijos dinámicos: ${[...dynamicPrefixes].sort().join(', ') || '(ninguno)'}\n`);

// 1. Missing
for (const locale of LOCALES) {
  const missing = [...referenced].filter((k) => !(k in flat[locale])).sort();
  if (missing.length) {
    failed = true;
    console.log(`  ✗ ${locale}.json — ${missing.length} claves FALTAN (el usuario verá la clave en crudo)`);
    console.log(list(missing));
  } else {
    console.log(`  ✓ ${locale}.json — no falta ninguna clave referenciada`);
  }
}

// 1 bis. Claves usadas por una vía que los patrones de arriba no reconocen.
//
// ⚠️ **Este hueco dejó pasar una clave que salía en crudo en pantalla.** El
// diálogo de confirmación pinta `text(request.confirmLabel || 'common.accept')`,
// que no es `| translate`, ni `.translate(...)`, ni un mapa `*_LABELS`: los tres
// patrones que alimentan `referenced`. Como `common.accept` no existía en ningún
// idioma, el botón de aceptar mostraba **el identificador**, y la auditoría daba
// el visto bueno. Solo se vio pulsando un botón.
//
// La regla es estrecha a propósito para no romper el build con falsos
// positivos: se comprueba **únicamente** lo que empieza por un espacio de
// nombres que existe de verdad en `es.json` —`common.`, `invoices.`, `events.`…—.
// Un literal como `reservation-workflow.util` no empieza por ninguno y no se
// mira; uno que empieza por `common.` es una clave con casi total seguridad.
const NAMESPACES = new Set(Object.keys(JSON.parse(
  fs.readFileSync(path.join(I18N_DIR, 'es.json'), 'utf8')
)));

const conNamespace = [...anyLiteral].filter((k) => {
  const raiz = k.split('.')[0];
  if (!NAMESPACES.has(raiz)) return false;
  // Los prefijos compuestos tienen su propia comprobación más abajo.
  return !coveredByPrefix(k);
});

const inventadas = conNamespace.filter((k) => !(k in flat['es'])).sort();
if (inventadas.length) {
  failed = true;
  console.log(
    `\n  ✗ Claves usadas en el código que NO existen en es.json (${inventadas.length})`
  );
  console.log(list(inventadas));
  console.log(`      El usuario vería el identificador en crudo: no hay respaldo a español.`);
}

// 1b. Composed keys: every registered prefix must have every leaf, in every
//     locale. And every prefix found in the code must be registered.
console.log('');
const unregistered = [...dynamicPrefixes].filter((p) => !(p in DYNAMIC_KEY_SETS)).sort();
if (unregistered.length) {
  failed = true;
  console.log(`  ✗ Prefijos compuestos SIN REGISTRAR en DYNAMIC_KEY_SETS (audit.js):`);
  console.log(list(unregistered));
  console.log(`      Declara sus valores posibles o el auditor no puede verificar sus hojas.`);
}

let composedOk = true;
for (const [prefix, values] of Object.entries(DYNAMIC_KEY_SETS)) {
  for (const locale of LOCALES) {
    const missing = values.filter((v) => !(prefix + v in flat[locale])).sort();
    if (missing.length) {
      failed = true;
      composedOk = false;
      console.log(`  ✗ ${locale}.json — ${prefix}* sin hojas: ${missing.join(', ')}`);
    }
  }
}
if (composedOk && !unregistered.length) {
  const total = Object.values(DYNAMIC_KEY_SETS).reduce((n, v) => n + v.length, 0);
  console.log(`  ✓ claves compuestas — ${total} hojas presentes en los tres idiomas`);
}

// 2. Orphans (against the reference locale)
/**
 * Claves que **emite una Cloud Function**, no una plantilla.
 *
 * ⚠️ **No son huérfanas aunque no aparezcan en `src/app`.** El backend lanza el
 * error con la clave dentro del mensaje y el componente la pinta tal cual —
 * `notifications.error(clave)`—, así que el texto sí llega al operador aunque
 * aquí no haya ningún literal que buscar. Borrarlas por «no usadas» dejaría a
 * quien devuelve un cobro leyendo `payments.refund.errors.rejected` en crudo,
 * justo en el momento en que algo ha salido mal con dinero.
 *
 * Al añadir una clave de error a una function, va aquí. El fichero que la emite
 * queda anotado al lado para poder comprobarlo.
 */
const DESDE_LAS_FUNCTIONS = [
  // functions/src/redsys-refund.ts
  'payments.refund.errors.unauthorized',
  'payments.refund.errors.notConfigured',
  'payments.refund.errors.rejected',
  // functions/src/contracts/generateContractPdf.ts
  'contracts.errors.alreadySigned',
  'contracts.errors.supersedeReasonRequired',
  // Al sustituir un contrato firmado hay que COPIAR sus tres ficheros antes de
  // pisarlos (M-65). Si la copia falla se aborta sin escribir nada, y el
  // mensaje tiene que decir justo eso —«no se ha cambiado nada»—: sin él, el
  // operador se queda sin saber si el contrato firmado sigue entero.
  'contracts.errors.archiveFailed',
  // functions/src/contracts/sendSignedContractEmail.ts — Resend sin contestar
  // dentro del plazo. ⚠️ No puede decir «no se pudo enviar»: abortar no deshace
  // el envío, así que el correo puede haber salido. Diciendo que falló, el
  // operador vuelve a pulsar y el cliente recibe su contrato dos veces.
  'contracts.errors.emailUnconfirmed',
  // Sin DNI no hay contrato: el PDF imprime la línea del documento **solo si
  // existe**, así que un cliente sin él producía un contrato que identificaba
  // al arrendatario solo por su nombre, en silencio. Se comprueba en la
  // function —después de enriquecer con la ficha viva, para que completarla
  // desbloquee— y no solo en la pantalla.
  'contracts.errors.clientDocumentMissing',
  // functions/src/public/publishVehiclePhoto.ts — publicar una foto en la web.
  // Las seis salen de la function porque la comprobación que las produce solo
  // se puede hacer allí: que el origen esté dentro de la carpeta de ESE coche,
  // y que `sharp` sepa leer la imagen. Un HEIC de iPhone no se recodifica, y
  // publicarlo tal cual sacaría a internet su EXIF con las coordenadas GPS.
  'vehicles.errors.publishBadVehicle',
  'vehicles.errors.publishBadSource',
  'vehicles.errors.publishSourceMissing',
  'vehicles.errors.publishTooLarge',
  'vehicles.errors.publishTooMany',
  'vehicles.errors.publishUnreadable',
  // functions/src/redsys.ts — la guarda de `problemaParaCobrar()`, que decide
  // si se entrega un formulario de cobro. Son tres motivos distintos a
  // propósito: «ya está cobrado» no es lo mismo que «está anulado» ni que «no
  // queda nada que cobrar», y el operador tiene que poder distinguirlos sin
  // llamar a nadie.
  'payments.errors.alreadyPaid',
  'payments.errors.chargeCancelled',
  'payments.errors.nothingDue'
];

const orphans = Object.keys(flat[REFERENCE])
  .filter(
    (k) => !anyLiteral.has(k) && !coveredByPrefix(k) && !DESDE_LAS_FUNCTIONS.includes(k)
  )
  .sort();
if (orphans.length) {
  failed = true;
  console.log(`\n  ✗ ${REFERENCE}.json — ${orphans.length} claves HUÉRFANAS (definidas pero sin usar)`);
  console.log(list(orphans));
} else {
  console.log(`\n  ✓ ${REFERENCE}.json — sin claves huérfanas`);
}

// 3. Parity against the reference locale
const referenceKeys = new Set(Object.keys(flat[REFERENCE]));
for (const locale of LOCALES.filter((l) => l !== REFERENCE)) {
  const localeKeys = new Set(Object.keys(flat[locale]));
  const missing = [...referenceKeys].filter((k) => !localeKeys.has(k)).sort();
  const extra = [...localeKeys].filter((k) => !referenceKeys.has(k)).sort();
  if (missing.length || extra.length) {
    failed = true;
    console.log(`\n  ✗ ${locale}.json — desalineado con ${REFERENCE}.json: faltan ${missing.length}, sobran ${extra.length}`);
    if (missing.length) console.log(list(missing));
    if (extra.length) console.log(list(extra));
  } else {
    console.log(`  ✓ ${locale}.json — misma estructura que ${REFERENCE}.json`);
  }
}

// 3b. Placeholder values: a leaf whose value IS its own key. TranslateService
//     finds it and returns it, so the raw key is rendered on screen with no
//     error anywhere — `contracts.sign.highlightsTitle` shipped like this and
//     was only caught by looking at the signing page.
for (const locale of LOCALES) {
  const selfReferential = Object.keys(flat[locale])
    .filter((k) => flat[locale][k] === k)
    .sort();
  if (selfReferential.length) {
    failed = true;
    console.log(`\n  ✗ ${locale}.json — ${selfReferential.length} valores son su propia clave (marcador sin traducir)`);
    console.log(list(selfReferential));
  }
}

// 4. Untranslated values (warning only)
console.log('');
for (const locale of LOCALES.filter((l) => l !== REFERENCE)) {
  const same = Object.keys(flat[locale]).filter(
    (k) =>
      k in flat[REFERENCE] &&
      typeof flat[locale][k] === 'string' &&
      flat[locale][k] === flat[REFERENCE][k] &&
      flat[REFERENCE][k].length > 3
  );
  console.log(`  · ${locale}.json — ${same.length} valores idénticos al español (revisar, algunos son correctos)`);
}

console.log('');
if (failed) {
  console.log('Auditoría i18n: FALLA');
  process.exit(1);
}
console.log('Auditoría i18n: OK');
