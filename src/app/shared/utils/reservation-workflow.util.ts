/**
 * Reservation workflow util.
 *
 * Pure functions that encode the rental workflow guardrails.
 * Both UI components (to disable buttons) and services (to refuse
 * state transitions) must use these functions so the rules are
 * never bypassed.
 *
 * The workflow is intentionally minimal:
 *
 *   reserved
 *     -> confirm initial payment        -> confirmed
 *     -> generate contract              (no status change yet)
 *     -> sign contract                  (contractStatus=signed)
 *     -> pay remaining + deposit        (no status change yet)
 *     -> start pickup inspection        -> delivered
 *     -> start return inspection        -> returned
 *     -> settle deposit + close         -> closed
 *
 * At any moment before `delivered` the reservation can be cancelled.
 * After `delivered`, the only path forward is the inspection flow.
 *
 * The util is dependency-free: it takes plain data and returns
 * booleans or short strings. The translation of those strings to
 * UI messages happens in the components, using the `workflow.*` i18n
 * keys.
 */

import {
  Reservation,
  ReservationStatus,
  ReservationContractStatus
} from '@shared/models/reservation.model';
import { Inspection } from '@shared/models/inspection.model';
import { Contract } from '@shared/models/contract.model';
import { Client, ClientTrustLevel } from '@shared/models/client.model';

// ---------------------------------------------------------------------------
// Inputs that capture everything the workflow needs to decide.
// Components pass already-loaded data; services load what they need.
// ---------------------------------------------------------------------------

export interface WorkflowContext {
  reservation: Reservation;
  /** Latest pickup inspection for this reservation, if any. */
  pickupInspection?: Inspection | null;
  /** Latest return inspection for this reservation, if any. */
  returnInspection?: Inspection | null;
  /** Latest contract document for this reservation, if any. */
  contract?: Contract | null;
  /**
   * La ficha **viva** del arrendatario, cuando la pantalla la tenga cargada.
   *
   * ⚠️ **Hace falta la viva y no el `clientSnapshot`**, y esa es toda la razón
   * de que este campo exista: el snapshot se congela al crear la reserva, así
   * que con el flujo normal —crear la reserva con lo que trae la web y
   * completar el DNI cuando el cliente lo manda— se quedaría vacío para
   * siempre. Un guard que mirase ahí seguiría bloqueando el contrato después
   * de que el operador hubiera arreglado la ficha, sin forma de desbloquearlo.
   *
   * Es opcional porque no todas las pantallas lo cargan; ver
   * `canGenerateContract()`, que usa el snapshot como respaldo.
   */
  client?: Client | null;
  /** True if the deposit is fully paid OR waived with a reason. */
  depositSettled?: boolean;
  /** True if the initial payment is fully paid. */
  initialPaid?: boolean;
  /** True if the remaining rental payment is fully paid. */
  remainingPaid?: boolean;
}

// ---------------------------------------------------------------------------
// Result type. `ok: true` means the action may proceed. `ok: false` returns
// an i18n key in `reason` that the UI renders verbatim.
// ---------------------------------------------------------------------------

export type WorkflowDecision = { ok: true; reason?: undefined } | { ok: false; reason: string };

const ALLOW: WorkflowDecision = { ok: true };
function deny(reason: string): WorkflowDecision {
  return { ok: false, reason };
}

/** Convenience: return the reason or '' if allowed. Useful in templates. */
export function reasonOf(decision: WorkflowDecision): string {
  return decision.ok ? '' : decision.reason;
}

function isTerminalStatus(s: ReservationStatus): boolean {
  return s === 'closed' || s === 'cancelled';
}

function isDepositSettled(reservation: Reservation): boolean {
  const d = reservation.deposit;
  if (!d) return false;
  if ((d.requiredAmount || 0) === 0 && (d.paidAmount || 0) === 0) {
    // Waived: only "settled" if the operator recorded a reason.
    return !!d.waivedReason && d.waivedReason.trim().length > 0;
  }
  return (d.paidAmount || 0) >= (d.requiredAmount || 0);
}

function isInitialPaid(reservation: Reservation): boolean {
  return (reservation.initialPayment?.paidAmount || 0) >=
    (reservation.initialPayment?.requiredAmount || 0);
}

function isRemainingPaid(reservation: Reservation): boolean {
  return (reservation.remainingPayment?.paidAmount || 0) >=
    (reservation.remainingPayment?.requiredAmount || 0);
}

// ---------------------------------------------------------------------------
// Context-aware resolvers.
//
// `WorkflowContext` lets a caller pass `depositSettled` / `initialPaid` /
// `remainingPaid` already derived from the payments collection, which is
// the source of truth for money. Always read those flags through these
// resolvers: reading the reservation directly makes the guards disagree
// with the timeline, so the operator would see a step marked done while
// the matching button stays disabled.
// ---------------------------------------------------------------------------

function depositSettledOf(ctx: WorkflowContext): boolean {
  return ctx.depositSettled ?? isDepositSettled(ctx.reservation);
}

