import { describe, expect, it } from 'vitest';
import type { Reservation } from '@shared/models/reservation.model';
import type { Contract } from '@shared/models/contract.model';
import type { Inspection } from '@shared/models/inspection.model';
import type { Client } from '@shared/models/client.model';
import {
  buildWorkflowException,
  canCloseReservation,
  canCreateReservationForClient,
  canGenerateContract,
  clientTrustWarning,
  canGenerateSigningLink,
  canRefundDeposit,
  canStartPickup,
  canStartReturn,
  canWithException,
  getReservationNextRequiredAction,
  reservationStatusAfterInitialChange,
  getReservationTimelineSteps,
  reasonOf,
  reservationStatusAfterPayment,
  skipReasonSuggestions,
  type WorkflowContext
} from './reservation-workflow.util';

// ---------------------------------------------------------------------------
// Fixtures
//
// The guards only read a handful of fields, so the factories below build the
// smallest reservation that satisfies them and cast once at the boundary.
// ---------------------------------------------------------------------------

function makeReservation(overrides: Partial<Reservation> = {}): Reservation {
  return {
    reservationStatus: 'reserved',
    contractStatus: 'pending',
    paymentStatus: 'pending',
    /**
     * ⚠️ **El fixture lleva documento desde el 19 de octubre de 2026**, cuando
     * `canGenerateContract()` empezó a exigirlo. No es relleno: una reserva
     * real **siempre** tiene `clientSnapshot`, y sin él estos fixtures describían
     * un caso que no existe. Lo delató `getReservationNextRequiredAction`, que
     * pasó a contestar «falta el documento del cliente» — que era la respuesta
     * correcta para un fixture sin cliente, y la equivocada para lo que ese
     * test quería comprobar.
     */
    clientSnapshot: { fullName: 'Marius Ionescu', documentNumber: 'X1234567L' },
    initialPayment: { requiredAmount: 100, paidAmount: 100 },
    remainingPayment: { requiredAmount: 400, paidAmount: 400 },
    deposit: { requiredAmount: 300, paidAmount: 300, returnedAmount: 0, retainedAmount: 0 },
    ...overrides
  } as unknown as Reservation;
}

const signedContract = { status: 'signed' } as unknown as Contract;
const completedInspection = { status: 'completed' } as unknown as Inspection;

/** A reservation that satisfies every precondition for pickup. */
function readyForPickup(): WorkflowContext {
  return { reservation: makeReservation(), contract: signedContract };
}

