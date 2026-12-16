import { Injectable, inject } from '@angular/core';
import { Firestore, CollectionReference, arrayUnion, collection, deleteField, doc, updateDoc, getDoc, getDocs, onSnapshot, query, orderBy, where, limit, serverTimestamp, writeBatch, QueryConstraint } from '@angular/fire/firestore';
import { Observable, from, firstValueFrom } from 'rxjs';
import { map, first } from 'rxjs/operators';
import { Vehicle } from '@shared/models/vehicle.model';
import { VehicleService } from '@features/vehicles/services/vehicle.service';
import {
  Reservation,
  ReservationStatus,
  BLOCKING_STATUSES,
  ReservationPricingSnapshot,
  ReservationDeliveryFees,
  ReservationNote,
  WorkflowException,
  AdditionalDriver
} from '@shared/models/reservation.model';
import { Client } from '@shared/models/client.model';
import { 
  calculateCalendarDays, 
  toTimestamp, 
  toDate,
  dateRangesOverlap 
} from '@shared/utils/reservation-date.util';
import {
  calculateBasePrice,
  chargesVat,
  resolveRentalPrice
} from '@shared/utils/pricing.util';
import { buildDeposit } from '@shared/utils/deposit.util';
import { deliveryFeeBreakdown } from '@shared/utils/pricing.util';
import {
  avisoDeCoche,
  fleetAvailability,
  papelCaducado,
  type MaintenanceDue
} from '@shared/utils/vehicle-availability.util';
import type {
  MaintenanceStatus,
  MaintenanceType,
  VehicleMaintenance
} from '@shared/models/vehicle-maintenance.model';
// ⚠️ `VehicleMaintenanceService` ya no se inyecta aquí: su `papelCaducadoDe()`
// servía para BLOQUEAR por ITV o seguro, y desde el 1 de diciembre de 2026 eso
// solo avisa. El buscador usa la regla pura con los mantenimientos que ya trae.
import { VehicleBlockService } from '@features/vehicles/services/vehicle-block.service';
import type { VehicleBlock } from '@shared/models/vehicle-block.model';
import { blockForRange } from '@shared/utils/vehicle-block.util';
import { ownerShareSnapshotOf } from '@shared/utils/owner-share.util';
import { CollaboratorService } from '@features/collaborators/services/collaborator.service';
import { SettingsService } from '@features/settings/services/settings.service';
import {
  buildInitialPayment,
  initialPaymentStatus,
  roundMoney
} from '@shared/utils/payment-summary.util';
import {
  adoptedSignalFields,
  canAdoptSignalPayment,
  netPaidOf,
  type AdoptableSignal
} from '@shared/utils/signal-adoption.util';
import { buildReservationNote } from '@shared/utils/reservation-note.util';
import {
  ASSIGNABLE_TYPES,
  assignedPaymentFields,
  canAssignPayment,
  choqueDeConcepto
} from '@shared/utils/payment-assign.util';
import { Payment, PaymentType } from '@shared/models/payment.model';
import { cleanForFirestore } from '@shared/utils/firestore-clean.util';
import { APP_DEFAULTS } from '@shared/constants/app.constants';
import { PaymentService } from '@features/payments/services/payment.service';
import { InspectionService } from '@features/inspections/services/inspection.service';
import { AuthService } from '@core/auth/auth.service';
import {
  WorkflowContext,
  canCloseReservation as assertCanClose,
  canWithException,
  canCreateReservationForClient,
  buildWorkflowException,
  reservationStatusAfterInitialChange,
  ExceptionableAction
} from '@shared/utils/reservation-workflow.util';
import { PermissionsService } from '@core/auth/permissions.service';
import { StorageService } from '@core/firebase/storage.service';
import { TranslateService } from '@core/i18n/translate.service';
import {
  canEditField,
  EditableField,
  initialPaymentProblem,
  redistributeInitialPayment,
  requiresNewContract
} from '@shared/utils/reservation-edit.util';
import { ContractService } from '@features/contracts/services/contract.service';

/**
 * Lo que se puede pedir cambiar de una reserva ya creada.
 *
 * ⚠️ **Es una lista cerrada y no un `Partial<Reservation>`.** Abierto —lo que
 * aceptaba el viejo `updateReservation()`— deja escribir `reservationStatus`,
 * `contractInfo` o `ownerShareSnapshot` desde cualquier llamada, saltándose el
 * workflow y las reglas de Firestore. Aquí solo entra lo que un operador
 * negocia con el cliente.
 */
export interface ReservationEdit {
  /** La ficha entera del cliente nuevo: el snapshot se rehace desde ella. */
  client?: Client;
  pickupDateTime?: Date;
  returnDateTime?: Date;
  /**
   * Dónde se entrega y dónde se devuelve el coche.
   *
   * ⚠️ **Se aceptan vacíos a propósito.** Una cadena vacía no es «deja lo que
   * había» —eso es `undefined`—, es «quita el lugar», y hay reservas donde no
   * procede ninguno. Desde que el asistente los rellena solos, el operador
   * tiene que poder quitarlos: si un vacío se leyera como «sin cambios», el
   * texto por defecto se quedaría impreso para siempre.
   */
  pickupLocation?: string;
  returnLocation?: string;
  /**
   * Precio acordado a mano, **NETO** como en la creación. `null` lo retira y
   * devuelve la reserva a la tarifa con su descuento de fidelidad.
   */
  agreedNetPrice?: number | null;
  depositRequired?: number;
  /** Obligatorio si la fianza queda en 0. Lo exige `buildDeposit`. */
  depositWaivedReason?: string;
  /** Puede ser 0: «no se pide señal». */
  initialPaymentRequired?: number;
  /**
   * El alquiler pasa a cobrarse **sin IVA**, o vuelve a llevarlo.
   *
   * Descongela `pricingSnapshot.vatRate` a propósito — es la única cosa que lo
   * hace—, y solo mientras no se haya cobrado nada del alquiler: ver
   * `canEditField('vatExempt')`.
   */
  vatExempt?: boolean;
  /**
   * Entrega y recogida a domicilio, en **neto**. `undefined` deja lo que haya;
   * un trayecto a 0 deja de cobrarse y su fila se cancela.
   */
  deliveryFees?: ReservationDeliveryFees;
  additionalDrivers?: AdditionalDriver[];
}

export interface ReservationEditResult {
  /** Qué cambió de verdad. Vacío si se guardó sin tocar nada. */
  changed: EditableField[];
  /**
   * El contrato firmado ya no dice la verdad y hay que rehacerlo.
   *
   * ⚠️ **Esto no lo hace el servicio solo**, y es deliberado: sustituir un
   * contrato firmado obliga a que el cliente vuelva a firmar, y eso es una
   * decisión del operador delante del cliente, no un efecto secundario de
   * guardar un formulario.
   */
  requiresNewContract: boolean;
}

/**
 * El precio acordado a mano que tiene HOY la reserva, o `null` si no hay
 * ninguno y manda la tarifa.
 *
 * ⚠️ **Exportada para que el formulario y el servicio pregunten lo mismo.** El
 * formulario la usa al precargarse y `changedFields()` al comparar; escrita dos
 * veces, la primera vez que discrepen una pantalla dirá que no se cambió nada y
 * la otra que sí.
 */
/**
 * Los importes de entrega tal y como se guardan: números limpios o nada.
 *
 * ⚠️ **Devuelve `undefined` cuando no se cobra ningún trayecto**, y no un objeto
 * con dos ceros. Un `{ pickupFee: 0, returnFee: 0 }` en todas las reservas es
 * ruido en Firestore que además se lee como «aquí hay servicio a domicilio» al
 * mirar el documento. La ausencia del campo es la forma honesta de decir que no
 * lo hay — la misma idea que «un concepto a 0 no genera fila».
 */
function normalizeDeliveryFees(
  fees: ReservationDeliveryFees | undefined
): ReservationDeliveryFees | undefined {
  const ida = Math.max(0, roundMoney(Number(fees?.pickupFee) || 0));
  const vuelta = Math.max(0, roundMoney(Number(fees?.returnFee) || 0));
  if (ida <= 0 && vuelta <= 0) return undefined;
  return { pickupFee: ida, returnFee: vuelta };
}

export function agreedNetPriceOf(r: Reservation): number | null {
  const snap = r.pricingSnapshot;
  // El marcador explícito manda; `manualAdjustment` es el de las reservas
  // anteriores al 19 de septiembre de 2026, donde un ajuste de 0 solo podía
  // significar que no hubo precio a mano. Ver `priceOverridden` en el modelo.
  const pactado = snap?.priceOverridden ?? !!snap?.manualAdjustment;
  if (!pactado) return null;
  return snap?.netPrice === undefined ? null : roundMoney(snap.netPrice);
}

/** El snapshot del arrendatario, con los mismos campos que en la creación. */
function clientSnapshotOf(client: Client) {
  return {
    fullName: client.fullName,
    phone: client.phone,
    email: client.email,
    documentNumber: client.documentNumber
  };
}

/**
 * Qué campos cambian **de verdad**.
 *
 * ⚠️ Un campo que llega igual que estaba no es un cambio, y tratarlo como tal
 * tiene una consecuencia concreta: abrir el formulario de una reserva con la
 * fianza ya cobrada y guardarlo sin tocar nada fallaría con «la fianza ya está
 * cobrada», porque el importe viaja en la petición aunque nadie lo escribiera.
 */