function initialPaidOf(ctx: WorkflowContext): boolean {
  return ctx.initialPaid ?? isInitialPaid(ctx.reservation);
}

function remainingPaidOf(ctx: WorkflowContext): boolean {
  return ctx.remainingPaid ?? isRemainingPaid(ctx.reservation);
}

// ---------------------------------------------------------------------------
// Guards for every action in the workflow.
// ---------------------------------------------------------------------------

/**
 * Whether a reservation may be created for a customer at this trust level.
 *
 * `blocked` means "do not rent to this person", and until now it meant nothing
 * at all: the level was painted in colour and the workflow ignored it, so the
 * whole point of marking somebody was lost at the one moment it mattered.
 *
 * There is deliberately **no exception mechanism** here, unlike the rest of the
 * workflow. Skipping a step is an operational shortcut; renting to a customer
 * you have blocked is a decision about that customer, and it belongs in their
 * file. The way through is to change their trust level, which is recorded.
 *
 * `risk` does not block — see `clientTrustWarning()`.
 */
export function canCreateReservationForClient(
  trustLevel: ClientTrustLevel | undefined
): WorkflowDecision {
  return trustLevel === 'blocked' ? deny('workflow.clientBlocked') : ALLOW;
}

/**
 * An i18n key warning about the customer, or '' when there is nothing to say.
 *
 * Separate from the guard on purpose: a warning is shown and stepped over, a
 * denial is not. Merging them would mean either blocking `risk` (too strict) or
 * letting `blocked` through with a note (which is what happens today).
 */
export function clientTrustWarning(trustLevel: ClientTrustLevel | undefined): string {
  if (trustLevel === 'blocked') return 'workflow.clientBlocked';
  if (trustLevel === 'risk') return 'workflow.clientRisk';
  return '';
}

/**
 * The status a reservation moves to once its money situation changes, or
 * `null` when it stays where it is.
 *
 * Step 2 of the canonical flow is "cobrar señal → confirmed", and nothing
 * implemented it: the payment service recalculated `paymentStatus` and left
 * `reservationStatus` at `reserved` for good. Two things depended on that
 * transition and were therefore unreachable — the `confirmed` state itself, and
 * the booking confirmation PDF, which refuses to be issued before it.
 *
 * Only ever moves `reserved` forward. A reservation that is already delivered,
 * returned, closed or cancelled is not walked backwards by a late payment.
 */
export function reservationStatusAfterPayment(
  current: ReservationStatus,
  initialPaid: boolean
): ReservationStatus | null {
  if (current !== 'reserved') return null;
  return initialPaid ? 'confirmed' : null;
}

/**
 * El estado con el que nace —o al que vuelve tras una edición— una reserva
 * según lo que se pida de señal.
 *
 * ⚠️ **Una señal de 0 confirma la reserva en el acto**, y hay que decirlo aquí
 * porque la única vía a `confirmed` era `reservationStatusAfterPayment()`, que
 * solo corre **al registrar un cobro**. Sin señal no hay cobro que registrar, así
 * que la reserva se quedaba en `reserved` de por vida: el justificante de reserva
 * —que exige `confirmed`— no se podía emitir nunca, y el paso de la señal se
 * quedaba a medias en la ficha.
 *
 * No es adelantar nada: `confirmed` significa «la entrada está resuelta», y con
 * señal 0 lo está por decisión del operador. Lo que queda por cobrar sigue
 * exigido entero en `remainingPayment`, y `canStartPickup()` no entrega el coche
 * sin ello.
 *
 * Solo mueve `reserved`. Una reserva entregada, devuelta, cerrada o cancelada no
 * se camina hacia atrás por tocarle la señal.
 */
export function reservationStatusAfterInitialChange(
  current: ReservationStatus,
  initialPaymentRequired: number,
  initialPaidAmount = 0
): ReservationStatus | null {
  if (current !== 'reserved') return null;
  const required = Number(initialPaymentRequired) || 0;
  const paid = Number(initialPaidAmount) || 0;
  return required <= 0 || paid >= required ? 'confirmed' : null;
}

/** Generate the original PDF contract from the reservation. */
export function canGenerateContract(ctx: WorkflowContext): WorkflowDecision {
  if (!ctx.reservation) return deny('workflow.missingReservation');
  if (isTerminalStatus(ctx.reservation.reservationStatus)) {
    return deny('workflow.cancelled');
  }
  if (ctx.contract?.status === 'signed') {
    return deny('workflow.contractAlreadySigned');
  }
  if (!clientDocumentOf(ctx)) return deny('workflow.clientDocumentMissing');
  return ALLOW;
}