describe('canStartPickup', () => {
  it('allows pickup once contract is signed and money is in', () => {
    expect(canStartPickup(readyForPickup()).ok).toBe(true);
  });

  it('blocks pickup while the contract is unsigned', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation(),
      contract: { status: 'generated' } as unknown as Contract
    };
    expect(reasonOf(canStartPickup(ctx))).toBe('workflow.missingSignature');
  });

  it('blocks pickup when the initial payment is short', () => {
    const ctx = readyForPickup();
    ctx.reservation = makeReservation({
      initialPayment: { requiredAmount: 100, paidAmount: 40 }
    } as Partial<Reservation>);
    ctx.contract = signedContract;
    expect(reasonOf(canStartPickup(ctx))).toBe('workflow.missingInitialPayment');
  });

  it('blocks pickup when the deposit is unpaid', () => {
    const ctx = readyForPickup();
    ctx.reservation = makeReservation({
      deposit: { requiredAmount: 300, paidAmount: 0, returnedAmount: 0, retainedAmount: 0 }
    } as Partial<Reservation>);
    ctx.contract = signedContract;
    expect(reasonOf(canStartPickup(ctx))).toBe('workflow.missingDeposit');
  });

  it('refuses to repeat a completed pickup', () => {
    const ctx = readyForPickup();
    ctx.pickupInspection = completedInspection;
    expect(reasonOf(canStartPickup(ctx))).toBe('workflow.pickupAlreadyCompleted');
  });

  it('treats a waived deposit as settled only when a reason was recorded', () => {
    const waivedNoReason = readyForPickup();
    waivedNoReason.reservation = makeReservation({
      deposit: { requiredAmount: 0, paidAmount: 0, returnedAmount: 0, retainedAmount: 0 }
    } as Partial<Reservation>);
    waivedNoReason.contract = signedContract;
    expect(reasonOf(canStartPickup(waivedNoReason))).toBe('workflow.missingDeposit');

    const waivedWithReason = readyForPickup();
    waivedWithReason.reservation = makeReservation({
      deposit: {
        requiredAmount: 0,
        paidAmount: 0,
        returnedAmount: 0,
        retainedAmount: 0,
        waivedReason: 'Cliente corporativo'
      }
    } as Partial<Reservation>);
    waivedWithReason.contract = signedContract;
    expect(canStartPickup(waivedWithReason).ok).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Regression: the payment overrides on WorkflowContext.
//
// `getReservationTimelineSteps` honoured ctx.initialPaid / ctx.remainingPaid /
// ctx.depositSettled while the guards recomputed them from the reservation and
// ignored the overrides. That let the timeline show a step as done while the
// matching button stayed disabled. Both sides must now agree.
// ---------------------------------------------------------------------------

describe('WorkflowContext payment overrides', () => {
  it('lets an override unblock pickup when the reservation looks unpaid', () => {
    const reservation = makeReservation({
      initialPayment: { requiredAmount: 100, paidAmount: 0 },
      remainingPayment: { requiredAmount: 400, paidAmount: 0 }
    } as Partial<Reservation>);

    expect(canStartPickup({ reservation, contract: signedContract }).ok).toBe(false);

    const withOverrides: WorkflowContext = {
      reservation,
      contract: signedContract,
      initialPaid: true,
      remainingPaid: true
    };
    expect(canStartPickup(withOverrides).ok).toBe(true);
  });

  it('lets an override block pickup when the reservation looks paid', () => {
    const ctx = readyForPickup();
    ctx.initialPaid = false;
    expect(reasonOf(canStartPickup(ctx))).toBe('workflow.missingInitialPayment');
  });

  it('applies the deposit override to canRefundDeposit', () => {
    const reservation = makeReservation({
      deposit: { requiredAmount: 300, paidAmount: 10, returnedAmount: 0, retainedAmount: 0 }
    } as Partial<Reservation>);
    expect(canRefundDeposit({ reservation }).ok).toBe(false);
    expect(canRefundDeposit({ reservation, depositSettled: true }).ok).toBe(true);
  });

  it('keeps the timeline and the guards consistent under the same overrides', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({
        initialPayment: { requiredAmount: 100, paidAmount: 0 },
        remainingPayment: { requiredAmount: 400, paidAmount: 0 }
      } as Partial<Reservation>),
      contract: signedContract,
      initialPaid: true,
      remainingPaid: true
    };

    const steps = getReservationTimelineSteps(ctx);
    const initialStep = steps.find(s => s.key === 'initialPaymentPaid');
    const remainingStep = steps.find(s => s.key === 'remainingPaymentPaid');

    // The timeline reads both payment steps as done, so the guard must agree.
    expect(initialStep?.state).toBe('completed');
    expect(remainingStep?.state).toBe('completed');
    expect(canStartPickup(ctx).ok).toBe(true);
  });
});

describe('canStartReturn', () => {
  it('requires the reservation to be delivered', () => {
    const ctx: WorkflowContext = { reservation: makeReservation({ reservationStatus: 'reserved' }) };
    expect(reasonOf(canStartReturn(ctx))).toBe('workflow.cannotReturn');
  });

  it('requires a completed pickup inspection', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'delivered' })
    };
    expect(reasonOf(canStartReturn(ctx))).toBe('workflow.missingPickupInspection');
  });

  it('allows return after a completed pickup', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'delivered' }),
      pickupInspection: completedInspection
    };
    expect(canStartReturn(ctx).ok).toBe(true);
  });
});

describe('canCloseReservation', () => {
  function returned(depositOverrides: Record<string, unknown> = {}): WorkflowContext {
    return {
      reservation: makeReservation({
        reservationStatus: 'returned',
        deposit: {
          requiredAmount: 300,
          paidAmount: 300,
          returnedAmount: 300,
          retainedAmount: 0,
          ...depositOverrides
        }
      } as Partial<Reservation>),
      returnInspection: completedInspection
    };
  }

  it('closes once the deposit is fully resolved', () => {
    expect(canCloseReservation(returned()).ok).toBe(true);
  });

  it('accepts a deposit split between returned and retained', () => {
    expect(canCloseReservation(returned({ returnedAmount: 200, retainedAmount: 100 })).ok).toBe(true);
  });

  it('blocks closing while part of the deposit is unresolved', () => {
    const ctx = returned({ returnedAmount: 100, retainedAmount: 0 });
    expect(reasonOf(canCloseReservation(ctx))).toBe('workflow.unsettledDeposit');
  });

  it('blocks closing without a completed return inspection', () => {
    const ctx = returned();
    ctx.returnInspection = null;
    expect(reasonOf(canCloseReservation(ctx))).toBe('workflow.missingReturnInspection');
  });
});