function changedFields(actual: Reservation, edit: ReservationEdit): EditableField[] {
  const out: EditableField[] = [];
  if (edit.client && edit.client.id !== actual.clientId) out.push('client');
  if (edit.pickupDateTime && !sameInstant(edit.pickupDateTime, actual.pickupDateTime)) {
    out.push('pickupDateTime');
  }
  if (edit.returnDateTime && !sameInstant(edit.returnDateTime, actual.returnDateTime)) {
    out.push('returnDateTime');
  }
  /**
   * Los dos lugares van en un solo campo editable porque el formulario los
   * enseña juntos y las restricciones son las mismas.
   *
   * ⚠️ **Se comparan recortados y contra `?? ''`.** Una reserva antigua no
   * tiene el campo escrito, así que sin el respaldo `undefined !== ''` contaría
   * como cambio al abrir y guardar sin tocar nada — y `locations` está en la
   * lista de campos impresos, o sea que la pantalla pediría rehacer y volver a
   * firmar un contrato por un cambio que nadie hizo. Es el mismo cuidado que
   * con el precio acordado y con el IVA.
   */
  const lugarCambiado =
    (edit.pickupLocation !== undefined &&
      edit.pickupLocation.trim() !== (actual.pickupLocation ?? '').trim()) ||
    (edit.returnLocation !== undefined &&
      edit.returnLocation.trim() !== (actual.returnLocation ?? '').trim());
  if (lugarCambiado) out.push('locations');
  if (edit.agreedNetPrice !== undefined) {
    /**
     * ⚠️ **«Sin precio acordado» no es lo mismo que «el neto de la tarifa».**
     * Comparando contra `netPrice` a secas, una reserva sin precio a mano daba
     * `null !== 250` y se contaba como cambio de precio **sin que nadie tocara
     * el campo**: recalculaba de más y, lo que importa, marcaba la reserva como
     * «hay que rehacer el contrato» por un cambio que no existió.
     *
     * Lo que hubo antes es un precio acordado **solo si hay
     * `manualAdjustment`**, que es lo mismo que mira el formulario al
     * precargarse. Las dos preguntas tienen que ser la misma o discrepan.
     */
    const anterior = agreedNetPriceOf(actual);
    const pedido = edit.agreedNetPrice === null ? null : roundMoney(edit.agreedNetPrice);
    if (pedido !== anterior) out.push('agreedPrice');
  }
  if (
    edit.depositRequired !== undefined &&
    roundMoney(edit.depositRequired) !== roundMoney(actual.deposit?.requiredAmount ?? 0)
  ) {
    out.push('depositAmount');
  }
  if (
    edit.initialPaymentRequired !== undefined &&
    roundMoney(edit.initialPaymentRequired) !==
      roundMoney(actual.initialPayment?.requiredAmount ?? 0)
  ) {
    out.push('initialPaymentAmount');
  }
  // Se compara contra el hecho, no contra la bandera: lo que hay guardado es un
  // tipo, y «sin IVA» es ese tipo a 0. Así una reserva que ya estaba exenta y
  // se guarda sin tocar la casilla no cuenta como cambio — el mismo cuidado que
  // con el precio acordado.
  if (
    edit.vatExempt !== undefined &&
    edit.vatExempt === chargesVat(actual.pricingSnapshot ?? {})
  ) {
    out.push('vatExempt');
  }
  // Se comparan los dos trayectos por separado, que es como se pactan. El
  // objeto ausente y el objeto con dos ceros son lo mismo aquí: no se cobra
  // nada, así que abrir y guardar sin tocar no cuenta como cambio.
  if (edit.deliveryFees !== undefined) {
    const antes = actual.deliveryFees;
    const mismo =
      roundMoney(Number(edit.deliveryFees.pickupFee) || 0) ===
        roundMoney(Number(antes?.pickupFee) || 0) &&
      roundMoney(Number(edit.deliveryFees.returnFee) || 0) ===
        roundMoney(Number(antes?.returnFee) || 0);
    if (!mismo) out.push('deliveryFees');
  }
  if (edit.additionalDrivers && !sameDrivers(edit.additionalDrivers, actual.additionalDrivers)) {
    out.push('additionalDrivers');
  }
  return out;
}

function sameInstant(a: Date, b: unknown): boolean {
  const otra = toDate(b);
  return a.getTime() === otra.getTime();
}

function sameDrivers(a: AdditionalDriver[], b?: AdditionalDriver[]): boolean {
  const norm = (list?: AdditionalDriver[]) =>
    JSON.stringify(
      (list || []).map((d) => [
        d.fullName || '',
        d.documentNumber || '',
        d.drivingLicenseNumber || ''
      ])
    );
  return norm(a) === norm(b);
}

/**
 * El texto de la nota interna: «Reserva modificada: precio, señal».
 *
 * ⚠️ **Se resuelve AQUÍ, no se guarda como clave.** Las notas internas son
 * texto libre —se pintan tal cual, sin pasar por el pipe— y son un histórico:
 * se escriben una vez y se leen dentro de meses. Guardada como clave salía
 * literalmente `reservations.edit.note: agreedPrice, initialPaymentAmount` en
 * la ficha, que no le dice nada a nadie.
 *
 * Queda en el idioma en que trabajaba quien la escribió, que es lo correcto
 * para un histórico: dice lo que esa persona vio.
 */
function describeEdit(changed: EditableField[], t: TranslateService): string {
  const nombres = changed.map((f) => t.translate(`reservations.edit.fields.${f}`));
  return `${t.translate('reservations.edit.note')}: ${nombres.join(', ')}`;
}

export interface VehicleAvailabilityResult {
  vehicleId: string;
  vehicle: Vehicle;
  available: boolean;
  totalDays: number;
  pricing: ReservationPricingSnapshot | null;
  conflictReservationId?: string;
  conflictMessage?: string;
  /**
   * Cuándo caduca el papel de circulación, para enseñarlo al lado del aviso.
   *
   * Viaja como fecha y no dentro de la frase: el mensaje es una clave i18n y la
   * fecha la formatea la plantilla en el idioma que toque.
   */
  blockingDueDate?: Date;
  /**
   * Un aviso sobre el coche que **no impide alquilarlo**: un mantenimiento
   * vencido, un coche marcado en taller o —desde el 1 de diciembre de 2026— la
   * ITV o el seguro caducados.
   *
   * ⚠️ **Esa raya se ha movido DOS veces y conviene saberlo antes de moverla
   * otra.** Nació avisando; el 21 de septiembre de 2026 la ITV y el seguro
   * pasaron a bloquear a petición de Dorel (*«que yo no pueda alquilar el coche
   * pasada esta fecha hasta no hacer la itv»*); y el 1 de diciembre de 2026
   * volvieron a avisar, también a petición suya: *«no bloqueamos por algo que a
   * futuro se resuelve en una hora»*. Hoy no bloquea nada de esto: lo que
   * aparta un coche de unas fechas son las reservas y los días apartados a mano.
   *
   * Lo que no cambia es que el operador **no puede no saberlo**: hasta el 11 de
   * septiembre de 2026 el asistente ofrecía el coche sin decir nada, mientras el
   * correo de las 9:00 afirmaba que «el coche no se puede alquilar». La frase y
   * el hecho se deciden juntos.
   */
  warningMessage?: string;
  /**
   * Si el aviso va en **rojo**.
   *
   * ⚠️ Solo lo enciende un papel de circulación caducado. Lo decide
   * `avisoDeCoche()`, con su porqué: un rojo que cubre también el cambio de
   * aceite deja de leerse.
   */
  warningIsSevere?: boolean;
}

@Injectable({ providedIn: 'root' })
export class ReservationService {
  private firestore = inject(Firestore);
  private permissions = inject(PermissionsService);
  private reservationsRef: CollectionReference;
  private vehicleService = inject(VehicleService);
  private vehicleBlockService = inject(VehicleBlockService);
  private paymentService = inject(PaymentService);
  // Solo para leer el contrato vigente al editar. `contract.service.ts` no
  // importa este servicio, así que no hay ciclo.
  private contractService = inject(ContractService);
  private translate = inject(TranslateService);
  private collaboratorService = inject(CollaboratorService);
  private inspectionService = inject(InspectionService);
  private authService = inject(AuthService);
  private settingsService = inject(SettingsService);
  private storageService = inject(StorageService);

  /**
   * El tipo de IVA con el que nace una reserva.
   *
   * Sale de Ajustes y **se congela en el snapshot**: una subida futura del tipo
   * general no puede mover un contrato ya firmado. El servicio lo lee por su
   * cuenta y no se fía del que traiga la pantalla, igual que recalcula el precio
   * en vez de fiarse de la cifra que enseñó la UI.
   *
   * ⚠️ **`vatExempt` lo pone a 0, y eso es todo lo que hay que guardar.** Un
   * tipo de cero es la forma que tiene una reserva de decir «aquí no hay IVA»:
   * la aritmética sale sola y `chargesVat()` decide con el mismo dato qué
   * imprimen el contrato y el presupuesto. Ver la nota de `chargesVat`.
   */
  private currentVatRate(vatExempt?: boolean): number {
    return vatExempt ? 0 : this.settingsService.settings().vatRate;
  }

  constructor() {
    this.reservationsRef = collection(this.firestore, 'reservations');
  }

  /**
   * Removes `undefined` before writing. Delegates to the shared cleaner, which
   * also strips `undefined` from inside arrays — the local version returned
   * arrays untouched — and leaves Firestore sentinels alone.
   *
   * Nulls are kept: this service writes them meaningfully.
   */
  private cleanData<T>(data: T): T {
    return cleanForFirestore(data);
  }