/**
 * El documento del arrendatario, mirando primero la ficha viva.
 *
 * ⚠️ **El orden importa y es lo único que hace esto utilizable.** El
 * `clientSnapshot` se congela al crear la reserva, y el flujo normal desde el
 * 19 de octubre de 2026 es crearla con lo que trae la web —nombre y teléfono—
 * y completar el DNI cuando el cliente lo manda. Mirando solo el snapshot, el
 * contrato seguiría bloqueado después de arreglar la ficha y no habría forma
 * de desbloquearlo salvo rehacer la reserva.
 *
 * ⚠️ **Y el snapshot es el respaldo, no un descuido.** No todas las pantallas
 * cargan el cliente; sin él, una reserva antigua creada con DNI seguiría
 * dejando generar su contrato, que es lo correcto. Es además el mismo orden
 * que usa `generateContractPdf` al componer el PDF (`c.documentNumber ||
 * snapshot.documentNumber`), así que las dos capas deciden con el mismo dato
 * — si discreparan, el botón diría una cosa y el callable otra.
 */
function clientDocumentOf(ctx: WorkflowContext): string {
  const vivo = ctx.client?.documentNumber;
  const congelado = ctx.reservation.clientSnapshot?.documentNumber;
  return String(vivo || congelado || '').trim();
}

/** Create a one-time signing link for the customer. */
export function canGenerateSigningLink(ctx: WorkflowContext): WorkflowDecision {
  if (!ctx.contract) return deny('workflow.missingContract');
  if (ctx.contract.status === 'cancelled') return deny('workflow.contractCancelled');
  if (ctx.contract.status === 'signed') return deny('workflow.contractAlreadySigned');
  // Only allow once the PDF exists. `pending_signature` already has a live link.
  if (ctx.contract.status !== 'generated' && ctx.contract.status !== 'pending_signature') {
    return deny('workflow.missingContract');
  }
  return ALLOW;
}

/** Record a rental payment (signal / remaining / deposit / extras). */
export function canRegisterPayment(ctx: WorkflowContext): WorkflowDecision {
  if (!ctx.reservation) return deny('workflow.missingReservation');
  if (isTerminalStatus(ctx.reservation.reservationStatus)) {
    return deny('workflow.cancelled');
  }
  return ALLOW;
}

/** Refund all or part of the deposit to the customer. */
export function canRefundDeposit(ctx: WorkflowContext): WorkflowDecision {
  if (!ctx.reservation) return deny('workflow.missingReservation');
  if (!depositSettledOf(ctx)) return deny('workflow.unsettledDeposit');
  if ((ctx.reservation.deposit?.paidAmount || 0) <= 0) {
    return deny('workflow.unsettledDeposit');
  }
  return ALLOW;
}

/** Retain all or part of the deposit to cover charges. */
export function canRetainDeposit(ctx: WorkflowContext): WorkflowDecision {
  if (!ctx.reservation) return deny('workflow.missingReservation');
  if (!depositSettledOf(ctx)) return deny('workflow.unsettledDeposit');
  if ((ctx.reservation.deposit?.paidAmount || 0) <= 0) {
    return deny('workflow.unsettledDeposit');
  }
  return ALLOW;
}

/** Begin the pickup inspection. */
export function canStartPickup(ctx: WorkflowContext): WorkflowDecision {
  const r = ctx.reservation;
  if (!r) return deny('workflow.missingReservation');
  if (r.reservationStatus === 'cancelled') return deny('workflow.cancelled');
  if (r.reservationStatus === 'closed') return deny('workflow.cancelled');
  if (ctx.pickupInspection?.status === 'completed') {
    return deny('workflow.pickupAlreadyCompleted');
  }
  if (!['reserved', 'confirmed'].includes(r.reservationStatus)) {
    return deny('workflow.cannotDeliver');
  }
  if (!ctx.contract || ctx.contract.status !== 'signed') {
    return deny('workflow.missingSignature');
  }
  if (!initialPaidOf(ctx)) {
    return deny('workflow.missingInitialPayment');
  }
  if (!remainingPaidOf(ctx)) {
    return deny('workflow.missingRemainingPayment');
  }
  if (!depositSettledOf(ctx)) {
    return deny('workflow.missingDeposit');
  }
  return ALLOW;
}

/** Begin the return inspection. */
export function canStartReturn(ctx: WorkflowContext): WorkflowDecision {
  const r = ctx.reservation;
  if (!r) return deny('workflow.missingReservation');
  if (r.reservationStatus !== 'delivered') return deny('workflow.cannotReturn');
  if (ctx.pickupInspection?.status !== 'completed') {
    return deny('workflow.missingPickupInspection');
  }
  if (ctx.returnInspection?.status === 'completed') {
    return deny('workflow.returnAlreadyCompleted');
  }
  return ALLOW;
}