describe('canGenerateSigningLink', () => {
  it('refuses when there is no contract yet', () => {
    expect(reasonOf(canGenerateSigningLink({ reservation: makeReservation() })))
      .toBe('workflow.missingContract');
  });

  it('refuses to re-issue a link for a signed contract', () => {
    const ctx: WorkflowContext = { reservation: makeReservation(), contract: signedContract };
    expect(reasonOf(canGenerateSigningLink(ctx))).toBe('workflow.contractAlreadySigned');
  });

  it('allows re-issuing while the contract is pending signature', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation(),
      contract: { status: 'pending_signature' } as unknown as Contract
    };
    expect(canGenerateSigningLink(ctx).ok).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Regression: the "next action" chip pointed backwards.
//
// The first version returned the reason of the first guard that said no. A
// guard also says no when its step is already finished, so a fully paid and
// signed reservation waiting for pickup announced "El contrato ya está
// firmado" instead of "Iniciar entrega".
// ---------------------------------------------------------------------------

describe('getReservationNextRequiredAction', () => {
  it('asks for the contract when there is none', () => {
    expect(getReservationNextRequiredAction({ reservation: makeReservation() }))
      .toBe('workflow.generateContract');
  });

  it('asks for the signing link once the contract exists but is unsigned', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation(),
      contract: { status: 'generated' } as unknown as Contract
    };
    expect(getReservationNextRequiredAction(ctx)).toBe('workflow.generateSigningLink');
  });

  it('asks for the pickup once signed and fully paid', () => {
    expect(getReservationNextRequiredAction(readyForPickup())).toBe('workflow.startPickup');
  });

  it('explains what is missing instead of naming the action when blocked', () => {
    const ctx = readyForPickup();
    ctx.reservation = makeReservation({
      deposit: { requiredAmount: 300, paidAmount: 0, returnedAmount: 0, retainedAmount: 0 }
    } as Partial<Reservation>);
    ctx.contract = signedContract;
    expect(getReservationNextRequiredAction(ctx)).toBe('workflow.missingDeposit');
  });

  it('asks for the return once the pickup is done', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'delivered' }),
      contract: signedContract,
      pickupInspection: completedInspection
    };
    expect(getReservationNextRequiredAction(ctx)).toBe('workflow.startReturn');
  });

  it('reports completion for a closed reservation', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'closed' }),
      contract: signedContract,
      pickupInspection: completedInspection,
      returnInspection: completedInspection
    };
    expect(getReservationNextRequiredAction(ctx)).toBe('workflow.completed');
  });
});