  /**
   * Get all reservations.
   */
  /**
   * Todas las reservas, de la recogida más antigua a la más reciente.
   *
   * ⚠️ **El tope es OPCIONAL, y eso no es pereza: es que la mayoría de quienes
   * llaman aquí NO pueden recibir una lista recortada.** Son ocho, y tres se
   * romperían en silencio:
   *
   * - `collaborator-detail` deriva de aquí **lo que se le debe al propietario**
   *   de un coche cedido. Con la lista cortada, las reservas cerradas que se
   *   queden fuera no generan devengo y el colaborador aparece cobrando menos
   *   de lo que le corresponde — sin ningún error por ninguna parte.
   * - El **calendario** pinta un mes: recortando por número, el mes sale con
   *   huecos.
   * - **Eventos** deriva de aquí las entregas y devoluciones próximas.
   *
   * Lo que esos tres necesitan no es un tope sino un **rango de fechas**, y eso
   * pide índices compuestos nuevos. Está anotado; hoy se cambia solo el
   * listado, que es donde el tope sí es la respuesta correcta.
   */
  getReservations(tope?: number): Observable<Reservation[]> {
    /**
     * ⚠️ **La dirección sigue al TOPE, y sin eso el tope recortaba por el lado
     * que no es.**
     *
     * Con `asc` y `limit(N)` lo que llega son las N reservas **más antiguas**,
     * y la pantalla que lo usa —el listado— las reordena después para enseñar
     * las recientes primero: o sea que ordenaba al revés un conjunto que ya
     * venía mal elegido. Pasados los 50 alquileres, lo nuevo deja de salir y la
     * lista se queda enseñando el principio de la historia, con un botón de
     * «cargar más antiguas» que no puede traerlo.
     *
     * Hoy no muerde —13 reservas en producción, medido el 16 de diciembre de
     * 2026, y `PAGINA` son 50—, y por eso se arregla ahora: cuando empiece a
     * morder, lo hará en silencio.
     *
     * ⚠️ **Sin tope se queda `asc`, y no es por compatibilidad**: el
     * calendario, Eventos y la ficha de un colaborador llaman sin él y lo que
     * necesitan es un recorrido cronológico. Ninguno de ellos pasa tope
     * —comprobado—, así que esto no los toca.
     */
    const direccion = tope ? 'desc' : 'asc';
    // El tipo se anota: sin él TypeScript lo deduce del primer elemento
    // —`QueryOrderByConstraint`— y no deja añadir el `limit`.
    const restricciones: QueryConstraint[] = [orderBy('pickupDateTime', direccion)];
    if (tope) restricciones.push(limit(tope));
    const q = query(this.reservationsRef, ...restricciones);
    return from(getDocs(q)).pipe(
      map(snapshot => snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation)))
    );
  }

  /**
   * Get all reservations for a specific client.
   * NOTE: Firestore may require a composite index for vehicleId + clientId + pickupDateTime.
   */
  getReservationsByClient(clientId: string): Observable<Reservation[]> {
    const q = query(
      this.reservationsRef,
      where('clientId', '==', clientId),
      orderBy('pickupDateTime', 'desc')
    );
    return from(getDocs(q)).pipe(
      map(snapshot => snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation)))
    );
  }

  /**
   * Get all reservations for a specific vehicle.
   * NOTE: Firestore may require a composite index for vehicleId + pickupDateTime.
   */
  getReservationsByVehicle(vehicleId: string): Observable<Reservation[]> {
    const q = query(
      this.reservationsRef,
      where('vehicleId', '==', vehicleId),
      orderBy('pickupDateTime', 'desc')
    );
    return from(getDocs(q)).pipe(
      map(snapshot => snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Reservation)))
    );
  }

  /**
   * Get reservation by ID.
   */
  /**
   * Live subscription to a single reservation.
   *
   * The detail view changes underneath the operator while they work: signing a
   * contract updates `contractStatus`, completing an inspection moves
   * `reservationStatus`. With a one-shot `getDoc()` the screen kept showing
   * "Pendiente de firma" after the customer had already signed on their phone.
   */
  getReservationById(id: string): Observable<Reservation | null> {
    const docRef = doc(this.firestore, `reservations/${id}`);
    return new Observable<Reservation | null>((subscriber) => {
      const unsubscribe = onSnapshot(
        docRef,
        (snap) => {
          subscriber.next(snap.exists() ? ({ id: snap.id, ...snap.data() } as Reservation) : null);
        },
        (error) => subscriber.error(error)
      );
      return () => unsubscribe();
    });
  }

  /**
   * Check if a vehicle is available for given dates.
   */
  async checkVehicleAvailability(
    vehicleId: string,
    pickupDateTime: Date,
    returnDateTime: Date,
    /**
     * La reserva que se está **editando**, para que no se encuentre a sí misma.
     *
     * ⚠️ Sin esto, cambiar las fechas de una reserva es imposible: la propia
     * reserva sigue en `reservations` con sus fechas viejas y un estado que
     * bloquea, así que se solapa consigo misma y la comprobación responde
     * «ya existe una reserva para estas fechas». Y el mensaje señalaría al
     * operador un conflicto con una reserva que es la que tiene delante.
     */
    excludeReservationId?: string
  ): Promise<{ available: boolean; conflictId?: string; conflictMessage?: string }> {
    // Get all reservations for this vehicle
    const q = query(
      this.reservationsRef, 
      where('vehicleId', '==', vehicleId)
    );
    const snapshot = await getDocs(q);
    
    
    for (const docSnap of snapshot.docs) {
      const reservation = docSnap.data() as Reservation;

      // La reserva que se está editando no compite consigo misma.
      if (excludeReservationId && docSnap.id === excludeReservationId) {
        continue;
      }

      // Skip non-blocking statuses
      if (!BLOCKING_STATUSES.includes(reservation.reservationStatus)) {
        continue;
      }
      
      // Check for overlap
      const existingPickup = toDate(reservation.pickupDateTime);
      const existingReturn = toDate(reservation.returnDateTime);
      
      if (dateRangesOverlap(existingPickup, existingReturn, pickupDateTime, returnDateTime)) {
        return {
          available: false,
          conflictId: docSnap.id,
          // Clave i18n, no una frase. Antes era español duro **y** metía el
          // valor crudo del enum entre paréntesis: al operador le salía
          // «Ya existe una reserva (reserved) para estas fechas». El estado en
          // inglés no le dice nada a quien atiende el mostrador, y la frase no
          // se traducía en los otros dos idiomas.
          conflictMessage: 'reservations.availability.conflict'
        };
      }
    }

    /**
     * Y los días que alguien haya apartado a mano.
     *
     * ⚠️ **Va DESPUÉS del cruce de fechas y antes de devolver disponible**,
     * porque esta función es la última que pregunta antes de escribir: la
     * llaman la creación, la edición de fechas y el commit con las filas de
     * cobro. Si solo lo mirase el buscador, una reserva creada por cualquier
     * otro camino —editar las fechas de una existente, por ejemplo— se
     * colocaría encima de unos días apartados sin que nada avisara. Es la misma
     * lección de `fleetAvailability()`: las dos autoridades tienen que
     * contestar lo mismo.
     *
     * ⚠️ **Aquí ya NO se miran la ITV ni el seguro.** Hasta el 1 de diciembre
     * de 2026 un papel caducado devolvía `available: false` y tumbaba los tres
     * caminos de escritura. Lo revocó Dorel: *«no bloqueamos por algo que a
     * futuro se resuelve en una hora. que la gente reserve y luego ya yo pasaré
     * la itv o pagaré el seguro renovado… avisar sí, con rojo»*. El aviso sigue
     * saliendo en el buscador y en la ficha; lo que ya no hace es impedir.
     */
    const bloqueos = await this.vehicleBlockService.listByVehicle(vehicleId);
    const apartado = blockForRange(bloqueos, pickupDateTime, returnDateTime);
    if (apartado) {
      return { available: false, conflictMessage: 'reservations.availability.vehicleBlocked' };
    }

    return { available: true };
  }

  /**
   * Search availability for all vehicles.
   */
  async searchAvailability(
    pickupDateTime: Date,
    returnDateTime: Date
  ): Promise<VehicleAvailabilityResult[]> {
    // Get total days
    const totalDays = calculateCalendarDays(pickupDateTime, returnDateTime);
    if (totalDays <= 0) {
      throw new Error('Invalid dates: return must be after pickup');
    }

    // Get all vehicles
    const vehicles = await new Promise<Vehicle[]>((resolve) => {
      this.vehicleService.getVehicles().subscribe(v => resolve(v));
    });

    // Get all reservations
    const q = query(this.reservationsRef);
    const reservationSnapshot = await getDocs(q);
    const reservations = reservationSnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    } as Reservation));

    /**
     * Los mantenimientos abiertos de toda la flota, por coche.
     *
     * ⚠️ **Se filtra por fecha en memoria.** `nextDueDate` es opcional y un
     * `orderBy` sobre un campo opcional deja fuera, sin avisar, a los que no lo
     * llevan — es lo que hizo desaparecer una reparación de la ficha de un coche
     * (M-40). Aquí serían justo los que hay que enseñar.
     */
    const ahora = Date.now();
    const pendientesPorVehiculo = new Map<string, MaintenanceDue[]>();
    const vencidosPorVehiculo = new Set<string>();
    try {
      const mantenimientos = await getDocs(
        query(
          collection(this.firestore, 'vehicleMaintenance'),
          where('status', 'in', ['pending', 'scheduled', 'overdue'])
        )
      );
      for (const d of mantenimientos.docs) {
        const m = d.data() as Partial<VehicleMaintenance>;
        if (!m.vehicleId) continue;
        const cuando = m.nextDueDate ? toDate(m.nextDueDate) : null;
        const lista = pendientesPorVehiculo.get(m.vehicleId) ?? [];
        lista.push({
          type: m.type as MaintenanceType,
          status: m.status as MaintenanceStatus,
          dueDate: cuando && !isNaN(cuando.getTime()) ? cuando : null
        });
        pendientesPorVehiculo.set(m.vehicleId, lista);
        if (cuando && !isNaN(cuando.getTime()) && cuando.getTime() < ahora) {
          vencidosPorVehiculo.add(m.vehicleId);
        }
      }
    } catch {
      // Un aviso que no se puede calcular no puede impedir buscar un coche.
    }

    /**
     * Los días apartados a mano, de toda la flota y en UNA consulta.
     *
     * ⚠️ **Precargados por flota, no uno por coche dentro del bucle**, con el
     * mismo patrón que los mantenimientos de arriba: una consulta por vehículo
     * multiplicaría las lecturas por el tamaño de la flota en la pantalla que
     * más se abre.
     *
     * ⚠️ **Y si la consulta falla, se busca igual.** No poder leer los bloqueos
     * no puede dejar al operador sin poder alquilar nada; quien tiene la última
     * palabra antes de escribir es `checkVehicleAvailability()`, que los vuelve
     * a mirar.
     */
    let bloqueosPorVehiculo = new Map<string, VehicleBlock[]>();
    try {
      bloqueosPorVehiculo = await this.vehicleBlockService.mapByVehicle();
    } catch {
      // Mismo criterio que arriba.
    }

    const results: VehicleAvailabilityResult[] = [];

    for (const vehicle of vehicles) {
      /**
       * ⚠️ **El estado NO decide la disponibilidad; las fechas sí.** La regla
       * vive en `fleetAvailability()` con su porqué: un coche alquilado hasta
       * el 26 salía como «no está disponible en la flota» al pedirlo para el 1
       * de octubre. Lo que contesta de verdad es el cruce con las reservas que
       * bloquean, unas líneas más abajo.
       */
      const porEstado = fleetAvailability(vehicle.status);
      if (porEstado.blocks) {
        results.push({
          vehicleId: vehicle.id!,
          vehicle,
          available: false,
          totalDays,
          pricing: null,
          // Estaba en español duro y además con la tilde corrupta:
          // 'VehÃ­culo no disponible en flota', que es lo que leía el operador.
          conflictMessage: 'reservations.availability.notInFleet'
        });
        continue;
      }

      /**
       * Los papeles del coche, contra las fechas que se piden.
       *
       * ⚠️ **Esto YA NO bloquea, y es la segunda reversión de esta raya.**
       * Desde el 21 de septiembre de 2026 una ITV o un seguro caducados
       * impedían alquilar; lo revocó Dorel el 1 de diciembre: *«no bloqueamos
       * por algo que a futuro se resuelve en una hora. que la gente reserve y
       * luego ya yo pasaré la itv o pagaré el seguro renovado… avisar sí, con
       * rojo»*. El coche se ofrece y el aviso va abajo, en `warningMessage`,
       * con su fecha de caducidad al lado.
       *
       * ⚠️ **Lo que NO se toca es la aritmética.** `papelCaducado()` es lo único
       * del repositorio que compara el vencimiento contra la fecha de
       * **DEVOLUCIÓN** y por días, y eso es lo que hace que el aviso sea cierto
       * —«la ITV caduca antes de que el coche vuelva»— en vez de un «vencido»
       * medido contra hoy, que es lo que dice el aviso genérico.
       */
      const papel = papelCaducado(
        pendientesPorVehiculo.get(vehicle.id!) ?? [],
        returnDateTime
      );

      /**
       * Los días apartados a mano: esto SÍ aparta el coche.
       *
       * ⚠️ **Y es la diferencia con el papel caducado.** Un bloqueo es una
       * decisión que alguien tomó sobre esos días concretos —el coche está en
       * el taller, o lo tiene alquilado su propietario—, así que el coche no
       * está. Una ITV caducada es un trámite que se resuelve antes de la
       * entrega, así que el coche sí está y lo que hace falta es avisar.
       */
      const apartado = blockForRange(
        bloqueosPorVehiculo.get(vehicle.id!) ?? [],
        pickupDateTime,
        returnDateTime
      );
      if (apartado) {
        results.push({
          vehicleId: vehicle.id!,
          vehicle,
          available: false,
          totalDays,
          pricing: null,
          conflictMessage: 'reservations.availability.vehicleBlocked'
        });
        continue;
      }

      // Check for conflicting reservations
      let conflictId: string | undefined;
      let conflictMessage: string | undefined;
      
      for (const reservation of reservations) {
        if (reservation.vehicleId !== vehicle.id) continue;
        
        // Skip non-blocking statuses
        if (!BLOCKING_STATUSES.includes(reservation.reservationStatus)) {
          continue;
        }
        
        const existingPickup = toDate(reservation.pickupDateTime);
        const existingReturn = toDate(reservation.returnDateTime);
        
        if (dateRangesOverlap(existingPickup, existingReturn, pickupDateTime, returnDateTime)) {
          conflictId = reservation.id;
          // Este es el que ve el operador en el paso 2 del asistente. Ponía
          // «Reservado (confirmed)»: el estado en inglés entre paréntesis no le
          // dice nada a quien atiende el mostrador, y la frase iba en español
          // duro para los tres idiomas.
          conflictMessage = 'reservations.availability.conflict';
          break;
        }
      }

      if (conflictId) {
        results.push({
          vehicleId: vehicle.id!,
          vehicle,
          available: false,
          totalDays,
          pricing: null,
          conflictReservationId: conflictId,
          conflictMessage
        });
        continue;
      }

      // Calculate pricing
      const pricingRules = vehicle.pricingRules || [];
      const basePriceResult = calculateBasePrice(pricingRules, totalDays);

      /**
       * ⚠️ **Sin tramo aplicable NO se ofrece el coche, aunque esté libre.**
       * `calculateBasePrice()` contesta `basePrice: 0` cuando ningún tramo cubre
       * esos días —un hueco entre tramos, o un último tramo con techo—, así que
       * el coche salía en la lista a **0,00 €** y, al ordenar por precio,
       * **el primero**: el más barato de todos. Quien reservara desde ahí
       * alquilaba el coche gratis sin que nada fallara.
       *
       * Se marca no disponible con su motivo, como el resto de bloqueos, y no se
       * esconde: el operador tiene que saber que lo que hay que arreglar son las
       * tarifas de ese coche, no las fechas. Ver `validatePricingRules()`, que
       * es lo que impide que vuelvan a nacer así.
       */
      if (!basePriceResult.appliedRule) {
        results.push({
          vehicleId: vehicle.id!,
          vehicle,
          available: false,
          totalDays,
          pricing: null,
          conflictMessage: 'reservations.availability.noTariff'
        });
        continue;
      }

      const pricing: ReservationPricingSnapshot = {
        totalDays,
        appliedRule: basePriceResult.appliedRule ? {
          minDays: basePriceResult.appliedRule.minDays,
          maxDays: basePriceResult.appliedRule.maxDays,
          pricePerDay: basePriceResult.appliedRule.pricePerDay,
          label: basePriceResult.appliedRule.label
        } : null,
        pricePerDay: basePriceResult.pricePerDay,
        basePrice: basePriceResult.basePrice,
        finalPrice: basePriceResult.basePrice
      };

      /**
       * Se ofrece igual, pero con el aviso delante.
       *
       * ⚠️ **Un coche en taller se ofrece y se avisa**, no se esconde — y desde
       * el 1 de diciembre de 2026, uno con la ITV caducada también. Quien está
       * en el mostrador con el cliente delante tiene que poder decidir, y lo
       * que no puede es **no saberlo**. Cuál de los tres avisos gana y cuál va
       * en rojo lo decide `avisoDeCoche()`, que es puro y tiene tests.
       */
      const aviso = avisoDeCoche(papel, vencidosPorVehiculo.has(vehicle.id!), porEstado.warning);

      results.push({
        vehicleId: vehicle.id!,
        vehicle,
        available: true,
        totalDays,
        pricing,
        warningMessage: aviso.message,
        warningIsSevere: aviso.grave,
        blockingDueDate: aviso.dueDate
      });
    }

    // Sort: available first, then by price
    results.sort((a, b) => {
      if (a.available !== b.available) return a.available ? -1 : 1;
      if (!a.pricing || !b.pricing) return 0;
      return a.pricing.finalPrice - b.pricing.finalPrice;
    });

    return results;
  }


  /**
   * Crear una reserva. **Es el único creador**, y eso es lo que importa aquí.
   *
   * ⚠️ **Había un segundo, `createReservation(vehicleId, clientId, …)`, y estaba
   * roto por tres sitios.** No lo llamaba nadie —ni una pantalla, ni un test, ni
   * la documentación— y escribía:
   *
   * - el **snapshot del cliente vacío**, con un `fullName: ''` y un comentario
   *   que decía «Will be filled after client lookup» describiendo algo que no
   *   pasaba en ninguna parte. La ficha salía con la tarjeta del cliente en
   *   blanco, y el contrato habría impreso un alquiler sin arrendatario;
   * - el **descuento de fidelidad a 0** fijo, porque nunca leía el cliente: a
   *   quien tuviera un 5 % se le habría cobrado de más;
   * - y **sin `canCreateReservationForClient()`**, o sea que se podía alquilar a
   *   un cliente marcado como bloqueado.
   *
   * Se borró el 24 de septiembre de 2026, después de que Dorel viera la tarjeta
   * de cliente en blanco en una reserva de prueba. Es el caso de libro del patrón
   * que CLAUDE.md llama dominante —código escrito y nunca ejecutado—: mientras
   * nadie lo llamaba parecía una alternativa, y en cuanto alguien lo llamó
   * produjo una reserva silenciosamente mal.
   *
   * Si algún día hace falta crear desde ids, la forma es leer el vehículo y el
   * cliente y llamar aquí: tres líneas en quien llama, y una sola autoridad.
   */
  async createReservationWithClient(
    vehicle: Vehicle,
    client: Client,
    pickupDateTime: Date,
    returnDateTime: Date,
    initialPaymentRequired: number,
    depositRequired: number,
    notes?: string,
    pickupLocation?: string,
    returnLocation?: string,
    /**
     * Price agreed with the customer, overriding the tariff calculation.
     * The snapshot keeps the calculated figures and records the difference in
     * `manualAdjustment`, so the discount stays auditable.
     *
     * ⚠️ **NET**, like everything else `resolveRentalPrice()` compares against.
     * Handing it the gross turns a discount into a surcharge of roughly the VAT
     * rate, because the tariff it is measured against is a taxable base.
     */
    agreedNetPrice?: number,
    /** Required when `depositRequired` is 0. See `buildDeposit`. */
    depositWaivedReason?: string,
    /**
     * El alquiler se pacta **sin IVA**: el cliente paga exactamente el neto y
     * ni el contrato ni el presupuesto mencionan el impuesto.
     *
     * Congela `pricingSnapshot.vatRate` a 0, que es toda la señal que hace
     * falta — ver `chargesVat()` en `pricing.util.ts`.
     */
    vatExempt?: boolean,
    /**
     * Entrega y recogida a domicilio, en **neto**. Se congelan en la reserva y
     * siembran una fila de cobro cada una. Ver `ReservationDeliveryFees`.
     */
    deliveryFees?: ReservationDeliveryFees,
    /**
     * La señal **ya cobrada** de la solicitud que se está convirtiendo.
     *
     * ⚠️ **Sin esto, convertir cobraba la señal DOS VECES.** El backoffice sabe
     * cobrarla desde el 2 de octubre de 2026 —crea un cobro libre atado a la
     * solicitud y manda el enlace `/pay/:id`—, y `signalPaymentId` no lo leía
     * nadie aquí: la reserva nacía sembrando una fila nueva por el mismo
     * importe, y el cobro de verdad se quedaba suelto en Pagos.
     *
     * ⚠️ **Los dos campos van JUNTOS porque la comprobación los necesita
     * juntos.** El id del cobro viaja por la URL de «Convertir», así que hay
     * que poder verificar que ese cobro es de **esta** solicitud: ver
     * `canAdoptSignalPayment()`. Separados, sería posible llamar con uno y sin
     * el otro, que es justo el caso que no debe existir.
     */
    adoptSignal?: { paymentId: string; bookingRequestId: string }
  ): Promise<string> {
    // Do not rent to a customer marked `blocked`. The wizard disables the
    // button; this is the half that a stale tab or a direct call cannot skip.
    // The way through is to change the customer's trust level, which leaves a
    // trail — not to bypass this.
    const trust = canCreateReservationForClient(client.trustLevel);
    if (!trust.ok) {
      throw new Error(trust.reason);
    }

    // Re-check availability
    const availability = await this.checkVehicleAvailability(vehicle.id!, pickupDateTime, returnDateTime);
    if (!availability.available) {
      // Clave i18n, no una frase en inglés: este mensaje llega a la pantalla y
      // se le enseña al operador. En inglés duro, la capa de avisos no podía
      // distinguirlo de un fallo cualquiera y ofrecía «Reintentar», que aquí no
      // sirve de nada: hay que cambiar de coche o de fechas.
      throw new Error(availability.conflictMessage || 'reservations.availability.conflict');
    }

    // Calculate pricing
    const totalDays = calculateCalendarDays(pickupDateTime, returnDateTime);
    const pricingRules = vehicle.pricingRules || [];
    const basePriceResult = calculateBasePrice(pricingRules, totalDays);

    /**
     * ⚠️ **La mitad que una pestaña vieja no se puede saltar.** El asistente ya
     * no ofrece un coche sin tramo para esos días, pero esto es lo que impide
     * crear la reserva viniendo por otro camino — una pantalla abierta desde
     * antes de arreglar las tarifas, o una llamada directa al servicio.
     *
     * Sin esto la reserva nace con `netPrice: 0`: se cobra una señal de 0, se
     * genera un contrato que dice que el alquiler vale cero euros y el coche
     * sale a la calle gratis. Un precio de 0 no es un precio, es la ausencia de
     * uno, y aquí no hay forma de distinguirlo de un regalo deliberado — por eso
     * se para en vez de avisar.
     */
    if (!basePriceResult.appliedRule) {
      throw new Error('reservations.availability.noTariff');
    }

    // Tariff → loyalty discount → hand-agreed price. The service recomputes it
    // instead of trusting the figure the wizard showed: this is the value that
    // gets frozen into the contract.
    /**
     * ⚠️ **El tipo se pasa, no se deja al valor por defecto.** Sin el cuarto
     * argumento `resolveRentalPrice()` usa el 21 % de `DEFAULT_VAT_RATE`
     * mientras el snapshot guardaba el de Ajustes: con cualquier tipo distinto
     * del general, el `finalPrice` calculado y el `vatRate` congelado decían
     * cosas distintas del mismo alquiler. Y con `vatExempt` habría sido peor —el
     * snapshot a 0 y el precio con un 21 % sumado dentro—.
     */
    const vatRate = this.currentVatRate(vatExempt);
    const pricing = resolveRentalPrice(
      basePriceResult.basePrice,
      client.loyaltyDiscountPercent,
      agreedNetPrice,
      vatRate,
      // ⚠️ **Publicado = la tarifa termina en `,95`, como la anuncia la web.**
      // Sin esto, el cliente que ve el precio en el escaparate y LLAMA —sin
      // dejar solicitud, o sea sin `promisedPriceCeiling()` que lo corrija— se
      // encontraba con hasta 0,99 € más de lo anunciado. Ver `netoDeEscaparate()`.
      vehicle.publicEnabled === true
    );

    /**
     * ⚠️ **El precio acordado a mano solo lo pone quien puede tocar precios.**
     *
     * Se comprueba **después** de resolver, sobre el resultado: es la única
     * forma de saber si el precio que llega difiere de la tarifa. Comprobar
     * antes que `agreedNetPrice` viene relleno daría un falso positivo cada vez
     * que el asistente manda el mismo número que ya calculaba.
     *
     * La pantalla ya deja el campo en solo lectura; esto es lo que impide que
     * un camino distinto —una llamada directa al servicio— se lo salte.
     */
    if (pricing.priceOverridden && !this.permissions.can('editPricing')) {
      throw new Error('permissions.notAllowed');
    }
    const finalPrice = pricing.finalPrice;

    // A signal larger than the whole rental would leave the reservation
    // impossible to settle, so it is capped at the agreed price.
    //
    // ⚠️ Rounded: `108.9 - 50` is `58.900000000000006` in binary floating
    // point, and this figure is written to Firestore and seeded as a payment
    // row that the operator then has to collect to the cent.
    /**
     * La señal ya cobrada de la solicitud, si se está convirtiendo una.
     *
     * ⚠️ **Se lee y se valida ANTES de escribir nada.** Si el cobro no se
     * puede adoptar, lo que corresponde es parar: seguir sembraría la fila
     * duplicada que todo esto viene a evitar, y hacerlo en silencio dejaría al
     * operador creyendo que la señal está cobrada en la reserva nueva.
     *
     * ⚠️ **Una vez, con `first()`.** `getPaymentById()` devuelve un stream
     * vivo: sin él, `firstValueFrom` deja un oyente de Firestore abierto por
     * cada reserva que se crea. Es la lección de `inspection.service.ts`.
     */
    let señalAdoptada: AdoptableSignal | null = null;
    if (adoptSignal) {
      señalAdoptada = await firstValueFrom(
        this.paymentService.getPaymentById(adoptSignal.paymentId).pipe(first())
      );
      const decision = canAdoptSignalPayment(señalAdoptada, adoptSignal.bookingRequestId);
      if (!decision.ok) throw new Error(decision.reason);
    }

    // A signal larger than the whole rental would leave the reservation
    // impossible to settle, so it is capped at the agreed price.
    //
    // ⚠️ Rounded: `108.9 - 50` is `58.900000000000006` in binary floating
    // point, and this figure is written to Firestore and seeded as a payment
    // row that the operator then has to collect to the cent.
    //
    /**
     * ⚠️ **Con señal adoptada, el importe lo pone el COBRO y no el asistente.**
     * Al cliente se le pidió una cifra concreta y la pagó contra esa fila; si
     * la reserva naciera pidiendo otra, la fila y la reserva dirían cosas
     * distintas sobre el mismo dinero. El tope contra el precio se mantiene
     * —una señal mayor que el alquiler deja la reserva imposible de liquidar—,
     * así que la diferencia la absorbe el resto sin mover el total, que es lo
     * mismo que hace `redistributeInitialPayment()` al editar.
     */
    const señalPedida = señalAdoptada
      ? roundMoney(Math.max(0, Number(señalAdoptada.amount) || 0))
      : initialPaymentRequired;
    const initialPayment = roundMoney(Math.min(señalPedida, finalPrice));
    const remainingPaymentRequired = roundMoney(Math.max(0, finalPrice - initialPayment));

    const reservation: Omit<Reservation, 'id'> = {
      vehicleId: vehicle.id!,
      vehicleSnapshot: {
        brand: vehicle.brand,
        model: vehicle.model,
        // La versión viaja al contrato para que identifique el coche igual que
        // la oferta que el cliente aceptó (D-2).
        version: vehicle.version,
        plateNumber: vehicle.plateNumber,
        year: vehicle.year,
        acrissCode: vehicle.acrissCode,
        fuelType: vehicle.fuelType,
        transmission: vehicle.transmission,
        seats: vehicle.seats,
        luggageCapacity: vehicle.luggageCapacity,
        currentKm: vehicle.currentKm,
        color: vehicle.color,
        hasGpsTracker: vehicle.hasGpsTracker
      },
      clientId: client.id!,
      clientSnapshot: {
        fullName: client.fullName,
        phone: client.phone,
        email: client.email,
        documentNumber: client.documentNumber
      },
      pickupDateTime: toTimestamp(pickupDateTime),
      returnDateTime: toTimestamp(returnDateTime),
      pickupLocation,
      returnLocation,
      totalDays,
      pricingSnapshot: {
        totalDays,
        appliedRule: basePriceResult.appliedRule ? {
          minDays: basePriceResult.appliedRule.minDays,
          maxDays: basePriceResult.appliedRule.maxDays,
          pricePerDay: basePriceResult.appliedRule.pricePerDay,
          label: basePriceResult.appliedRule.label
        } : null,
        pricePerDay: basePriceResult.pricePerDay,
        basePrice: basePriceResult.basePrice,
        // Both discounts are frozen separately. Withdrawing the client's
        // discount tomorrow must not move a contract signed today.
        loyaltyDiscountPercent: pricing.loyaltyDiscountPercent || undefined,
        loyaltyDiscount: pricing.loyaltyDiscount || undefined,
        manualAdjustment: pricing.priceOverridden ? pricing.manualAdjustment : undefined,
        // El marcador, porque el ajuste puede ser 0 y aun así haber precio
        // pactado: ver `priceOverridden` en el modelo.
        priceOverridden: pricing.priceOverridden || undefined,
        netPrice: pricing.netPrice,
        finalPrice,
        // Frozen so a future change of the general rate never moves a contract
        // already signed. A 0 here means the rental carries no VAT at all, and
        // it is what stops the documents from mentioning it (`chargesVat`).
        vatRate,
        // Se congelan con el precio: el cargo por kilómetros de la devolución
        // los lee de aquí, así que cambiar la ficha del coche no puede mover lo
        // que se pactó en un alquiler ya cerrado.
        includedKmPerDay: vehicle.includedKmPerDay,
        extraKmPrice: vehicle.extraKmPrice
      },
      /**
       * Entrega y recogida a domicilio. Se guarda el **neto** tecleado; el bruto
       * de cada fila de cobro lo pone `deliveryFeeBreakdown()` con el tipo
       * congelado de esta reserva.
       *
       * ⚠️ Fuera de `pricingSnapshot` a propósito: el reparto con el dueño del
       * coche sale del neto del alquiler, y el desplazamiento lo pone la agencia.
       */
      deliveryFees: normalizeDeliveryFees(deliveryFees),
      /**
       * Una señal a 0 nace `waived`, no pendiente de cero euros. Ver
       * `buildInitialPayment`; misma idea que `buildDeposit` con la fianza.
       *
       * ⚠️ **Con señal adoptada nace con lo que YA se cobró dentro.** Ese es
       * todo el objeto de la adopción: la reserva reconoce el dinero que entró
       * por la solicitud en vez de volver a pedirlo. Y como
       * `initialPaymentStatus()` mira lo pagado antes que lo pedido, un cobro
       * completo la deja `paid` sin que nadie registre nada a mano.
       */
      initialPayment: buildInitialPayment(
        initialPayment,
        señalAdoptada ? { paidAmount: netPaidOf(señalAdoptada) } : undefined
      ),
      remainingPayment: {
        requiredAmount: remainingPaymentRequired,
        paidAmount: 0,
        dueDate: toTimestamp(new Date(pickupDateTime.getTime() - APP_DEFAULTS.REMAINING_PAYMENT_DUE_DAYS_BEFORE_PICKUP * 24 * 60 * 60 * 1000)),
        status: 'pending'
      },
      // A deposit of 0 is a legitimate business decision — known customers
      // are not asked for one — but it is not the same thing as a deposit
      // nobody has collected yet. It is born `waived`, with its reason, so
      // the workflow never sits waiting for money no one intends to pay.
      deposit: buildDeposit(depositRequired, depositWaivedReason),
      paymentStatus: 'pending',
      contractStatus: 'pending',
      /**
       * Sin señal no hay cobro que dispare la confirmación, así que la reserva
       * nace ya confirmada. Ver `reservationStatusAfterInitialChange`.
       *
       * ⚠️ **Y con la señal YA COBRADA, igual.** Es lo que Dorel pidió con sus
       * palabras —«la reserva se deja ya confirmada»— y sale solo de pasarle lo
       * pagado: ese guard confirma cuando lo pagado alcanza lo pedido. Sin el
       * tercer argumento, una reserva nacida de una solicitud ya pagada se
       * quedaría en `reserved` para siempre, porque la otra vía a `confirmed`
       * —`reservationStatusAfterPayment()`— solo corre al **registrar** un
       * cobro, y aquí no se registra ninguno: se adopta uno que ya existía.
       */
      reservationStatus:
        reservationStatusAfterInitialChange(
          'reserved',
          initialPayment,
          señalAdoptada ? netPaidOf(señalAdoptada) : 0
        ) ?? 'reserved',
      notes,
      createdAt: { seconds: Date.now() / 1000 },
      updatedAt: { seconds: Date.now() / 1000 }
    };

    return this.commitReservationWithPayments(
      reservation,
      vehicle,
      señalAdoptada?.id ? { paymentId: señalAdoptada.id } : undefined
    );
  }

  /**
   * Cambia los datos de una reserva **ya creada**.
   *
   * Sustituye a un `updateReservation(id, data: Partial<Reservation>)` que
   * existía desde el principio, **que no llamaba nadie** y que no comprobaba
   * nada: aceptaba cualquier campo del documento, así que habría dejado mover
   * el `pricingSnapshot` de una reserva cerrada o cambiarle el
   * `reservationStatus` a mano, saltándose el workflow entero.
   *
   * Lo que hace este, y en este orden porque el orden importa:
   *
   * 1. Mira **qué ha cambiado de verdad**. Un campo que llega igual que estaba
   *    no es un cambio, y pedir permiso para él haría que abrir el formulario y
   *    guardarlo sin tocar nada fallara.
   * 2. Le pregunta a `canEditField()` por cada uno. Es la misma autoridad que
   *    usa la pantalla para apagar los campos — aquí es la defensa en
   *    profundidad, porque una pestaña vieja o una llamada directa no pasan por
   *    ella.
   * 3. **Recalcula** el precio en vez de fiarse del que venga. Es la regla de
   *    `pricing.util.ts` y vale igual al editar: cambiar las fechas cambia los
   *    días, y los días cambian la tarifa aunque nadie toque el importe.
   * 4. Reparte la señal sin mover el total, y **reescribe las filas de pago
   *    pendientes** para que el dinero por cobrar cuadre con el precio nuevo.
   * 5. Escribe todo en un `writeBatch`: entra la reserva con sus filas o no
   *    entra nada. Es lo mismo que hace la creación, y por el mismo motivo —
   *    una reserva con un precio nuevo y unas filas de pago viejas pide dinero
   *    que no corresponde.
   *
   * ⚠️ **Deja constancia en las notas internas.** Un cambio de precio o de
   * fechas sin rastro es indistinguible de un error de quien lo tecleó, y estas
   * notas son lo único que queda dentro de seis meses.
   */
  async editReservation(id: string, edit: ReservationEdit): Promise<ReservationEditResult> {
    const docRef = doc(this.firestore, `reservations/${id}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) throw new Error('reservations.errors.notFound');
    const actual = { id: snap.id, ...snap.data() } as Reservation;

    // Los pagos son la fuente de verdad del dinero: sin ellos no se puede
    // afirmar que una fianza está sin cobrar. Se leen de una vez, no se escucha.
    const pagos = await firstValueFrom(this.paymentService.getPaymentsByReservation(id));
    const contrato = await firstValueFrom(
      this.contractService.getContractByReservation(id).pipe(first())
    );

    const cambiados = changedFields(actual, edit);
    if (!cambiados.length) return { changed: [], requiresNewContract: false };

    const ctx = {
      reservation: actual,
      contract: contrato,
      payments: pagos,
      canEditPricing: this.permissions.can('editPricing')
    };
    for (const campo of cambiados) {
      const decision = canEditField(campo, ctx);
      if (!decision.ok) throw new Error(decision.reason);
    }

    // Un cliente bloqueado no recibe una reserva, tampoco por la puerta de
    // atrás de cambiarle el cliente a una que ya existe.
    if (edit.client) {
      const trust = canCreateReservationForClient(edit.client.trustLevel);
      if (!trust.ok) throw new Error(trust.reason);
    }

    const pickup = edit.pickupDateTime ?? toDate(actual.pickupDateTime);
    const returnAt = edit.returnDateTime ?? toDate(actual.returnDateTime);
    if (pickup >= returnAt) throw new Error('reservations.edit.problems.datesOrder');

    if (cambiados.includes('pickupDateTime') || cambiados.includes('returnDateTime')) {
      const disponible = await this.checkVehicleAvailability(
        actual.vehicleId,
        pickup,
        returnAt,
        // Sin esto, la reserva se encontraría a sí misma y no se podría mover
        // ninguna fecha.
        id
      );
      if (!disponible.available) {
        throw new Error(disponible.conflictMessage || 'reservations.availability.conflict');
      }
    }

    const update: Record<string, unknown> = {
      updatedAt: { seconds: Date.now() / 1000 }
    };

    if (edit.client) {
      update['clientId'] = edit.client.id;
      update['clientSnapshot'] = clientSnapshotOf(edit.client);
    }
    if (cambiados.includes('pickupDateTime')) update['pickupDateTime'] = toTimestamp(pickup);
    if (cambiados.includes('returnDateTime')) update['returnDateTime'] = toTimestamp(returnAt);
    if (cambiados.includes('additionalDrivers')) {
      update['additionalDrivers'] = edit.additionalDrivers ?? [];
    }
    if (cambiados.includes('locations')) {
      // Vacío se escribe como cadena vacía y no se omite: omitirlo dejaría el
      // texto anterior en Firestore —`cleanData` descarta los `undefined`— y el
      // contrato seguiría imprimiendo un lugar que el operador acaba de quitar.
      if (edit.pickupLocation !== undefined) update['pickupLocation'] = edit.pickupLocation.trim();
      if (edit.returnLocation !== undefined) update['returnLocation'] = edit.returnLocation.trim();
    }

    /**
     * El precio se recalcula siempre que cambien las fechas o el importe
     * acordado, **y el descuento de fidelidad sale del cliente que quede**: si
     * se cambia el arrendatario, el que manda es el suyo, no el del anterior.
     */
    const totalDays = calculateCalendarDays(pickup, returnAt);
    const recalcularPrecio =
      cambiados.includes('agreedPrice') ||
      cambiados.includes('vatExempt') ||
      cambiados.includes('pickupDateTime') ||
      cambiados.includes('returnDateTime') ||
      cambiados.includes('client');

    /**
     * ⚠️ **El tipo se conserva salvo que se pida quitarlo o ponerlo.** Está
     * congelado por reserva para que una subida futura del general no mueva un
     * contrato ya firmado, así que editar una fecha **no** lo descongela; lo
     * único que lo mueve es la casilla «sin IVA», y cuando vuelve a llevarlo se
     * repone el tipo vigente de Ajustes porque no hay otro al que volver.
     */
    const vatRate = cambiados.includes('vatExempt')
      ? this.currentVatRate(edit.vatExempt)
      : actual.pricingSnapshot?.vatRate;

    let pricing = actual.pricingSnapshot;
    if (recalcularPrecio) {
      // `first()` porque `getVehicleById` puede ser un stream vivo: sin él, un
      // `firstValueFrom` deja el oyente abierto y un `forkJoin` no emitiría.
      const vehicle = await firstValueFrom(
        this.vehicleService.getVehicleById(actual.vehicleId).pipe(first())
      );
      if (!vehicle) throw new Error('reservations.errors.vehicleNotFound');
      const base = calculateBasePrice(vehicle.pricingRules || [], totalDays);
      /**
       * ⚠️ **Aquí duele más que al crear**: alargar una reserva viva hasta una
       * duración que ningún tramo cubre recalcularía la tarifa a **0** y
       * reescribiría el `pricingSnapshot` de un alquiler que ya tenía precio —y
       * con él las filas de cobro—. La prórroga se para y el operador arregla
       * los tramos del coche, que es lo que de verdad está mal.
       */
      if (!base.appliedRule) throw new Error('reservations.availability.noTariff');
      const fidelidad = edit.client
        ? edit.client.loyaltyDiscountPercent
        : actual.pricingSnapshot?.loyaltyDiscountPercent;
      /**
       * ⚠️ **Se lo pregunta a `agreedNetPriceOf()`, que es quien lo sabe.**
       * Aquí había una **tercera** copia de la pregunta —«¿hay precio
       * acordado?»— escrita con `manualAdjustment` a secas, o sea la regla
       * anterior al 19 de septiembre de 2026. Desde que el ajuste se mide
       * contra la tarifa, pactar justo la tarifa da un ajuste de **0**: la
       * copia contestaba «no hubo precio a mano», el recálculo volvía a la
       * tarifa con descuento y **mover una fecha perdía el precio acordado**.
       * Es exactamente lo que `priceOverridden` se añadió para impedir, y la
       * nota de esa función ya avisaba de qué pasa cuando se escribe dos veces.
       */
      const acordado =
        edit.agreedNetPrice !== undefined ? edit.agreedNetPrice : agreedNetPriceOf(actual);
      // El mismo suelo de escaparate que al crear: una prórroga de un coche
      // publicado no puede salir a un precio que la web no anuncia.
      const resultado = resolveRentalPrice(
        base.basePrice,
        fidelidad,
        acordado,
        vatRate,
        vehicle.publicEnabled === true
      );
      pricing = {
        ...actual.pricingSnapshot,
        basePrice: resultado.tariffPrice,
        loyaltyDiscountPercent: resultado.loyaltyDiscountPercent,
        loyaltyDiscount: resultado.loyaltyDiscount,
        manualAdjustment: resultado.manualAdjustment,
        priceOverridden: resultado.priceOverridden || undefined,
        netPrice: resultado.netPrice,
        finalPrice: resultado.finalPrice,
        vatRate
      } as ReservationPricingSnapshot;
      update['pricingSnapshot'] = pricing;
      update['totalDays'] = totalDays;
    }

    if (cambiados.includes('depositAmount')) {
      update['deposit'] = buildDeposit(edit.depositRequired!, edit.depositWaivedReason);
    }

    /**
     * Entrega y recogida a domicilio.
     *
     * ⚠️ **Se recalcula el bruto también cuando cambia el IVA**, aunque nadie
     * haya tocado los importes: lo guardado es el neto y el cliente paga neto
     * más impuesto, así que quitar el IVA de una reserva con entrega tiene que
     * bajar también esas dos filas. Sin esto, la reserva pasaría a no llevar IVA
     * y el desplazamiento seguiría cobrándolo.
     */
    const feesNuevas = cambiados.includes('deliveryFees')
      ? normalizeDeliveryFees(edit.deliveryFees)
      : actual.deliveryFees;
    if (cambiados.includes('deliveryFees')) {
      // `cleanData` quita los `undefined`, así que borrar el servicio a domicilio
      // pide un `null` explícito: sin él el campo viejo se quedaría escrito.
      update['deliveryFees'] = feesNuevas ?? null;
    }
    const entregaNueva =
      cambiados.includes('deliveryFees') || cambiados.includes('vatExempt')
        ? deliveryFeeBreakdown(feesNuevas, vatRate)
        : null;

    /**
     * La señal y el resto se recalculan juntos, **siempre que se toque
     * cualquiera de los dos o el precio**: el total es el invariante.
     */
    const totalDue = roundMoney(pricing?.finalPrice ?? actual.pricingSnapshot?.finalPrice ?? 0);
    const señalActual = roundMoney(actual.initialPayment?.requiredAmount ?? 0);
    const señalPedida =
      edit.initialPaymentRequired !== undefined ? edit.initialPaymentRequired : señalActual;
    const problema = initialPaymentProblem(señalPedida, totalDue);
    if (problema) throw new Error(problema);
    const reparto = redistributeInitialPayment(totalDue, Number(señalPedida));

    /**
     * ⚠️ **El estado se recalcula, no se arrastra.** Con un `...actual` a secas,
     * bajar la señal a 0 dejaba pegado el `pending` de antes y la ficha seguía
     * diciendo «Señal 0,00 € · Pendiente»: una deuda de cero euros que nadie
     * puede cobrar. La regla es la misma que al crear, y por eso la contesta la
     * misma función.
     */
    const señalPagada = roundMoney(actual.initialPayment?.paidAmount ?? 0);
    update['initialPayment'] = {
      ...actual.initialPayment,
      requiredAmount: reparto.initial,
      status: initialPaymentStatus(reparto.initial, señalPagada)
    };
    update['remainingPayment'] = {
      ...(actual.remainingPayment ?? { paidAmount: 0, status: 'pending' }),
      requiredAmount: reparto.remaining
    };

    /**
     * ⚠️ **Y renunciar a la señal confirma la reserva**, por lo mismo: a
     * `confirmed` solo se llegaba **cobrando**, así que una reserva sin señal se
     * quedaba `reserved` para siempre y su justificante —que exige `confirmed`—
     * no se podía emitir nunca.
     *
     * Solo avanza; nunca retrocede. Devolver la señal a un importe mayor que 0
     * no desconfirma una reserva ya confirmada, porque eso lo decide el dinero
     * que entró, no lo que se pida.
     */
    const siguiente = reservationStatusAfterInitialChange(
      actual.reservationStatus,
      reparto.initial,
      señalPagada
    );
    if (siguiente && siguiente !== actual.reservationStatus) {
      update['reservationStatus'] = siguiente;
    }

    const batch = writeBatch(this.firestore);
    batch.update(docRef, this.cleanData(update));
    this.paymentService.queueRepricedRows(batch, pagos, {
      initialRequired: reparto.initial,
      remainingRequired: reparto.remaining,
      depositRequired: cambiados.includes('depositAmount')
        ? roundMoney(edit.depositRequired!)
        : undefined,
      deliveryRequired: entregaNueva ? entregaNueva.pickupGross : undefined,
      collectionRequired: entregaNueva ? entregaNueva.returnGross : undefined
    });
    await batch.commit();

    /**
     * ⚠️ **Y la COPIA del resumen, que este método dejaba vieja.**
     *
     * El `writeBatch` de arriba hace bien lo que de verdad manda: reescribe
     * `initialPayment`, `remainingPayment` y las filas de `payments`, que son la
     * fuente de verdad del dinero. Lo que no tocaba es `reservation.paymentSummary`
     * —la copia desnormalizada que existe para pintar rápido— y **el panel lee de
     * ahí**. Resultado medido en producción el 26 de septiembre de 2026: una
     * reserva con la señal bajada a 0 seguía avisando «Señal pendiente 50,00 €»,
     * con `payments` diciendo 0 y 650, y la copia 50 y 600.
     *
     * ⚠️ **Va DESPUÉS del commit, y no dentro, por un motivo técnico:**
     * `recalculateReservationPaymentSummary()` **relee** los pagos de Firestore, y
     * los que este método tiene en memoria son los de **antes** de repreciar. Meter
     * el recálculo en el lote escribiría el resumen viejo otra vez, que es
     * exactamente el bug.
     *
     * Es el mismo sitio y el mismo motivo que la nota interna: si el commit falla,
     * no se recalcula nada. Y si el commit sale y esto falla, lo que queda es el
     * estado de antes de este arreglo —la copia vieja—, que el reconciliador de la
     * ficha ya sabe detectar desde hoy.
     */
    await this.paymentService.recalculateReservationPaymentSummary(id);

    // La nota va después del commit y a propósito: si la escritura falla, no
    // queda anotado un cambio que no llegó a ocurrir.
    await this.addInternalNote(id, describeEdit(cambiados, this.translate));

    return {
      changed: cambiados,
      requiresNewContract:
        contrato?.status === 'signed' && requiresNewContract(cambiados)
    };
  }

  /**
   * Ata un cobro suelto a esta reserva, con el concepto que le toque.
   *
   * ⚠️ **Vive aquí y no en `PaymentService` porque necesita la reserva entera**
   * —sus snapshots, su cliente, su coche— y porque lo que de verdad cambia al
   * final es lo que la reserva dice deber.
   *
   * ⚠️ **La fila sembrada vacía se ABSORBE en el mismo lote.** Dejar las dos
   * haría que la tarjeta de dinero sumara los dos `amount` y dijera que la
   * reserva exige el doble — la contradicción que la tarjeta única vino a
   * quitar. Y si la fila sembrada ya tiene dinero dentro, esto **se niega**:
   * eso no es una fila que estorbe, es un segundo apunte del mismo dinero, y
   * cancelarla haría desaparecer de los libros un cobro que puede ser real.
   *
   * ⚠️ **El recálculo va DESPUÉS del commit**, por el mismo motivo técnico que
   * en `editReservation()`: `recalculateReservationPaymentSummary()` **relee**
   * los pagos, así que dentro del lote escribiría el resumen de antes.
   */
  async assignPaymentToReservation(
    paymentId: string,
    reservationId: string,
    type: PaymentType
  ): Promise<void> {
    const [pagoSnap, reserva] = await Promise.all([
      getDoc(doc(this.firestore, 'payments', paymentId)),
      firstValueFrom(this.getReservationById(reservationId).pipe(first()))
    ]);

    if (!pagoSnap.exists()) throw new Error('payments.assign.denied.notFound');
    if (!reserva) throw new Error('payments.assign.errors.reservationNotFound');

    const pago = { id: pagoSnap.id, ...pagoSnap.data() } as Payment;

    const permitido = canAssignPayment(pago);
    if (!permitido.ok) throw new Error(permitido.reason);

    if (!ASSIGNABLE_TYPES.includes(type)) {
      throw new Error('payments.assign.errors.badType');
    }

    const existentes = await firstValueFrom(
      this.paymentService.getPaymentsByReservation(reservationId).pipe(first())
    );
    const choque = choqueDeConcepto(existentes || [], type);
    if (choque.clase === 'duplicado') {
      throw new Error('payments.assign.errors.conceptAlreadyCollected');
    }

    const batch = writeBatch(this.firestore);

    const campos = assignedPaymentFields(reservationId, type, reserva);
    batch.update(doc(this.firestore, 'payments', paymentId), {
      ...this.cleanData(campos),
      /**
       * ⚠️ **El centinela va FUERA del mapa limpiado.** `deleteField()` es un
       * objeto con propiedades propias: recorrido por un limpiador se queda en
       * `{}` y Firestore escribiría un mapa vacío en vez de borrar el campo.
       * Ya corrompió los timestamps de los contratos una vez.
       */
      isFreePayment: deleteField(),
      updatedAt: serverTimestamp()
    });

    if (choque.clase === 'absorbe' && choque.fila.id) {
      // Vacía y sin cobrar: se anula para que no haya dos filas pidiendo lo
      // mismo. El resumen descarta lo `cancelled`, así que no borra dinero.
      batch.update(doc(this.firestore, 'payments', choque.fila.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp()
      });
    }

    await batch.commit();

    await this.paymentService.recalculateReservationPaymentSummary(reservationId);

    // Después del commit, por lo mismo que en `editReservation()`: si la
    // escritura falla, no queda anotado un cambio que no llegó a ocurrir.
    await this.addInternalNote(
      reservationId,
      this.translate.translate('payments.assign.note')
    );
  }

  /**
   * Append a new internal note to the reservation's `internalNotes`
   * log.  Notes are append-only — never edited or deleted.
   *
   * @param id reservation id
   * @param text note body (trimmed; must be non-empty)
   * @param author optional author (display name + email of the
   *               operator).  Falls back to the AuthService user.
   */
  async addInternalNote(
    id: string,
    text: string,
    author?: { displayName?: string; email?: string }
  ): Promise<ReservationNote> {
    // Fall back to the signed-in operator if no author is passed.
    const fallbackAuthor = this.authService.authorizedUser?.();
    const note = buildReservationNote(text, {
      displayName: author?.displayName ?? fallbackAuthor?.displayName,
      email: author?.email ?? fallbackAuthor?.email
    });

    const docRef = doc(this.firestore, `reservations/${id}`);
    // ⚠️ The payload is NOT passed through `cleanData`.
    //
    // `arrayUnion()` is a sentinel with ordinary enumerable properties, so a
    // recursive clean rebuilds it as a plain map: the append turns into an
    // overwrite, and the `undefined` hiding in `_elements` surfaces as
    // "Unsupported field value: undefined". The note is built free of
    // `undefined` instead, which is where the problem actually belonged.
    await updateDoc(docRef, {
      internalNotes: arrayUnion(note),
      updatedAt: { seconds: Date.now() / 1000 }
    });

    return note;
  }

  /**
   * Registra una excepción de workflow: deja constancia de que se salta un paso
   * y por qué.
   *
   * `buildWorkflowException()` existía desde el principio, con sus tests, y
   * **nadie la llamaba**: no había forma de crear una excepción desde la
   * aplicación. La consecuencia era concreta — un cliente que firmaba en papel
   * dejaba la entrega bloqueada sin salida, y el único arreglo era entrar a
   * Firestore a mano.
   *
   * El motivo es obligatorio y lo valida el propio `buildWorkflowException`,
   * que lanza si no llega a tres caracteres. No se valida aquí para no tener
   * dos reglas del mismo asunto.
   *
   * Mismo cuidado que con las notas: el objeto se construye **sin `undefined`**
   * antes de entrar en el `arrayUnion()`, porque el centinela no se puede
   * limpiar después.
   */
  async addWorkflowException(
    id: string,
    action: ExceptionableAction,
    reason: string
  ): Promise<WorkflowException> {
    const operator = this.authService.authorizedUser?.();
    const exception = buildWorkflowException(
      action,
      reason,
      operator?.email || operator?.displayName || undefined
    );

    const docRef = doc(this.firestore, `reservations/${id}`);
    await updateDoc(docRef, {
      workflowExceptions: arrayUnion(exception),
      updatedAt: { seconds: Date.now() / 1000 }
    });

    return exception;
  }

  /**
   * Cancel reservation. Only valid from `reserved` or `confirmed`.
   * Throws if the reservation has already been delivered, returned or closed.
   */
  async cancelReservation(id: string): Promise<void> {
    // Defensa en profundidad: la UI esconde el botón y esto rechaza la
    // llamada igualmente. Cualquier camino que no pase por ese botón se
    // saltaría el permiso.
    if (!this.permissions.can('cancelReservations')) {
      throw new Error('permissions.notAllowed');
    }
    const docRef = doc(this.firestore, `reservations/${id}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      throw new Error('Reserva no encontrada');
    }
    const current = snap.data() as Reservation;
    const cancellable: ReservationStatus[] = ['reserved', 'confirmed'];
    if (!cancellable.includes(current.reservationStatus)) {
      throw new Error(`No se puede cancelar una reserva en estado ${current.reservationStatus}`);
    }
    await updateDoc(docRef, {
      reservationStatus: 'cancelled',
      updatedAt: { seconds: Date.now() / 1000 }
    });
    // A cancelled reservation must not keep advertising money to collect.
    await this.paymentService.cancelUncollectedPayments(id);
  }

  /**
   * Guarda los conductores autorizados además del arrendatario (cláusula 2).
   *
   * ⚠️ **Con el contrato firmado, no.** Los conductores van impresos en el PDF
   * y se le enseñan al arrendatario antes de firmar: su firma es el acuerdo
   * sobre quién puede conducir. Cambiarlos después dejaría el documento
   * firmado diciendo una cosa y la aplicación otra — y un PDF sellado no se
   * puede regenerar. Ahí la salida es un anexo en papel.
   *
   * Si el contrato está **generado pero sin firmar**, hay que volver a
   * generarlo para que salgan: esto no lo hace solo, y la pantalla lo avisa.
   */
  async updateAdditionalDrivers(
    reservationId: string,
    drivers: AdditionalDriver[]
  ): Promise<void> {
    const docRef = doc(this.firestore, `reservations/${reservationId}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      throw new Error('reservations.errors.notFound');
    }
    if ((snap.data() as Reservation).contractStatus === 'signed') {
      throw new Error('reservations.drivers.errors.contractSigned');
    }

    await updateDoc(docRef, this.cleanData({
      additionalDrivers: drivers,
      updatedAt: { seconds: Date.now() / 1000 }
    }));
  }

  /**
   * Borra una reserva **con todo lo que arrastra**: sus pagos, sus inspecciones
   * y las fotos que esas inspecciones subieron a Storage.
   *
   * Existe porque hasta ahora no había forma de limpiar desde la aplicación: ni
   * este método ni un botón. Una reserva creada por error o de prueba se
   * quedaba para siempre, y quitarla exigía entrar a la consola de Firebase a
   * borrar la reserva, cada uno de sus pagos y cada inspección a mano.
   *
   * ⚠️ **Una reserva con contrato firmado NO se borra.** Decisión de Dorel, y
   * la única coherente con la regla de Firestore que impide borrar un contrato
   * incluso siendo administrador: ese documento acredita un alquiler que
   * ocurrió de verdad, así que borrar la reserva lo dejaría apuntando al vacío.
   * Para esas está cancelar.
   *
   * Todo el borrado de Firestore va en un `writeBatch`: si algo falla no queda
   * una reserva sin sus pagos ni unos pagos sin su reserva. Las fotos se borran
   * antes, por el mismo motivo que en los clientes — si Storage falla, los
   * documentos siguen ahí y se puede reintentar.
   */
  async deleteReservation(id: string): Promise<void> {
    if (!this.permissions.can('deleteRecords')) {
      throw new Error('permissions.notAllowed');
    }

    const docRef = doc(this.firestore, `reservations/${id}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) {
      throw new Error('reservations.errors.notFound');
    }
    const reservation = snap.data() as Reservation;
    if (reservation.contractStatus === 'signed') {
      throw new Error('reservations.errors.deleteSignedContract');
    }

    // Las fotos de las dos inspecciones cuelgan de la misma carpeta.
    await this.storageService.deleteFolder(`inspections/${id}`);

    const batch = writeBatch(this.firestore);

    const payments = await getDocs(
      query(collection(this.firestore, 'payments'), where('reservationId', '==', id))
    );
    payments.forEach(p => batch.delete(p.ref));

    const inspections = await getDocs(
      query(collection(this.firestore, 'inspections'), where('reservationId', '==', id))
    );
    inspections.forEach(i => batch.delete(i.ref));

    batch.delete(docRef);
    await batch.commit();
  }

  /**
   * Close reservation. Only allowed from `returned` with the return
   * inspection completed and the deposit fully settled (refunded or
   * retained). Throws with a workflow i18n key otherwise.
   */
  async closeReservation(id: string): Promise<void> {
    const docRef = doc(this.firestore, `reservations/${id}`);
    const snap = await getDoc(docRef);
    if (!snap.exists()) throw new Error('Reserva no encontrada');
    const reservation = { id: snap.id, ...snap.data() } as Reservation;

    const pickup = await this.inspectionService
      .getInspectionByReservationAndType(id, 'pickup');
    const ret = await this.inspectionService
      .getInspectionByReservationAndType(id, 'return');

    /**
     * ⚠️ **La excepción se HONRA aquí, y antes no.** El guard se preguntaba en
     * crudo, así que «Saltar este paso» sobre el cierre escribía la excepción en
     * `workflowExceptions[]` —con su motivo, su autor y su fecha— y el servicio
     * la rechazaba igual: la reserva se quedaba atascada en `returned` **para
     * siempre**, sin más salida que la consola de Firestore.
     *
     * Y no era un caso raro, era el final natural del caso que la excepción
     * existe para cubrir: se entrega el coche a una empresa o a alguien de
     * confianza que paga más tarde —saltándose `startPickup`, que sí honraba su
     * excepción—, el coche vuelve, y entonces el cierre resulta imposible porque
     * el dinero sigue sin entrar.
     *
     * Es exactamente el arreglo que la entrega ya tenía y que aquí se quedó sin
     * hacer. Ahora los dos extremos del mismo camino se comportan igual.
     */
    const ctx = {
      reservation,
      pickupInspection: pickup || null,
      returnInspection: ret || null
    } as WorkflowContext;
    const decision = canWithException(assertCanClose(ctx), ctx, 'closeReservation');
    if (!decision.ok) {
      throw new Error(decision.reason);
    }

    await updateDoc(docRef, {
      reservationStatus: 'closed',
      updatedAt: { seconds: Date.now() / 1000 }
    });
    // Anything still seeded and untouched is not going to be collected on a
    // closed rental — otherwise the payment list contradicts the status.
    await this.paymentService.cancelUncollectedPayments(id);

    /**
     * ⚠️ **El reparto del propietario se reconoce solo al cerrar** (decisión de
     * Dorel, 14 de septiembre de 2026): no hay que acordarse de pulsar nada, y
     * el importe se le asigna con el porcentaje congelado en la reserva. Se
     * puede cambiar después desde su ficha, que es justo lo que él pidió.
     *
     * ⚠️ **Y no puede tumbar el cierre.** Si quien cierra es un empleado no
     * tiene permiso para escribir en `collaboratorSales`, así que el método
     * devuelve `0` y no lanza; el apunte lo recoge el siguiente administrador
     * que abra la ficha, y mientras tanto los informes ya lo cuentan porque el
     * devengo se deriva de la reserva. Perder el apunte es un retraso; perder
     * el cierre que el operador acaba de hacer, un problema mayor.
     */
    await this.collaboratorService.accrueFromReservation({
      ...reservation,
      reservationStatus: 'closed'
    });
  }

  /**
   * Escribe la reserva **y sus filas de pago en una sola operación**.
   *
   * ⚠️ **Eran hasta cuatro escrituras sueltas**: la reserva y una fila por
   * concepto (señal, resto, fianza). Si fallaba cualquiera menos la primera
   * quedaba una reserva a medias —creada, pero sin nada que cobrar— mientras la
   * pantalla decía que no se había podido crear. El operador la creaba otra vez
   * y acababa con dos, la segunda encima bloqueando el coche.
   *
   * `writeBatch` es atómico: entra todo o no entra nada. El id se pide antes
   * con `doc(collection)` porque las filas de pago lo llevan dentro;
   * `addDoc` no sirve aquí, ya que solo devuelve el id después de escribir.
   *
   * ⚠️ **Esto NO impide que dos operadores reserven el mismo coche.** La
   * disponibilidad se comprueba con una consulta y se escribe después, y entre
   * las dos cosas cabe otra reserva. No es un descuido: el SDK web **no permite
   * consultas dentro de una transacción** —solo lecturas por id—, así que no
   * hay forma de leer «¿hay alguna reserva que solape?» y escribir de forma
   * atómica desde el cliente. Cerrarlo de verdad pide una Cloud Function, donde
   * el admin SDK sí admite `transaction.get(query)`.
   *
   * Lo que sí se hace es **volver a comprobarlo aquí**, a ras del commit: entre
   * la comprobación del asistente y este punto hay una lectura del vehículo y
   * el cálculo del precio, y esa ventana era de cerca de un segundo. Ahora son
   * milisegundos. Reduce el riesgo; no lo elimina.
   */
  private async commitReservationWithPayments(
    reservation: Omit<Reservation, 'id'>,
    /**
     * El coche, **para congelar el reparto con su dueño**.
     *
     * Viaja hasta aquí en vez de resolverse en cada uno de los dos creadores a
     * propósito: así ninguno de los dos puede olvidarse: es el mismo motivo por
     * el que la reserva y sus filas de pago se escriben en un solo sitio.
     */
    vehicle: Vehicle,
    /**
     * El cobro de la señal que la reserva **adopta** en vez de volver a pedir.
     *
     * ⚠️ **Entra en el MISMO `writeBatch` que la reserva**, y ese es todo el
     * motivo de que viaje hasta aquí en vez de escribirse después. Separados,
     * un fallo entre medias dejaría la reserva creada diciendo que su señal
     * está cobrada y el cobro todavía suelto y atado a la solicitud: dos
     * documentos contándose cosas distintas sobre los mismos 50 €, y ninguna
     * pantalla donde se vea. Es la misma razón por la que las filas de cobro no
     * se siembran una a una.
     */
    adoptedSignal?: { paymentId: string }
  ): Promise<string> {
    const availability = await this.checkVehicleAvailability(
      reservation.vehicleId,
      toDate(reservation.pickupDateTime),
      toDate(reservation.returnDateTime)
    );
    if (!availability.available) {
      throw new Error(availability.conflictMessage || 'reservations.availability.conflict');
    }

    /**
     * ⚠️ **El reparto se congela aquí, como el precio.** `ownerShareSnapshotOf()`
     * devuelve `null` para un coche de Velto, que es la mayoría: entonces la
     * reserva no lleva el campo y no hay nada que liquidar.
     *
     * ⚠️ **El nombre sale del vehículo y NO de `collaborators`.** Esa colección
     * es de administrador en `firestore.rules`, y un empleado creando la reserva
     * de un coche cedido recibiría un error de permisos en mitad de la
     * operación. Lo escribe el administrador al asignar el coche; ver
     * `Vehicle.ownerCollaboratorName`.
     */
    const conReparto: Omit<Reservation, 'id'> = {
      ...reservation,
      ownerShareSnapshot:
        ownerShareSnapshotOf(vehicle, vehicle.ownerCollaboratorName) ?? undefined
    };

    const batch = writeBatch(this.firestore);

    const reservationRef = doc(this.reservationsRef);
    batch.set(reservationRef, this.cleanData(conReparto));

    const saved: Reservation = { id: reservationRef.id, ...conReparto };
    const paymentsRef = collection(this.firestore, 'payments');
    for (const row of this.paymentService.buildInitialPayments(reservationRef.id, saved)) {
      /**
       * ⚠️ **La señal NO se siembra si se está adoptando una ya cobrada.** Es
       * la mitad que faltaba: sin esto, la reserva nacería con su señal dada
       * por pagada **y** con una fila nueva pidiendo ese mismo dinero otra vez.
       * El resumen se deriva de `payments`, así que el alquiler quedaría
       * debiendo una cantidad que ya está en el banco y no habría forma de
       * cerrarlo.
       */
      if (adoptedSignal && row['type'] === 'initial_payment') continue;
      batch.set(doc(paymentsRef), row);
    }

    /**
     * Y el cobro que ya existía pasa a ser la señal de esta reserva.
     *
     * ⚠️ **`isFreePayment` se borra con `deleteField()` y se añade AQUÍ, fuera
     * del mapa.** Es un centinela —un objeto con propiedades propias— y
     * cualquier limpiador que lo recorriera lo dejaría en `{}`: Firestore
     * escribiría un mapa vacío en vez de borrar el campo. Es la regla de
     * `cleanForFirestore()`, y ya corrompió los timestamps de los contratos.
     *
     * ⚠️ **Y hay que borrarlo, no dejarlo.** Un cobro con `isFreePayment` sigue
     * siendo corregible desde la pantalla de Pagos; adoptado, su importe lo
     * gobierna la reserva (`isGovernedByReservation`), que es la que mueve
     * señal y resto a la vez sin alterar el total.
     */
    if (adoptedSignal) {
      /**
       * ⚠️ **Se LIMPIA, y esto falló de verdad al probarlo.** Las filas
       * sembradas pasan por `cleanData()` dentro de `buildInitialPayments()`;
       * ésta no pasaba por ninguno, y el `clientSnapshot` de un cliente sin
       * correo lleva `email: undefined` dentro. Firestore lo rechaza entero:
       * «Unsupported field value: undefined (found in field
       * clientSnapshot.email)», y como va en el mismo `writeBatch`, **no se
       * creaba la reserva tampoco**.
       *
       * Lo cazó recorrer el flujo contra desarrollo con un cliente de alta
       * rápida —sin correo, que es el caso normal al convertir—: el typecheck,
       * los tests y la build pasaban los tres.
       *
       * ⚠️ **Y el centinela se añade DESPUÉS de limpiar.** `deleteField()` es
       * un objeto con propiedades propias: dentro del mapa que se limpia, el
       * limpiador lo dejaría en `{}` y Firestore escribiría un mapa vacío en
       * vez de borrar el campo.
       */
      batch.update(doc(this.firestore, `payments/${adoptedSignal.paymentId}`), {
        ...this.cleanData(adoptedSignalFields(reservationRef.id, saved)),
        isFreePayment: deleteField()
      });
    }

    await batch.commit();
    return reservationRef.id;
  }

}