/** Close the reservation (deposit settled, extras settled, return done). */
export function canCloseReservation(ctx: WorkflowContext): WorkflowDecision {
  const r = ctx.reservation;
  if (!r) return deny('workflow.missingReservation');
  /**
   * ⚠️ **El motivo dice QUÉ falta, no que no se puede.** Denegaba con
   * `workflow.cannotClose` —«No se puede cerrar la reserva»—, que como respuesta
   * a «¿por qué está bloqueado el paso *Reserva cerrada*?» es una tautología: no
   * añade nada a lo que el operador ya está mirando. Lo que de verdad falta
   * cuando el estado no es `returned` es el coche.
   *
   * Aquel texto sigue existiendo y sigue estando bien **como error suelto** al
   * fallar el cierre, que es el otro sitio donde se usa.
   */
  if (r.reservationStatus !== 'returned') return deny('workflow.missingReturn');
  if (ctx.returnInspection?.status !== 'completed') {
    return deny('workflow.missingReturnInspection');
  }
  if (!remainingPaidOf(ctx)) return deny('workflow.missingRemainingPayment');
  // Deposit must be either refunded or explicitly retained; the
  // current values come from the payments collection.
  const d = r.deposit;
  if (!d) return deny('workflow.unsettledDeposit');
  if ((d.requiredAmount || 0) === 0 && !d.waivedReason) {
    return deny('workflow.unsettledDeposit');
  }
  if (
    (d.requiredAmount || 0) > 0 &&
    (d.returnedAmount || 0) + (d.retainedAmount || 0) < (d.requiredAmount || 0)
  ) {
    return deny('workflow.unsettledDeposit');
  }
  return ALLOW;
}

/** Cancel the reservation (only before delivery). */
export function canCancelReservation(ctx: WorkflowContext): WorkflowDecision {
  const r = ctx.reservation;
  if (!r) return deny('workflow.missingReservation');
  if (['delivered', 'returned', 'closed'].includes(r.reservationStatus)) {
    return deny('workflow.cannotCancel');
  }
  if (r.reservationStatus === 'cancelled') return deny('workflow.cancelled');
  return ALLOW;
}

/*
 * ⚠️ **Aquí vivían cinco atajos —`isReserved`, `isConfirmed`, `isDelivered`,
 * `isReturned` e `isClosed`— y no los llamaba NADIE.** Cada uno envolvía un
 * `status === '…'` en una función, y el decorado decía «used by both UI and
 * services» cuando llevaban desde siempre sin un solo uso: ni en una
 * plantilla, ni en un servicio, ni en un test. Se fueron el 2 de octubre de
 * 2026.
 *
 * ⚠️ **Y el peor era `isClosed()`, que devolvía `true` también para
 * `cancelled`.** Un nombre que dice una cosa y contesta dos es exactamente la
 * clase de atajo que alguien habría usado un día para decidir si una reserva
 * está cerrada, contando como cerradas las canceladas. Lo que vale es
 * preguntar por el estado, que no admite esa confusión.
 */

/**
 * Return the first blocking reason found in the workflow chain, or 'completed'
 * if everything is done. Used by the dashboard and reservation header to
 * display a one-line "next required action".
 */
/**
 * The single thing the operator should do next, as an i18n key.
 *
 * Walks the canonical order and stops at the first step that is NOT already
 * done: if that step is allowed it names the action ("Iniciar entrega"), and if
 * it is blocked it explains what is missing ("Falta cobrar la fianza").
 *
 * The `done` check matters. A previous version just returned the reason of the
 * first guard that said no, but a guard also says no when the step is already
 * finished — so a fully paid, signed reservation ready for pickup reported
 * "El contrato ya está firmado", pointing the operator backwards instead of
 * forwards.
 */
export function getReservationNextRequiredAction(ctx: WorkflowContext): string {
  const r = ctx.reservation;

  const steps: Array<{ done: boolean; decide: () => WorkflowDecision; action: string }> = [
    {
      done: !!ctx.contract,
      decide: () => canGenerateContract(ctx),
      action: 'workflow.generateContract'
    },
    {
      done: ctx.contract?.status === 'signed',
      decide: () => canGenerateSigningLink(ctx),
      action: 'workflow.generateSigningLink'
    },
    /**
     * ⚠️ **Los tres pasos exceptuables preguntan CON la excepción puesta.**
     *
     * Aquí se llamaba al guard en crudo, y eso dejaba la pantalla
     * contradiciéndose: con la excepción de entrega registrada, la cabecera
     * seguía rotulando «Falta cobrar el resto del alquiler» **justo encima de un
     * botón de entrega ya encendido** —porque el botón sí pasa por
     * `canWithException` y esto no—. Dos partes de la misma ficha contando cosas
     * distintas es peor que cualquiera de las dos por separado: el operador no
     * sabe cuál creer.
     *
     * Y arrastraba al timeline, que se alimenta de esta misma respuesta.
     */
    {
      done: ctx.pickupInspection?.status === 'completed',
      decide: () => canWithException(canStartPickup(ctx), ctx, 'startPickup'),
      action: 'workflow.startPickup'
    },
    {
      done: ctx.returnInspection?.status === 'completed',
      decide: () => canWithException(canStartReturn(ctx), ctx, 'startReturn'),
      action: 'workflow.startReturn'
    },
    {
      done: r?.reservationStatus === 'closed',
      decide: () => canWithException(canCloseReservation(ctx), ctx, 'closeReservation'),
      action: 'workflow.closeReservation'
    }
  ];

  for (const step of steps) {
    if (step.done) continue;
    const decision = step.decide();
    return decision.ok ? step.action : decision.reason;
  }

  return 'workflow.completed';
}