describe('buildWorkflowException', () => {
  it('requires a reason of at least 3 characters', () => {
    expect(() => buildWorkflowException('startPickup', 'ok')).toThrow();
    expect(() => buildWorkflowException('startPickup', '   ')).toThrow();
  });

  it('trims the stored reason', () => {
    expect(buildWorkflowException('startPickup', '  cliente VIP  ').reason).toBe('cliente VIP');
  });

  it('unblocks a denied guard once recorded on the reservation', () => {
    const denied: WorkflowContext = {
      reservation: makeReservation(),
      contract: { status: 'generated' } as unknown as Contract
    };
    expect(canStartPickup(denied).ok).toBe(false);

    const exception = buildWorkflowException('startPickup', 'Firma en papel');
    const withException: WorkflowContext = {
      ...denied,
      reservation: makeReservation({ workflowExceptions: [exception] } as Partial<Reservation>)
    };
    withException.contract = denied.contract;

    expect(canWithException(canStartPickup(withException), withException, 'startPickup').ok).toBe(true);
  });

  it('does not unblock a different action', () => {
    const exception = buildWorkflowException('startReturn', 'Motivo válido');
    const ctx: WorkflowContext = {
      reservation: makeReservation({ workflowExceptions: [exception] } as Partial<Reservation>),
      contract: { status: 'generated' } as unknown as Contract
    };
    expect(canWithException(canStartPickup(ctx), ctx, 'startPickup').ok).toBe(false);
  });

  /**
   * ⚠️ **El final del camino de una entrega a crédito, que es donde se rompía.**
   *
   * El caso completo es este: se entrega el coche a alguien de confianza que
   * pagará más tarde —excepción sobre `startPickup`, que sí se honraba—, el
   * coche vuelve, y entonces la reserva **no se podía cerrar**: el servicio
   * preguntaba a `canCloseReservation()` en crudo, así que la excepción de
   * cierre se escribía en la reserva con su motivo y su autor y se ignoraba. La
   * reserva se quedaba en `returned` para siempre, sin más salida que la consola
   * de Firestore.
   *
   * No lo cazó nadie porque el test de la excepción solo cubría la entrega. Este
   * cubre el otro extremo del mismo camino.
   */
  it('unblocks closing a reservation with money still owed', () => {
    const returned = makeReservation({
      reservationStatus: 'returned',
      // La fianza resuelta a propósito: lo único que tiene que denegar el
      // cierre en este test es el dinero del alquiler, no otra condición.
      deposit: { requiredAmount: 0, waivedReason: 'Cliente conocido' }
    } as unknown as Partial<Reservation>);

    const denied: WorkflowContext = {
      reservation: returned,
      contract: { status: 'signed' } as unknown as Contract,
      returnInspection: { status: 'completed' } as never,
      // `remainingPaid` viaja explícito y derivado de `payments`: sin él el
      // guard cae a la copia desnormalizada de la reserva, que responde `0`.
      remainingPaid: false
    } as WorkflowContext;

    // La premisa: sin excepción el cierre se deniega. Si esto dejara de ser
    // cierto, el test estaría comprobando otra cosa.
    expect(canCloseReservation(denied).ok).toBe(false);

    const conExcepcion: WorkflowContext = {
      ...denied,
      reservation: makeReservation({
        ...returned,
        workflowExceptions: [buildWorkflowException('closeReservation', 'Familiar, paga el viernes')]
      } as unknown as Partial<Reservation>)
    };

    expect(
      canWithException(canCloseReservation(conExcepcion), conExcepcion, 'closeReservation').ok
    ).toBe(true);
  });
});

/**
 * Los motivos sugeridos del diálogo de saltarse un paso (27 de noviembre de
 * 2026). Existen porque el mismo acuerdo —los clientes de gate2fly, que pagan
 * al terminar— quedaba escrito con una frase distinta en cada alquiler.
 */
describe('skipReasonSuggestions', () => {
  /**
   * ⚠️ **El caso que lo motiva.** El coche sale sin cobrar y el motivo tiene que
   * quedar registrado siempre con la misma frase, o no hay forma de listar las
   * entregas a crédito después.
   */
  it('ofrece el cliente a crédito cuando lo que falta es el dinero', () => {
    expect(skipReasonSuggestions('startPickup', 'workflow.missingRemainingPayment')).toEqual([
      'workflow.skipReasons.creditClient'
    ]);
    expect(skipReasonSuggestions('startPickup', 'workflow.missingInitialPayment')).toEqual([
      'workflow.skipReasons.creditClient'
    ]);
  });

  /**
   * ⚠️ **Este es el test que de verdad importa.** `canStartPickup()` deniega por
   * cuatro razones en orden, y una sugerencia indexada por la **acción** pondría
   * «Contrato firmado en papel» a un clic cuando lo que falta es el dinero —una
   * frase falsa, firmada con nombre y fecha, sobre por qué salió un coche sin
   * cobrar—. Van por el motivo del bloqueo justo para que no pueda pasar.
   */
  it('no cruza los motivos: cada bloqueo ofrece el suyo y nada más', () => {
    expect(skipReasonSuggestions('startPickup', 'workflow.missingSignature')).toEqual([
      'workflow.skipReasons.paperContract'
    ]);
    expect(skipReasonSuggestions('startPickup', 'workflow.missingSignature')).not.toContain(
      'workflow.skipReasons.creditClient'
    );
    expect(skipReasonSuggestions('startPickup', 'workflow.missingRemainingPayment')).not.toContain(
      'workflow.skipReasons.paperContract'
    );
  });

  /**
   * ⚠️ **Cerrar sin cobrar es dejar de esperar ese dinero, no una rutina.** El
   * caso existe —una entrega a crédito ya devuelta deja el cierre bloqueado por
   * el mismo `missingRemainingPayment`—, y precisamente por eso no lleva atajo:
   * lo que toca ahí es cobrar.
   */
  it('no sugiere nada para cerrar la reserva, ni con el mismo bloqueo', () => {
    expect(skipReasonSuggestions('closeReservation', 'workflow.missingRemainingPayment')).toEqual([]);
  });

  it('un bloqueo sin motivo habitual no inventa ninguno', () => {
    expect(skipReasonSuggestions('startPickup', 'workflow.missingDeposit')).toEqual([]);
    expect(skipReasonSuggestions('startReturn', 'workflow.missingPickupInspection')).toEqual([]);
    // Un paso permitido no tiene motivo: `reasonOf()` devuelve cadena vacía.
    expect(skipReasonSuggestions('startPickup', '')).toEqual([]);
  });

  /**
   * ⚠️ **Cada clave sugerida tiene que existir en los TRES idiomas**, y el
   * compilador no lo comprueba: son cadenas. Sin esto, `translate()` devuelve la
   * clave tal cual y el botón saldría rotulado
   * «workflow.skipReasons.creditClient».
   */
  it('todas las claves que puede sugerir están bajo workflow.skipReasons', () => {
    const bloqueos = [
      'workflow.missingSignature',
      'workflow.missingInitialPayment',
      'workflow.missingRemainingPayment'
    ];
    const claves = bloqueos.flatMap((b) => skipReasonSuggestions('startPickup', b));
    expect(claves.length).toBeGreaterThan(0);
    for (const clave of claves) {
      expect(clave.startsWith('workflow.skipReasons.')).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Customer trust level (M-1)
//
// `blocked` used to mean nothing: it was painted in the client's file and the
// workflow ignored it, so a customer marked "do not rent" could be handed a
// car. These pin down that `blocked` denies and `risk` only warns.
// ---------------------------------------------------------------------------

describe('canCreateReservationForClient', () => {
  it('refuses a blocked customer', () => {
    const decision = canCreateReservationForClient('blocked');
    expect(decision.ok).toBe(false);
    expect(reasonOf(decision)).toBe('workflow.clientBlocked');
  });

  it('allows every other level, including risk', () => {
    for (const level of ['new', 'known', 'regular', 'risk'] as const) {
      expect(canCreateReservationForClient(level).ok).toBe(true);
    }
  });

  it('allows a customer with no level recorded', () => {
    expect(canCreateReservationForClient(undefined).ok).toBe(true);
  });
});

describe('clientTrustWarning', () => {
  it('warns about a risk customer without blocking them', () => {
    expect(clientTrustWarning('risk')).toBe('workflow.clientRisk');
    expect(canCreateReservationForClient('risk').ok).toBe(true);
  });

  it('also has something to say about a blocked one', () => {
    expect(clientTrustWarning('blocked')).toBe('workflow.clientBlocked');
  });

  it('says nothing about an ordinary customer', () => {
    expect(clientTrustWarning('known')).toBe('');
    expect(clientTrustWarning(undefined)).toBe('');
  });
});

// ---------------------------------------------------------------------------
// Step 2 of the flow: the signal confirms the reservation
//
// Nothing implemented this. The payment service recalculated `paymentStatus`
// and left `reservationStatus` at `reserved` for good, so `confirmed` was a
// state the app could never reach — and the booking confirmation PDF, which
// requires it, could never be issued.
// ---------------------------------------------------------------------------

describe('reservationStatusAfterPayment', () => {
  it('confirms a reserved booking once the signal is fully paid', () => {
    expect(reservationStatusAfterPayment('reserved', true)).toBe('confirmed');
  });

  it('leaves it reserved while the signal is short', () => {
    expect(reservationStatusAfterPayment('reserved', false)).toBeNull();
  });

  it('never walks a reservation backwards', () => {
    for (const status of ['confirmed', 'delivered', 'returned', 'closed', 'cancelled'] as const) {
      expect(reservationStatusAfterPayment(status, true)).toBeNull();
    }
  });
});

// ---------------------------------------------------------------------------
// Una reserva sin señal nace confirmada
//
// `confirmed` significa «la entrada está resuelta», y la única vía hasta ahora
// era `reservationStatusAfterPayment()`, que corre **al registrar un cobro**.
// Sin señal no hay cobro, así que la reserva se quedaba en `reserved` de por
// vida y su justificante —que exige `confirmed`— no se podía emitir nunca.
// ---------------------------------------------------------------------------

describe('reservationStatusAfterInitialChange', () => {
  it('sin señal que pedir, confirma', () => {
    expect(reservationStatusAfterInitialChange('reserved', 0)).toBe('confirmed');
  });

  it('con señal pendiente, se queda como está', () => {
    expect(reservationStatusAfterInitialChange('reserved', 50)).toBeNull();
  });

  it('con la señal ya cobrada, confirma', () => {
    expect(reservationStatusAfterInitialChange('reserved', 50, 50)).toBe('confirmed');
  });

  /**
   * ⚠️ Solo avanza. Un alquiler ya entregado, devuelto o cerrado no se camina
   * hacia atrás por tocarle la señal — es la misma regla que protege
   * `reservationStatusAfterPayment()` de un cobro tardío.
   */
  it('no mueve una reserva que ya pasó de reservada', () => {
    for (const estado of ['confirmed', 'delivered', 'returned', 'closed', 'cancelled'] as const) {
      expect(reservationStatusAfterInitialChange(estado, 0)).toBeNull();
    }
  });
});

// ---------------------------------------------------------------------------
// El timeline y el parte a medias
//
// ⚠️ **La primera foto que se sube crea la inspección en Firestore con
// `status: 'draft'`.** Es lo que hace que este caso no sea raro: basta con abrir
// el parte de entrega, hacer una foto y salirse — algo que en la calle pasa
// solo, porque Android puede matar la pestaña mientras la cámara está abierta.
//
// El timeline miraba la **existencia** del documento, así que ese borrador
// marcaba «Entrega» como hecha: la reserva parecía entregada sin kilómetros, sin
// combustible y sin checklist. Los guards del mismo fichero ya comparaban contra
// `'completed'` desde siempre; el timeline era el único que contaba otra cosa, y
// es justo el que se lee de un vistazo.
// ---------------------------------------------------------------------------

describe('getReservationTimelineSteps — un borrador no es un paso dado', () => {
  const draftInspection = { status: 'draft' } as unknown as Inspection;

  const estadoDe = (ctx: WorkflowContext, key: string) =>
    getReservationTimelineSteps(ctx).find(s => s.key === key)?.state;

  it('una entrega en borrador NO marca el hito como completado', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation(),
      contract: signedContract,
      pickupInspection: draftInspection
    };
    expect(estadoDe(ctx, 'pickupCompleted')).not.toBe('completed');
  });

  it('completada sí lo marca', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation(),
      contract: signedContract,
      pickupInspection: completedInspection
    };
    expect(estadoDe(ctx, 'pickupCompleted')).toBe('completed');
  });

  it('una devolución en borrador tampoco', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'delivered' }),
      contract: signedContract,
      pickupInspection: completedInspection,
      returnInspection: draftInspection
    };
    expect(estadoDe(ctx, 'returnCompleted')).not.toBe('completed');
  });

  /**
   * ⚠️ El respaldo que hace falta conservar: en las tarjetas del panel las
   * inspecciones **no vienen cargadas**, y ahí quien contesta es el estado de la
   * reserva. Solo se mueve al completar el parte, así que como respaldo dice la
   * verdad — y sin él, exigir `'completed'` habría dejado el panel enseñando
   * pasos sin dar en reservas ya entregadas.
   */
  it('sin inspecciones cargadas manda el estado de la reserva', () => {
    const entregada: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'delivered' }),
      contract: signedContract
    };
    expect(estadoDe(entregada, 'pickupCompleted')).toBe('completed');

    const devuelta: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'returned' }),
      contract: signedContract
    };
    // ⚠️ Este es el que además ARREGLA algo: el respaldo estaba escrito en el
    // paso de la entrega y no en el de la devolución, así que una reserva
    // `returned` sin inspecciones cargadas enseñaba los dos hitos sin dar.
    expect(estadoDe(devuelta, 'pickupCompleted')).toBe('completed');
    expect(estadoDe(devuelta, 'returnCompleted')).toBe('completed');
  });

  /**
   * Y lo que el borrador NO puede hacer: dejar pasar al siguiente paso. Esto ya
   * era así —`canStartReturn()` siempre miró el estado— y se fija aquí porque es
   * la mitad que impide que un parte a medias entregue el coche de verdad.
   */
  it('con la entrega en borrador no se puede empezar la devolución', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'delivered' }),
      contract: signedContract,
      pickupInspection: draftInspection
    };
    expect(canStartReturn(ctx).ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Los TEXTOS del timeline, que es donde se leen los hitos de un vistazo.
//
// Los cuatro casos de abajo salieron de una revisión adversarial del propio
// arreglo, y ninguno da error en ninguna parte: el paso se pinta, el estado es
// el que toca, y lo único que falla es lo que el operador lee.
// ---------------------------------------------------------------------------

describe('getReservationTimelineSteps — los pasos bloqueados dicen QUÉ falta', () => {
  const pasoDe = (ctx: WorkflowContext, key: string) =>
    getReservationTimelineSteps(ctx).find((s) => s.key === key);

  it('con solo el resto sin cobrar, no enumera el contrato ni la fianza', () => {
    // Antes: «Falta contrato firmado, resto pagado y fianza cobrada» con el
    // contrato firmado y la fianza cobrada tres filas encima.
    const ctx: WorkflowContext = {
      reservation: makeReservation({
        remainingPayment: { requiredAmount: 400, paidAmount: 0 }
      } as Partial<Reservation>),
      contract: signedContract
    };
    const paso = pasoDe(ctx, 'pickupCompleted');
    expect(paso?.state).toBe('blocked');
    expect(paso?.blockedReasonKey).toBe('workflow.missingRemainingPayment');
  });

  it('con solo el contrato sin firmar, no afirma que falte dinero', () => {
    const ctx: WorkflowContext = { reservation: makeReservation(), contract: undefined };
    const paso = pasoDe(ctx, 'pickupCompleted');
    expect(paso?.state).toBe('blocked');
    expect(paso?.blockedReasonKey).toBe('workflow.missingSignature');
  });

  /**
   * ⚠️ **Un paso bloqueado SIN motivo es peor que uno con un motivo malo.**
   * `reasonOf()` devuelve cadena vacía cuando el guard permite, y la plantilla
   * pinta el motivo con un `@if`: el paso salía con su candado y sin una palabra
   * que lo explicara, encima de un botón «Cerrar reserva» habilitado.
   */
  it('si cerrar YA se puede, el paso no sale bloqueado', () => {
    const ctx: WorkflowContext = {
      // Contrato firmado en papel: el workflow propone generar el enlace de
      // firma, así que la siguiente acción no es cerrar — y cerrar ya se puede.
      reservation: makeReservation({
        reservationStatus: 'returned',
        deposit: { requiredAmount: 300, paidAmount: 300, returnedAmount: 300, retainedAmount: 0 }
      } as Partial<Reservation>),
      contract: undefined,
      pickupInspection: completedInspection,
      returnInspection: completedInspection
    };
    const paso = pasoDe(ctx, 'reservationClosed');
    expect(paso?.state).not.toBe('blocked');
  });

  it('y si de verdad está bloqueado, siempre lleva motivo', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({ reservationStatus: 'confirmed' }),
      contract: signedContract
    };
    const paso = pasoDe(ctx, 'reservationClosed');
    expect(paso?.state).toBe('blocked');
    expect(paso?.blockedReasonKey).toBeTruthy();
    // Y el motivo dice qué falta, no que no se puede: una tautología sobre el
    // paso llamado «Reserva cerrada» no aporta nada.
    expect(paso?.blockedReasonKey).toBe('workflow.missingReturn');
  });

  it('NINGÚN paso bloqueado se queda sin motivo, en ningún estado', () => {
    // El control general: si algún día otra rama vuelve a preguntar a un guard
    // que permite, este test lo caza sin que nadie escriba el caso.
    const estados = ['reserved', 'confirmed', 'delivered', 'returned'] as const;
    for (const estado of estados) {
      for (const contract of [undefined, signedContract]) {
        for (const ret of [undefined, completedInspection]) {
          const ctx: WorkflowContext = {
            reservation: makeReservation({ reservationStatus: estado }),
            contract,
            pickupInspection: completedInspection,
            returnInspection: ret
          };
          for (const paso of getReservationTimelineSteps(ctx)) {
            if (paso.state === 'blocked') {
              expect(paso.blockedReasonKey, `${estado}/${paso.key} sin motivo`).toBeTruthy();
            }
          }
        }
      }
    }
  });
});