/**
 * Los pasos que se pueden saltar con una excepción documentada.
 *
 * Decisión de Dorel del 31 de agosto de 2026: **todos menos alquilar a un
 * cliente bloqueado**. El caso que lo motiva es concreto y pasa: el cliente
 * firma el contrato en papel, y sin excepción la entrega se queda bloqueada con
 * el coche listo y el cliente delante.
 *
 * ⚠️ `createReservationForClient` **no está aquí y no debe estarlo.**
 * `canCreateReservationForClient()` no admite excepción por decisión de
 * negocio: saltarse un paso es un atajo operativo, pero alquilar a alguien a
 * quien has bloqueado es una decisión sobre ese cliente, y se toma en su ficha
 * cambiándole el nivel de confianza — donde queda registrada.
 *
 * Las acciones de dinero tampoco están. Sus guards no bloquean el avance del
 * alquiler: dicen si hay algo que cobrar o si la fianza está resuelta, y
 * saltárselos no destrabaría nada, solo descuadraría las cuentas.
 */
export const EXCEPTIONABLE_ACTIONS = [
  'generateContract',
  'generateSigningLink',
  'startPickup',
  'startReturn',
  'closeReservation'
] as const;

export type ExceptionableAction = (typeof EXCEPTIONABLE_ACTIONS)[number];

/**
 * Motivos sugeridos para saltarse un paso, indexados por **lo que lo bloquea**.
 *
 * Pedido por Dorel el 27 de noviembre de 2026, y el problema que resuelve no es
 * teclear menos: el motivo era texto libre escrito desde cero cada vez, así que
 * el **mismo** acuerdo —los clientes de gate2fly, que se llevan el coche y pagan
 * al terminar— quedaba registrado con una frase distinta en cada alquiler. Con
 * eso, «¿cuántas entregas a crédito llevamos y de quién?» no se puede contestar
 * ni leyendo las excepciones una por una.
 *
 * ⚠️ **Van por el MOTIVO del bloqueo y no por la acción**, que es lo que las
 * hace fiables. `canStartPickup()` deniega por cuatro razones distintas en orden
 * —firma, señal, resto, fianza— y ofrecer «Contrato firmado en papel» cuando lo
 * que falta es el dinero es poner delante del operador una frase **falsa** a un
 * clic de distancia. La sugerencia que se ve corresponde al texto que la
 * pantalla acaba de enseñar.
 *
 * ⚠️ **Y NO se rellenan solas: hay que pulsarlas.** Es la lección de
 * `suggestExtraKmCharge()` —*«si se me olvida lo guardo sin querer»*—: un valor
 * que la aplicación pone por su cuenta acaba firmando una decisión que nadie
 * tomó. Aquí lo que se firma es el motivo por el que salió un coche sin cobrar.
 *
 * ⚠️ **`closeReservation` no lleva ninguna, a propósito.** El caso existe —una
 * entrega a crédito ya devuelta y sin cobrar es justo lo que deja el cierre
 * bloqueado—, pero cerrarla significa **dejar de esperar ese dinero**, y eso no
 * es una rutina que merezca un atajo. Lo que toca ahí es cobrar; si de verdad
 * hay que cerrar sin cobrar, que cueste escribir por qué.
 */
export const SKIP_REASON_SUGGESTIONS: Readonly<Record<string, readonly string[]>> = {
  'workflow.missingSignature': ['workflow.skipReasons.paperContract'],
  'workflow.missingInitialPayment': ['workflow.skipReasons.creditClient'],
  'workflow.missingRemainingPayment': ['workflow.skipReasons.creditClient']
};

/**
 * Las claves i18n de los motivos que se le ofrecen para este bloqueo, o vacío.
 *
 * Vacío es un resultado normal y la pantalla no pinta nada: un bloqueo sin
 * motivo habitual —la fianza sin resolver, un parte de entrega a medias— no
 * gana nada con una frase inventada para rellenar el hueco.
 */
export function skipReasonSuggestions(action: string, blockedReason: string): readonly string[] {
  if (action === 'closeReservation') return [];
  return SKIP_REASON_SUGGESTIONS[blockedReason] ?? [];
}

/** True if at least one `workflowExceptions[]` entry exists for the action. */
export function hasWorkflowException(
  ctx: WorkflowContext,
  action: string
): boolean {
  return !!ctx.reservation?.workflowExceptions?.some(e => e.action === action);
}

/**
 * Compose a `WorkflowException` and append it to the reservation. Returns
 * the updated exceptions array; the caller is responsible for writing it.
 */
export function buildWorkflowException(
  action: string,
  reason: string,
  createdBy?: string
): import('@shared/models/reservation.model').WorkflowException {
  if (!reason || reason.trim().length < 3) {
    throw new Error('Motivo de excepción obligatorio (mínimo 3 caracteres)');
  }
  return {
    action,
    reason: reason.trim(),
    createdAt: { seconds: Date.now() / 1000 },
    createdBy
  };
}

/**
 * Resolve a workflow guard, allowing a documented exception when present.
 * Service-layer callers can use this to honour `workflowExceptions`.
 */
export function canWithException(
  decision: WorkflowDecision,
  ctx: WorkflowContext,
  action: string
): WorkflowDecision {
  if (decision.ok) return decision;
  if (hasWorkflowException(ctx, action)) return ALLOW;
  return decision;
}

// ---------------------------------------------------------------------------
// Lightweight re-exports so callers can do `Workflow.canStartPickup(...)`.
// ---------------------------------------------------------------------------

export const Workflow = {
  reservationStatusAfterInitialChange,
  canGenerateContract,
  canGenerateSigningLink,
  canRegisterPayment,
  canRefundDeposit,
  canRetainDeposit,
  canStartPickup,
  canStartReturn,
  canCloseReservation,
  canCancelReservation,
  getReservationNextRequiredAction,
  canWithException,
  hasWorkflowException,
  buildWorkflowException,
  skipReasonSuggestions,
  getReservationTimelineSteps,
  // Exposed for convenience to service code.
  isDepositSettled,
  isInitialPaid,
  isRemainingPaid
};

export type { ReservationContractStatus };

// ---------------------------------------------------------------------------
// Timeline — visual representation of the 10 logical steps of a rental.
// Pure / dependency-free: takes a WorkflowContext (which the parent
// component builds) and returns a typed list of TimelineStep ready
// to render.  The reservation-detail page uses this to power the
// <app-reservation-timeline> component.
// ---------------------------------------------------------------------------

export type TimelineStepKey =
  | 'reservationCreated'
  | 'initialPaymentPaid'
  | 'contractGenerated'
  | 'contractSigned'
  | 'remainingPaymentPaid'
  | 'depositPaid'
  | 'pickupCompleted'
  | 'returnCompleted'
  | 'depositSettled'
  | 'reservationClosed';

export type TimelineStepState =
  | 'completed'
  | 'current'
  | 'pending'
  | 'blocked'
  | 'skipped_by_exception';

export interface TimelineStep {
  key: TimelineStepKey;
  labelKey: string;
  state: TimelineStepState;
  /** Optional i18n key explaining why the step is blocked. */
  blockedReasonKey?: string;
  /** Optional action the operator can take to advance this step. */
  action?:
    | 'pay_initial'
    | 'generate_contract'
    | 'create_signing_link'
    | 'pay_remaining'
    | 'pay_deposit'
    | 'start_pickup'
    | 'start_return'
    | 'settle_deposit'
    | 'close_reservation';
  /** True when the step is associated with a workflow exception. */
  skipped?: boolean;
}

const TIMELINE_ORDER: TimelineStepKey[] = [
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
];

/**
 * Compute the full timeline for a reservation.
 *
 * The function is tolerant of partial contexts (dashboard mini-cards
 * may not have inspections loaded) — it falls back to the
 * reservation status + contract status to decide completed/pending.
 */