describe('getReservationTimelineSteps — un hito cumplido dice POR QUÉ lo está', () => {
  const rotuloDe = (ctx: WorkflowContext, key: string) =>
    getReservationTimelineSteps(ctx).find((s) => s.key === key)?.labelKey;

  it('la señal RENUNCIADA no se rotula «cobrada»', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({
        initialPayment: { requiredAmount: 0, paidAmount: 0, status: 'waived' }
      } as Partial<Reservation>),
      contract: signedContract
    };
    expect(rotuloDe(ctx, 'initialPaymentPaid')).toBe('reservations.timeline.initialPaymentWaived');
  });

  it('la señal COBRADA sí', () => {
    expect(rotuloDe(readyForPickup(), 'initialPaymentPaid')).toBe(
      'reservations.timeline.initialPaymentPaid'
    );
  });

  it('la fianza EXENTA no se rotula «cobrada»', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({
        deposit: {
          requiredAmount: 0,
          paidAmount: 0,
          returnedAmount: 0,
          retainedAmount: 0,
          waivedReason: 'Cliente conocido'
        }
      } as Partial<Reservation>),
      contract: signedContract
    };
    expect(rotuloDe(ctx, 'depositPaid')).toBe('reservations.timeline.depositWaived');
  });

  it('y un resto que nunca existió tampoco', () => {
    const ctx: WorkflowContext = {
      reservation: makeReservation({
        initialPayment: { requiredAmount: 500, paidAmount: 500 },
        remainingPayment: { requiredAmount: 0, paidAmount: 0 }
      } as Partial<Reservation>),
      contract: signedContract
    };
    expect(rotuloDe(ctx, 'remainingPaymentPaid')).toBe(
      'reservations.timeline.remainingPaymentNotDue'
    );
  });
});