export function getReservationTimelineSteps(ctx: WorkflowContext): TimelineStep[] {
  const r = ctx.reservation;
  const contract = ctx.contract;
  const cancelled = r.reservationStatus === 'cancelled';
  const closed = r.reservationStatus === 'closed';

  const initialPaid = initialPaidOf(ctx);
  const remainingPaid = remainingPaidOf(ctx);
  const depositSettled = depositSettledOf(ctx);

  /**
   * Los dos hitos que se dan por cumplidos **sin que entre dinero**.
   *
   * ⚠️ **No es lo mismo «cobrado» que «no se pide», y el timeline los contaba
   * igual.** Los dos guards contestan que sí —no queda nada por cobrar, que es
   * cierto— pero el rótulo afirmaba un cobro que no existió. Se distinguen por
   * lo que el modelo ya guarda: `status: 'waived'` en la señal, y en la fianza
   * el `waivedReason`, que es **obligatorio** para una fianza a 0 precisamente
   * porque sin él no se puede dar por resuelta.
   */
  const señalRenunciada = r.initialPayment?.status === 'waived';
  const fianzaRenunciada = (r.deposit?.requiredAmount || 0) === 0 && !!r.deposit?.waivedReason;
  /**
   * ⚠️ **El tercer hito con el mismo defecto, y se dejó fuera en el primer
   * intento.** Con la señal puesta al precio entero, `redistributeInitialPayment`
   * deja el resto a 0, no se siembra fila que cobrar, y el timeline pintaba
   * «Resto cobrado» sobre un concepto que no existe.
   */
  const sinResto =
    (r.remainingPayment?.requiredAmount || 0) === 0 && (r.remainingPayment?.paidAmount || 0) === 0;

  /**
   * ⚠️ **Un parte a medias NO es un paso dado.** Esto miraba la **existencia**
   * del documento (`!!ctx.pickupInspection`) y ahí está el fallo que costó
   * encontrar: la primera foto que se sube crea la inspección en Firestore con
   * `status: 'draft'`, así que subir una foto y salirse de la pantalla marcaba
   * «Entrega» como completada en el timeline. La reserva parecía entregada sin
   * que nadie hubiera consignado los kilómetros, el combustible ni el checklist.
   *
   * Los guards del mismo fichero —`canStartReturn()`, `canCloseReservation()`—
   * ya comparaban contra `'completed'` desde siempre: el timeline era el único
   * que contaba la historia de otra manera, y es justo el que se lee de un
   * vistazo.
   *
   * El respaldo al estado de la reserva se conserva —es lo que sostiene el caso
   * que documenta esta función: en las tarjetas del panel las inspecciones no
   * vienen cargadas— y ahora vive **aquí y no repartido por los pasos**, que era
   * como estaba: la entrega lo tenía y la devolución no, así que una reserva
   * `returned` sin inspecciones cargadas enseñaba los dos hitos sin dar. El
   * estado solo se mueve al **completar** el parte, así que como respaldo dice
   * la verdad.
   */
  const estado = r.reservationStatus;
  const entregada = estado === 'delivered' || estado === 'returned' || closed;
  const devuelta = estado === 'returned' || closed;

  const pickupDone = ctx.pickupInspection?.status === 'completed' || entregada;
  const returnDone = ctx.returnInspection?.status === 'completed' || devuelta;

  const contractGenerated = !!contract && contract.status !== 'cancelled' && contract.status !== 'expired';
  const contractSigned = contract?.status === 'signed';

  // ----- Pre-compute next-required-action so we can mark exactly
  // one step as "current" (and the rest as "pending").
  const nextActionKey = getReservationNextRequiredAction(ctx);

  return TIMELINE_ORDER.map((key) => {
    let state: TimelineStepState = 'pending';
    let action: TimelineStep['action'];
    let blockedReasonKey: string | undefined;
    let skipped = false;
    /**
     * El rótulo del paso. Por defecto es la clave compuesta de siempre, y los
     * pasos que pueden cumplirse por más de un motivo lo reemplazan: un hito
     * verde tiene que decir **por qué** está verde.
     */
    let labelKey = `reservations.timeline.${key}`;

    // Step 1 — Reservation created (always completed by virtue of
    // the doc existing).
    if (key === 'reservationCreated') {
      state = 'completed';
    }

    /**
     * Step 2 — Initial payment paid.
     *
     * ⚠️ **«Señal cobrada» es falso cuando se decidió no pedirla**, y ese es el
     * caso NORMAL, no el raro: a un conocido no se le pide señal. `isInitialPaid()`
     * compara `paidAmount 0 >= requiredAmount 0` y contesta que sí, así que el
     * paso salía con su check verde y el rótulo «Señal cobrada» sin que hubiera
     * entrado un céntimo. El hito se cumplió —no hay nada que cobrar— pero se
     * cumplió por otro motivo, y el rótulo tiene que decir cuál.
     */
    if (key === 'initialPaymentPaid') {
      if (initialPaid) {
        state = 'completed';
        if (señalRenunciada) labelKey = 'reservations.timeline.initialPaymentWaived';
      } else if (nextActionKey === 'workflow.payInitial') {
        state = 'current';
        action = 'pay_initial';
      }
    }

    // Step 3 — Contract generated.
    if (key === 'contractGenerated') {
      if (contractGenerated) state = 'completed';
      else if (nextActionKey === 'workflow.generateContract') {
        state = 'current';
        action = 'generate_contract';
      }
    }

    // Step 4 — Contract signed.
    if (key === 'contractSigned') {
      if (contractSigned) state = 'completed';
      else if (nextActionKey === 'workflow.generateSigningLink' || nextActionKey === 'workflow.contractPending') {
        state = 'current';
        action = 'create_signing_link';
      } else if (contractGenerated && !contractSigned) {
        state = 'pending';
      }
    }

    // Step 5 — Remaining payment paid.
    if (key === 'remainingPaymentPaid') {
      if (remainingPaid) {
        state = 'completed';
        // Ver `sinResto`: el hito se cumple, pero no por haber cobrado.
        if (sinResto) labelKey = 'reservations.timeline.remainingPaymentNotDue';
      } else if (nextActionKey === 'workflow.payRemaining') {
        state = 'current';
        action = 'pay_remaining';
      }
    }

    /**
     * Step 6 — Deposit paid.
     *
     * ⚠️ **Lo mismo que la señal, y aquí la distinción YA EXISTE en el código:**
     * el paso de al lado se llama «Fianza resuelta» y es cierto con la fianza
     * exenta; este dice «Fianza cobrada» de un dinero que se decidió no pedir.
     * La diferencia estaba en el modelo —`waivedReason` es obligatorio para una
     * fianza a 0— y no en el texto.
     */
    if (key === 'depositPaid') {
      if (depositSettled) {
        state = 'completed';
        if (fianzaRenunciada) labelKey = 'reservations.timeline.depositWaived';
      } else if (nextActionKey === 'workflow.payDeposit') {
        state = 'current';
        action = 'pay_deposit';
      }
    }

    // Step 7 — Pickup completed.
    if (key === 'pickupCompleted') {
      if (pickupDone) {
        state = 'completed';
      } else if (nextActionKey === 'workflow.startPickup') {
        state = 'current';
        action = 'start_pickup';
      } else if (contractSigned && remainingPaid && depositSettled) {
        // Ready but not started yet — pending.
        state = 'pending';
      } else {
        /**
         * ⚠️ **El motivo sale del GUARD, no de una enumeración escrita a mano.**
         * Aquí había una clave fija —«Falta contrato firmado, resto pagado y
         * fianza cobrada»— y la condición de arriba es un `&&`: basta
         * con que falle **una** para caer aquí y afirmar las tres. El timeline
         * llegaba a enseñar «Contrato firmado ✓» y «Fianza cobrada ✓» tres filas
         * encima del texto que decía que faltaban las dos.
         *
         * `canStartPickup()` ya contesta la causa exacta y en orden
         * —`workflow.missingSignature`, `workflow.missingRemainingPayment`…—, así
         * que preguntarle es además tener una sola autoridad en vez de dos.
         */
        // Misma red que el paso de cierre: un guard que permite no es un paso
        // bloqueado, y un bloqueo sin motivo es peor que uno con motivo malo.
        const motivo = reasonOf(canStartPickup(ctx));
        state = motivo ? 'blocked' : 'pending';
        blockedReasonKey = motivo || undefined;
      }
    }

    // Step 8 — Return completed.
    if (key === 'returnCompleted') {
      if (returnDone) {
        state = 'completed';
      } else if (nextActionKey === 'workflow.startReturn') {
        state = 'current';
        action = 'start_return';
      } else if (r.reservationStatus === 'delivered') {
        state = 'pending';
      } else {
        state = 'blocked';
        blockedReasonKey = 'workflow.blockedReturn';
      }
    }

    // Step 9 — Deposit settled (refunded or retained).
    if (key === 'depositSettled') {
      // `returnDone` ya contempla la reserva cerrada; ver su definición arriba.
      if (depositSettled && returnDone) state = 'completed';
      else if (nextActionKey === 'workflow.settleDeposit') {
        state = 'current';
        action = 'settle_deposit';
      } else if (returnDone) {
        state = 'pending';
      } else {
        state = 'blocked';
        blockedReasonKey = 'workflow.blockedSettleDeposit';
      }
    }

    // Step 10 — Reservation closed.
    if (key === 'reservationClosed') {
      if (closed) state = 'completed';
      else if (nextActionKey === 'workflow.closeReservation') {
        state = 'current';
        action = 'close_reservation';
      } else {
        /**
         * ⚠️ **Mismo motivo que el paso de la entrega.** Aquí había otra clave
         * fija —«Falta devolver el vehículo y resolver la fianza»— y en una
         * entrega a crédito ya devuelta —coche de vuelta,
         * parte completado, fianza resuelta y el alquiler sin cobrar— eso salía
         * **dos filas debajo** de «Devolución realizada ✓» y «Fianza resuelta
         * ✓». Lo único que faltaba era el dinero, que es justo lo que queda vivo
         * en ese caso.
         */
        /**
         * ⚠️ **Si el guard PERMITE, el paso no está bloqueado: está pendiente.**
         * `reasonOf()` devuelve cadena vacía cuando la decisión es `ok`, y la
         * plantilla pinta el motivo con un `@if` — así que el paso salía con su
         * candado y **sin una palabra que lo explicara**, justo encima de un
         * botón «Cerrar reserva» habilitado.
         *
         * Se alcanza de verdad: con el contrato firmado en papel (excepción de
         * entrega registrada), la siguiente acción que propone el workflow es
         * generar el enlace de firma, así que `nextActionKey` no es cerrar — y
         * cerrar, sin embargo, ya se puede. Es la misma rama de respaldo que el
         * paso de la entrega ya tenía y a este le faltaba.
         */
        const motivo = reasonOf(canCloseReservation(ctx));
        state = motivo ? 'blocked' : 'pending';
        blockedReasonKey = motivo || undefined;
      }
    }

    // Mark cancelled reservation steps as "skipped" so the UI
    // can render them as struck-through.  Closed reservations are
    // fully completed.
    if (cancelled && state === 'pending') {
      state = 'skipped_by_exception';
      skipped = true;
    }

    return {
      key,
      // Composed key: every TimelineStepKey must have a matching leaf under
      // reservations.timeline.* in the three locale files. Los pasos que pueden
      // cumplirse por más de un motivo la reemplazan arriba.
      labelKey,
      state,
      action,
      blockedReasonKey,
      skipped
    };
  });
}