/**
 * Sin documento no hay contrato.
 *
 * ⚠️ **Es la mitad de pantalla de un guard que vive en los DOS lados.** El que
 * de verdad lo impide es `generateContractPdf`, porque una pestaña vieja o una
 * llamada directa al callable no pasan por aquí. Lo que se prueba en este
 * fichero es la decisión; que el backend la repita está en su propio código.
 */
describe('canGenerateContract — el documento del arrendatario', () => {
  const conDni = (documentNumber?: string) =>
    ({ documentNumber }) as unknown as Client;

  const ctx = (opts: { snapshot?: string; cliente?: Client | null }): WorkflowContext => ({
    reservation: makeReservation({
      clientSnapshot: { fullName: 'Marius Ionescu', documentNumber: opts.snapshot }
    } as unknown as Partial<Reservation>),
    ...(opts.cliente !== undefined ? { client: opts.cliente } : {})
  });

  /**
   * ⚠️ El caso que esto existe para parar: el PDF imprime la línea del
   * documento **solo si existe**, así que sin él salía un contrato que
   * identificaba al arrendatario solo por su nombre, y en silencio.
   */
  it('se niega si no hay documento por ninguna parte', () => {
    const d = canGenerateContract(ctx({}));
    expect(d.ok).toBe(false);
    expect(reasonOf(d)).toBe('workflow.clientDocumentMissing');
  });

  it('deja generar cuando el cliente lo tiene', () => {
    expect(canGenerateContract(ctx({ cliente: conDni('X1234567L') })).ok).toBe(true);
  });

  /**
   * ⚠️ **El caso que hace esto utilizable, y el que se rompería mirando solo el
   * snapshot.** El flujo normal es crear la reserva con lo que trae la web
   * —nombre y teléfono— y completar el DNI después: si el guard mirase el
   * snapshot congelado, arreglar la ficha no desbloquearía el contrato nunca.
   */
  it('la ficha VIVA desbloquea aunque el snapshot naciera vacío', () => {
    expect(canGenerateContract(ctx({ snapshot: undefined, cliente: conDni('X1234567L') })).ok)
      .toBe(true);
  });

  /**
   * ⚠️ El respaldo: no todas las pantallas cargan el cliente. Sin él, una
   * reserva antigua creada con DNI sigue dejando generar su contrato — que es
   * además lo que hará el backend, porque compone con el mismo orden
   * (`c.documentNumber || snapshot.documentNumber`).
   */
  it('cae al snapshot cuando la pantalla no ha cargado el cliente', () => {
    expect(canGenerateContract(ctx({ snapshot: '12345678Z' })).ok).toBe(true);
  });

  it('un documento en blanco no cuenta como documento', () => {
    expect(canGenerateContract(ctx({ snapshot: '   ', cliente: conDni('  ') })).ok).toBe(false);
  });

  /**
   * El orden de los motivos: un contrato ya firmado se rechaza por eso y no por
   * el DNI. Si no, al operador se le mandaría a arreglar una ficha que no es el
   * problema.
   */
  it('un contrato firmado se rechaza por estar firmado, no por el DNI', () => {
    const d = canGenerateContract({ ...ctx({}), contract: signedContract });
    expect(reasonOf(d)).toBe('workflow.contractAlreadySigned');
  });
});
