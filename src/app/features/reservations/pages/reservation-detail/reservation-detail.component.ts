import { Component, DestroyRef, OnInit, inject, signal } from '@angular/core';
import { capitalizeWords, toReference, transformInput } from '@shared/utils/text-case.util';
import { reservationLocator } from '@shared/utils/reservation-locator.util';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { first } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { FieldProblems, hasProblems } from '@shared/utils/form-problems.util';
import { FormErrorComponent } from '@shared/components/form-error/form-error.component';
import { PaymentConceptPipe } from '@shared/pipes/payment-concept.pipe';
import { ReservationService } from '@features/reservations/services/reservation.service';
import { PaymentService } from '@features/payments/services/payment.service';
import { canIssueReceipt } from '@shared/utils/receipt.util';
import { ReceiptDialogComponent } from '@shared/components/receipt-dialog/receipt-dialog.component';
import { InspectionService } from '@features/inspections/services/inspection.service';
import { ContractService } from '@features/contracts/services/contract.service';
import { Contract, CONTRACT_STATUS_LABELS as CONTRACT_DOC_STATUS_LABELS, CONTRACT_STATUS_COLORS as CONTRACT_DOC_STATUS_COLORS } from '@shared/models/contract.model';
import {
  Reservation,
  RESERVATION_STATUS_LABELS,
  RESERVATION_PAYMENT_STATUS_LABELS,
  RESERVATION_CONTRACT_STATUS_LABELS,
  ReservationPaymentSummary,
  AdditionalDriver
} from '@shared/models/reservation.model';
import {
  Workflow,
  WorkflowDecision,
  WorkflowContext,
  canCancelReservation,
  ExceptionableAction,
  reasonOf,
  skipReasonSuggestions
} from '@shared/utils/reservation-workflow.util';
import {
  Payment,
  PaymentMethod,
  PaymentType,
  PAYMENT_TYPE_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_METHOD_ICONS
} from '@shared/models/payment.model';
import { Inspection, INSPECTION_STATUS_LABELS } from '@shared/models/inspection.model';
import { toDate } from '@shared/utils/reservation-date.util';
import { VehicleMaintenanceService } from '@features/vehicles/services/vehicle-maintenance.service';
import type { PapelCaducado } from '@shared/utils/vehicle-availability.util';
import {
  chargesVat,
  vatBreakdownOf,
  VatBreakdown
} from '@shared/utils/pricing.util';
import {
  collectedTotalsOf,
  calculateReservationPaymentSummary,
  calculatePendingAmount,
  calculatePaymentStatus,
  roundMoney
} from '@shared/utils/payment-summary.util';
import { summaryNeedsSync } from '@shared/utils/summary-sync.util';
import {
  PaymentGroup,
  PaymentGroupKey,
  groupPaymentsForReservation
} from '@shared/utils/payment-groups.util';
import { paymentConceptKey } from '@shared/utils/payment-concept.util';
import {
  TextosDeEspera,
  openDeferredTab,
  sendDeferredTab
} from '@shared/utils/deferred-tab.util';
import { ReservationDocumentService } from '@features/reservations/services/reservation-document.service';
import { RedsysPaymentService } from '@features/payments/services/redsys-payment.service';
import { FUEL_TYPE_LABELS, TRANSMISSION_LABELS } from '@shared/models/vehicle.model';
import { TranslateService } from '@core/i18n/translate.service';
import { NotificationService } from '@core/notifications/notification.service';
import { ReservationTimelineComponent } from '@shared/components/reservation-timeline/reservation-timeline.component';
import { ReservationNotesPanelComponent } from '@features/reservations/components/reservation-notes-panel/reservation-notes-panel.component';
import { ReservationOwnerShare } from '@shared/models/reservation.model';
// Con alias: los getters de la pantalla se llaman igual que las funciones, y
// sin renombrar el getter se llamaría a sí mismo.
import {
  ownerShareAmount as calcOwnerShare,
  veltoShareAmount as calcVeltoShare,
  veltoSharePercent as calcVeltoPercent
} from '@shared/utils/owner-share.util';
import { PermissionsService } from '@core/auth/permissions.service';
import { ClientService } from '@features/clients/services/client.service';
import { Client } from '@shared/models/client.model';
import {
  buildAdditionalDriver,
  driverFromClient,
  validateAdditionalDriver
} from '@shared/utils/additional-driver.util';
import { ConfirmService } from '@core/notifications/confirm.service';
import { depositAvailable } from '@shared/utils/deposit.util';
import { ClearInputDirective } from '@shared/directives/clear-input.directive';
import { EmailSentBadgeComponent } from '@shared/components/email-sent-badge/email-sent-badge.component';
import { emailSentOf, type EmailSent } from '@shared/utils/email-sent.util';
import { paymentLink } from '@shared/utils/payment-link.util';

@Component({
  selector: 'app-reservation-detail',
  standalone: true,
  imports: [CommonModule,
    FormsModule,
    TranslatePipe,
    PaymentConceptPipe,
    ReservationTimelineComponent,
    ReservationNotesPanelComponent, FormErrorComponent, RouterLink,
    ReceiptDialogComponent,
    ClearInputDirective,
    EmailSentBadgeComponent
  ],
  templateUrl: './reservation-detail.component.html',
  styleUrl: './reservation-detail.component.scss'
})
export class ReservationDetailComponent implements OnInit {
  private confirm = inject(ConfirmService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private reservationService = inject(ReservationService);
  private paymentService = inject(PaymentService);
  private inspectionService = inject(InspectionService);
  private maintenanceService = inject(VehicleMaintenanceService);
  private contractService = inject(ContractService);
  private documentService = inject(ReservationDocumentService);
  private redsysService = inject(RedsysPaymentService);
  private translateService = inject(TranslateService);
  private notifications = inject(NotificationService);
  private destroyRef = inject(DestroyRef);
  /** Público: las plantillas preguntan qué permite el rol. */
  permissions = inject(PermissionsService);
  private clientService = inject(ClientService);

  /** Id del pago cuya pasarela se está pidiendo, para no permitir dos clics. */
  readonly chargingPaymentId = signal<string | null>(null);

  // === Excepciones de workflow (N-7) ===
  /** Paso que se está saltando ahora mismo; `null` con el diálogo cerrado. */
  readonly skippingAction = signal<ExceptionableAction | null>(null);
  /** Motivo tecleado por el operador. Obligatorio. */
  skipReason = '';
  skipError = '';
  savingSkip = false;

  reservation: Reservation | null = null;
  payments: Payment[] = [];
  pickupInspection: Inspection | null = null;
  returnInspection: Inspection | null = null;
  contract: Contract | null = null;
  /**
   * El papel caducado que impide entregar este coche, si lo hay.
   *
   * Vive aquí y no en el `WorkflowContext` porque no es una condición de la
   * reserva —es del coche— y porque el workflow admite excepciones y esto no.
   */
  vehicleBlock: PapelCaducado | null = null;
  loading = true;
  generatingContract = false;
  creatingSigningLink = false;
  sendingEmail = false;
  showEmailForm = false;
  emailRecipient = '';
  emailError = '';
  copyToast = false;
  private copyToastTimer: any;
  loadingPayments = false;
  // Booking confirmation (N-2). Informative document: generating it writes
  // nothing back to the reservation.
  generatingBookingConfirmation = false;
  bookingConfirmationUrl = '';
  bookingConfirmationStorageUrl = '';
  bookingConfirmationError = '';
  cancelling = false;
  deleting = false;
  closingReservation = false;
  savingPayment = false;
  savingDeposit = false;

  // Forms
  showPaymentForm = false;
  showDepositForm = false;

  newPayment: {
    type: PaymentType;
    method: PaymentMethod;
    amount: number;
    paidAmount: number;
    concept: string;
    notes?: string;
  } = { type: 'initial_payment', method: 'cash', amount: 0, paidAmount: 0, concept: '' };

  depositForm: {
    type: 'refund' | 'retain';
    amount: number;
    method: PaymentMethod;
    reason?: string;
  } = { type: 'refund', amount: 0, method: 'cash' };

  PAYMENT_TYPE_LABELS = PAYMENT_TYPE_LABELS;
  PAYMENT_METHOD_LABELS = PAYMENT_METHOD_LABELS;
  PAYMENT_STATUS_COLORS = PAYMENT_STATUS_COLORS;
  PAYMENT_METHOD_ICONS = PAYMENT_METHOD_ICONS;

  /**
   * Los conceptos que el operador puede cobrar a mano desde la ficha.
   *
   * ⚠️ **La entrega y la recogida entran aquí**, aunque se siembren solas al
   * crear la reserva: hay clientes que piden el servicio **después** de haber
   * reservado —«ya que vienes, tráemelo»—, y sin estas dos opciones el cobro
   * habría que apuntarlo como «otros cargos», que es el cajón de lo que no se
   * sabe clasificar. Ahí dejaría de contarse como servicio y se sumaría a los
   * cargos extra, que son otra cosa.
   */
  paymentTypeOptions: PaymentType[] = [
    'initial_payment',
    'remaining_payment',
    'rental_payment',
    'delivery_fee',
    'collection_fee',
    'deposit'
  ];
  methodOptions: PaymentMethod[] = ['cash', 'bank_transfer', 'bizum', 'physical_pos', 'redsys', 'manual_card', 'other'];

  /**
   * Tax split of the rental, at the rate AND in the direction frozen on the
   * reservation. No total ever moves.
   */
  get vat(): VatBreakdown {
    // Reads the direction frozen on the reservation, not today's default: a
    // reservation priced when tariffs were VAT-inclusive still splits that way.
    return vatBreakdownOf(this.reservation?.pricingSnapshot ?? {});
  }

  /** The rate as a percentage, for the "IVA (21 %)" label. */
  get vatPercent(): number {
    return Math.round(this.vat.rate * 100);
  }

  /**
   * ¿Esta reserva lleva IVA? Con el tipo congelado a 0 no lo lleva, y entonces
   * la ficha tampoco lo enseña: ni base imponible ni cuota, solo el total. Es el
   * mismo dato con el que el contrato decide no mencionarlo.
   */
  get hasVat(): boolean {
    return chargesVat(this.reservation?.pricingSnapshot ?? {});
  }

  // La entrega y la recogida a domicilio ya no se derivan aquí: se leen de sus
  // propias filas de cobro, en el bloque «servicios» de la tarjeta del dinero.
  // El getter que las recalculaba desde `deliveryFees` se quedó sin usar al
  // retirar la tarjeta vieja y se ha borrado, para que no haya dos formas de
  // llegar al mismo importe.

  /**
   * Capitaliza el nombre del conductor adicional según se escribe.
   *
   * ⚠️ **Acaba IMPRESO en el contrato**, bajo el arrendatario y como la
   * persona a la que la cláusula 2 autoriza a conducir. Un «juan garcía» en
   * minúsculas no es un detalle de pantalla: sale así en el PDF que se sella y
   * que el cliente firma, y un contrato firmado no se regenera.
   */
  onDriverNameInput(event: Event): void {
    this.driverForm.fullName = transformInput(
      event.target as HTMLInputElement,
      capitalizeWords
    );
  }

  /**
   * El documento y el carné, en mayúsculas y sin espacios según se escriben.
   *
   * ⚠️ **`buildAdditionalDriver()` ya los normaliza al guardar, y aun así hacen
   * falta aquí.** Lo que normaliza el util es lo que se escribe en Firestore;
   * lo que el operador tiene delante mientras teclea es otra cosa, y salía
   * «X9400726m». Sobre un DNI eso no es un detalle estético: el campo de al
   * lado detecta **duplicados comparando la cadena en mayúsculas**, así que dos
   * grafías del mismo documento se leen distinto en pantalla y el operador no
   * puede comprobar a ojo lo que la aplicación sí distingue.
   *
   * Misma convención que la matrícula, el VIN y el documento del cliente:
   * `toReference()` es la única autoridad sobre esto.
   */
  onDriverDocumentInput(event: Event): void {
    this.driverForm.documentNumber = transformInput(
      event.target as HTMLInputElement,
      toReference
    );
  }

  onDriverLicenseInput(event: Event): void {
    this.driverForm.drivingLicenseNumber = transformInput(
      event.target as HTMLInputElement,
      toReference
    );
  }

  // --- El reparto con el dueño del coche -----------------------------------

  /** El reparto congelado, o `null` si el coche es de Velto. */
  get ownerShare(): ReservationOwnerShare | null {
    return this.reservation?.ownerShareSnapshot ?? null;
  }

  /**
   * Lo que le correspondería al propietario por este alquiler.
   *
   * ⚠️ **La base es el neto del alquiler, y solo el alquiler**: sin IVA, sin
   * fianza y sin cargos extra. La aritmética está en `owner-share.util.ts`, que
   * es la única autoridad — recalcularla aquí sería la segunda.
   *
   * ⚠️ **Es una previsión, no una deuda todavía.** La parte se devenga **al
   * cerrar** la reserva, cuando los importes ya son definitivos; hasta entonces
   * esta cifra se mueve si se mueve el precio. La pantalla lo dice con todas
   * las letras, porque un número con un euro delante se lee como dinero
   * comprometido.
   */
  get ownerShareAmount(): number {
    const share = this.ownerShare;
    if (!share) return 0;
    return calcOwnerShare(this.reservation?.pricingSnapshot?.netPrice ?? 0, share.sharePercent);
  }

  /** Lo que le queda a Velto de este alquiler, que es el resto del neto. */
  get veltoShareAmount(): number {
    const share = this.ownerShare;
    if (!share) return 0;
    return calcVeltoShare(this.reservation?.pricingSnapshot?.netPrice ?? 0, share.sharePercent);
  }

  get veltoSharePercent(): number {
    return calcVeltoPercent(this.ownerShare?.sharePercent ?? 0);
  }

  /**
   * The booking confirmation only makes sense once the signal is in: before
   * that, a document titled "reserva confirmada" would be claiming something
   * that has not happened. The Cloud Function refuses it too.
   */
  get canIssueBookingConfirmation(): boolean {
    const status = this.reservation?.reservationStatus;
    return status === 'confirmed' || status === 'delivered' || status === 'returned' || status === 'closed';
  }

  /**
   * Facturar **no depende del estado de la reserva**, al contrario que todo lo
   * demás de esta pantalla.
   *
   * Una factura se emite cuando el cliente la pide: puede ser antes de cobrar
   * —hay empresas que la necesitan para poder pagar— o meses después, cuando
   * alguien se acuerda. Así que lo único que se comprueba es el permiso; el
   * workflow no tiene nada que decir aquí.
   */
  get canIssueInvoice(): boolean {
    return !!this.reservation?.id && this.permissions.can('viewInvoices');
  }

  /**
   * Generates the booking confirmation and copies its link, ready to paste
   * into WhatsApp.
   *
   * This does NOT touch the reservation: it is an informative document, not a
   * step of the workflow. Handing the customer this PDF must not bring the
   * pickup any closer — only a signed contract does that.
   */
  async generateBookingConfirmation(): Promise<void> {
    if (!this.reservation?.id) return;

    this.generatingBookingConfirmation = true;
    this.bookingConfirmationError = '';
    try {
      const response = await this.documentService.generateBookingConfirmation(this.reservation.id);
      // Short link for the customer, Storage URL for the operator's own view.
      this.bookingConfirmationUrl = response.pdfUrl;
      this.bookingConfirmationStorageUrl = response.storageUrl;
      await this.copyBookingConfirmationLink();
    } catch (error) {
      console.error('Error generating booking confirmation:', error);
      this.bookingConfirmationError = 'reservations.bookingConfirmation.error';
    } finally {
      this.generatingBookingConfirmation = false;
    }
  }

  async copyBookingConfirmationLink(): Promise<void> {
    if (!this.bookingConfirmationUrl) return;
    const copied = await this.documentService.copyToClipboard(this.bookingConfirmationUrl);
    if (copied) this.showCopyToast();
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.watchReservation(id);
    } else {
      this.router.navigate(['/reservations']);
    }
  }

  /**
   * Live subscription: the reservation document changes while this screen is
   * open (the customer signs, an inspection completes). The related
   * collections are loaded once, on the first emission — re-running them on
   * every field change would refetch payments and inspections needlessly.
   *
   * ⚠️ **Tres de las cuatro cargas de esta pantalla son streams VIVOS, y por eso
   * se llaman `watch…`.** Un stream vivo no termina, así que llamarlas otra vez
   * no refresca: **abre una suscripción más** y deja abierta la anterior.
   * `takeUntilDestroyed` solo las cierra al salir de la pantalla, no entre
   * llamadas. Las tenía cada una de dos a tres llamadas de más —«refrescar»
   * después de registrar un cobro, de mover la fianza, de generar el contrato—,
   * y cada una apilaba un oyente de Firestore, una reconciliación de pagos y una
   * escritura. No hacen falta: quien escribe es el servicio o una Cloud
   * Function, y Firestore reemite solo. `loadInspections` sí lee una vez y sí se
   * puede volver a llamar; el nombre es lo que separa un caso del otro.
   */
  watchReservation(id: string): void {
    this.loading = true;
    let relatedLoaded = false;

    this.reservationService
      .getReservationById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (reservation: Reservation | null) => {
          if (!reservation) {
            this.router.navigate(['/reservations']);
            return;
          }
          this.reservation = reservation;
          this.loading = false;

          if (!relatedLoaded) {
            relatedLoaded = true;
            this.watchPayments(id);
            this.loadInspections(id);
            this.watchContract(id);
            this.loadVehicleBlock(reservation);
            this.loadClient(reservation);
          }
        },
        error: (error) => {
          console.error('Error loading reservation:', error);
          this.loading = false;
        }
      });
  }

  /**
   * La ficha **viva** del arrendatario.
   *
   * ⚠️ **No es para pintarla —eso ya lo hace el `clientSnapshot`— sino para que
   * el workflow decida con el dato de hoy.** `canGenerateContract()` exige el
   * documento del cliente, y el snapshot se congela al crear la reserva: con el
   * flujo normal —crearla con lo que trae la web y completar el DNI cuando el
   * cliente lo manda— seguiría vacío para siempre y el contrato no se
   * desbloquearía nunca.
   *
   * ⚠️ **Se lee una vez (`first()`), no se escucha.** Lo que cambia mientras
   * alguien mira una reserva es el contrato —lo firma el cliente en su móvil— y
   * los pagos; una ficha de cliente no. Un oyente más por pantalla que no aporta
   * nada es el «refrescar volviendo a llamar» que ya costó siete suscripciones
   * apiladas. ⚠️ Y `first()` no es opcional: `getClientById()` devuelve un
   * stream vivo, así que sin él queda un oyente abierto por cada reserva que se
   * abra.
   *
   * ⚠️ **Su fallo no tumba la pantalla.** Sin cliente, el guard cae al snapshot
   * y el backend sigue comprobándolo al generar: lo peor que pasa es que el
   * botón quede apagado de más, no que se escape un contrato sin identificar.
   */
  private loadClient(reservation: Reservation): void {
    if (!reservation.clientId) return;
    this.clientService
      .getClientById(reservation.clientId)
      .pipe(first(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (client) => (this.client = client),
        error: (error) => console.error('No se pudo cargar el cliente:', error)
      });
  }

  /** La ficha viva del arrendatario. Ver `loadClient()`. */
  client: Client | null = null;

  /**
   * La ITV o el seguro del coche, contra la fecha de devolución de ESTA reserva.
   *
   * ⚠️ **Se carga una vez y no se vigila.** Una fecha de ITV no cambia mientras
   * alguien mira una reserva; lo que sí cambia es el contrato —lo firma el
   * cliente en su móvil— y por eso aquel sí escucha. Un oyente más por pantalla
   * que no aporta nada es el «refrescar volviendo a llamar» que ya costó siete
   * suscripciones apiladas.
   *
   * Si la consulta falla no se bloquea nada: el servicio vuelve a preguntar
   * antes de entregar el coche, y esa es la que de verdad impide.
   */
  private loadVehicleBlock(reservation: Reservation): void {
    this.maintenanceService
      .papelCaducadoDe(reservation.vehicleId, toDate(reservation.returnDateTime))
      .then((bloqueo) => (this.vehicleBlock = bloqueo ?? null))
      .catch((err) => console.error('Error loading vehicle maintenance block:', err));
  }

  /**
   * Live subscription: the contract status changes underneath this screen when
   * the operator issues a signing link and, more importantly, when the customer
   * signs on their own phone. `takeUntilDestroyed` closes the Firestore
   * listener when the view goes away.
   */
  watchContract(reservationId: string): void {
    this.contractService
      .getContractByReservation(reservationId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (c: Contract | null) => {
          this.contract = c;
          if (c && !this.emailRecipient) {
            this.emailRecipient = c.clientSnapshot?.email || '';
          }
          // `workflowCtx` is a getter, so the guards and the timeline pick the
          // new status up on the next change detection pass by themselves.
        },
        error: (err) => console.error('Error loading contract:', err)
      });
  }

  loadInspections(reservationId: string): void {
    this.inspectionService.getInspectionsByReservation(reservationId).subscribe({
      next: (inspections) => {
        this.pickupInspection = inspections.find(i => i.type === 'pickup') || null;
        this.returnInspection = inspections.find(i => i.type === 'return') || null;
      },
      error: (error) => {
        console.error('Error loading inspections:', error);
      }
    });
  }

  /**
   * Los pagos de la reserva, **escuchando**.
   *
   * ⚠️ **Quien da un cobro por bueno es el webhook de Redsys, no esta
   * pantalla.** El operador cobra con tarjeta, el cliente paga en la pasarela y
   * el aviso llega al backend segundos después. Con una lectura única la fila se
   * quedaba en «Pendiente» hasta que alguien pulsaba F5 — y quien acaba de ver
   * pagar al cliente delante no entiende por qué la aplicación dice que no.
   *
   * ⚠️ **`takeUntilDestroyed` no es opcional aquí.** Un stream vivo no termina
   * nunca: sin desengancharlo, la suscripción sobrevive a la pantalla y sigue
   * escribiendo en un componente que ya no existe. Y con
   * `reconcileAfterExternalPayment()` dentro, seguiría además **escribiendo en
   * Firestore** desde una reserva que el operador ya cerró.
   */
  watchPayments(reservationId: string): void {
    this.loadingPayments = true;
    this.paymentService
      .watchPaymentsByReservation(reservationId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (payments) => {
          this.payments = payments;
          this.loadingPayments = false;
          void this.reconcileAfterExternalPayment(reservationId);
        },
        error: (error) => {
          console.error('Error loading payments:', error);
          this.loadingPayments = false;
        }
      });
  }

  /**
   * Vuelve a cuadrar la reserva cuando un pago se ha cobrado **fuera de esta
   * pantalla**, que hoy significa: por Redsys.
   *
   * El webhook es quien da un pago por bueno —es la única confirmación que
   * vale— pero solo escribe en la colección `payments`. Los campos que la
   * reserva lleva embebidos (`initialPayment`, `paymentStatus`, y la
   * transición a `confirmed`) los calcula el frontend, así que sin esto se
   * cobraba la señal con tarjeta y la reserva seguía diciendo «Reservado» y
   * «pendiente» con el dinero ya en la cuenta.
   *
   * Se compara contra los pagos reales y solo se escribe si difieren, así que
   * converge y para: una visita normal no genera escrituras.
   *
   * ⚠️ Esto cuadra la reserva **cuando alguien la abre**. Es suficiente
   * mientras el operador esté delante del cobro, que es el caso de hoy. El día
   * que un cliente reserve y pague por su cuenta —desde la web pública, que se
   * construye en otro proyecto y enlazará con este— el cálculo tendrá que vivir
   * en la Cloud Function: nadie garantiza que alguien abra esta pantalla.
   */
  private async reconcileAfterExternalPayment(reservationId: string): Promise<void> {
    if (!this.reservation) return;

    // Se compara contra el resumen recalculado, no contra tres importes
    // sueltos: así entra cualquier divergencia, incluida la del estado de pago
    // cuando quedan cargos extra pendientes.
    const fresco = calculateReservationPaymentSummary(this.payments, this.reservation);
    const guardado = this.reservation.paymentSummary;

    /**
     * ⚠️ **La comparación vive en un util con tests, y no aquí.**
     *
     * Era una lista de campos escrita a mano, y **le faltaban los tres
     * `*Required`**. Eso dejaba ciego a este reconciliador justo ante el único
     * cambio que de verdad tenía que arreglar: un reparto entre la señal y el
     * resto **no mueve el total** —`redistributeInitialPayment()` lo mantiene
     * así a propósito—, de modo que `totalPending` y `paymentStatus` salían
     * idénticos antes y después y la copia no se corregía nunca.
     *
     * Medido en producción el 26 de septiembre de 2026: `payments` decía 0 de
     * señal y 650 de resto, la copia decía 50 y 600, y el panel pedía cobrar una
     * señal que el operador acababa de quitar. Abrir la ficha mil veces no lo
     * arreglaba.
     *
     * El comentario que había aquí —«al añadir un campo al resumen hay que venir
     * aquí, o la copia no se pone al día nunca»— describía exactamente el
     * mecanismo que acabó fallando: **acordarse**. `summaryNeedsSync()` recorre
     * el resumen entero, y su test mueve campo por campo, así que un campo nuevo
     * entra solo.
     */
    const desincronizada =
      fresco.paymentStatus !== this.reservation.paymentStatus ||
      summaryNeedsSync(fresco, guardado);
    if (!desincronizada) return;

    try {
      // No hace falta recargar: la reserva llega por una suscripción viva, así
      // que la propia escritura la refresca en pantalla.
      await this.paymentService.syncReservationPaymentStatus(reservationId);
    } catch (error) {
      console.error('Error reconciling reservation after external payment:', error);
    }
  }

  // === Conductores autorizados (cláusula 2 del contrato) ===

  /**
   * El caso real no es el segundo conductor puntual: son cuadrillas que
   * alquilan un coche entre varios y se turnan. Por eso se añaden de uno en uno
   * y lo normal es elegirlos de la lista de clientes, donde ya están.
   */
  showDriverForm = false;
  savingDrivers = false;
  driverSubmitted = false;
  driverProblems: FieldProblems = {};
  driverSearch = '';
  driverCandidates: Client[] = [];
  driverForm: { fullName: string; documentNumber: string; drivingLicenseNumber: string } = {
    fullName: '',
    documentNumber: '',
    drivingLicenseNumber: ''
  };

  get additionalDrivers(): AdditionalDriver[] {
    return this.reservation?.additionalDrivers || [];
  }

  /**
   * Solo se pueden tocar mientras el contrato no esté firmado.
   *
   * Los conductores van impresos en el PDF y se le enseñan al arrendatario
   * antes de firmar: su firma es el acuerdo sobre quién conduce. Cambiarlos
   * después dejaría el documento firmado diciendo una cosa y la aplicación
   * otra, y un PDF sellado no se puede regenerar.
   */
  canEditDrivers(): boolean {
    return this.reservation?.contractStatus !== 'signed';
  }

  /**
   * Avisa de que el contrato ya generado no menciona a estos conductores.
   *
   * Entregar un contrato que no nombra a quien va a conducir es justo lo que la
   * cláusula 2 prohíbe, y no se nota hasta que alguien lee el PDF.
   */
  driversNeedContractRegen(): boolean {
    const status = this.reservation?.contractStatus;
    return this.additionalDrivers.length > 0 &&
      (status === 'generated' || status === 'pending_signature');
  }

  openDriverForm(): void {
    this.showDriverForm = true;
    this.driverSubmitted = false;
    this.driverProblems = {};
    this.driverSearch = '';
    this.driverCandidates = [];
    this.driverForm = { fullName: '', documentNumber: '', drivingLicenseNumber: '' };
  }

  closeDriverForm(): void {
    this.showDriverForm = false;
  }

  /** Busca entre los clientes ya dados de alta: una cuadrilla que repite ya está. */
  searchDriverClients(): void {
    const term = this.driverSearch.trim();
    if (term.length < 2) {
      this.driverCandidates = [];
      return;
    }
    this.clientService.searchClients(term).subscribe(clients => {
      // Fuera el propio arrendatario: ya es conductor por defecto, y ofrecerlo
      // como «adicional» invita a declararlo dos veces.
      this.driverCandidates = clients
        .filter(c => c.id !== this.reservation?.clientId)
        .slice(0, 5);
    });
  }

  /** Rellena el formulario desde una ficha; el operador confirma con «Añadir». */
  addDriverFromClient(client: Client): void {
    const driver = driverFromClient(client);
    this.driverForm = {
      fullName: driver.fullName,
      documentNumber: driver.documentNumber || '',
      drivingLicenseNumber: driver.drivingLicenseNumber || ''
    };
    this.pendingDriverClientId = client.id;
    this.driverCandidates = [];
    this.driverSearch = '';
  }

  /** De qué ficha salió el conductor que se está añadiendo, si salió de una. */
  private pendingDriverClientId?: string;

  async addDriver(): Promise<void> {
    if (!this.reservation?.id) return;
    this.driverSubmitted = true;
    this.driverProblems = validateAdditionalDriver(this.driverForm, this.additionalDrivers);
    if (hasProblems(this.driverProblems)) return;

    const driver = buildAdditionalDriver({
      clientId: this.pendingDriverClientId,
      ...this.driverForm
    });
    await this.saveDrivers([...this.additionalDrivers, driver]);
    if (!hasProblems(this.driverProblems)) {
      this.pendingDriverClientId = undefined;
      this.closeDriverForm();
    }
  }

  async removeDriver(index: number): Promise<void> {
    if (!this.reservation?.id) return;
    await this.saveDrivers(this.additionalDrivers.filter((_, i) => i !== index));
  }

  private async saveDrivers(drivers: AdditionalDriver[]): Promise<void> {
    if (!this.reservation?.id) return;
    this.savingDrivers = true;
    try {
      await this.reservationService.updateAdditionalDrivers(this.reservation.id, drivers);
      // La reserva llega por una suscripción viva, pero se refleja ya para que
      // la lista no parpadee entre la escritura y el eco de Firestore.
      this.reservation.additionalDrivers = drivers;
    } catch (error: any) {
      console.error('Error saving additional drivers:', error);
      this.notifications.error(error?.message || 'reservations.drivers.errors.save');
    } finally {
      this.savingDrivers = false;
    }
  }

  goBack(): void {
    this.router.navigate(['/reservations']);
  }

  // === El localizador de la reserva ===

  /**
   * El número que el cliente tiene delante cuando llama.
   *
   * ⚠️ **No es un campo de la reserva: no existe ninguno.** El documento solo
   * guarda el id de Firestore, y `reservationLocator()` es su forma legible —la
   * misma que ya imprimen el justificante, el parte de inspección y el recibo.
   * Enseñar aquí cualquier otra cosa sería un segundo número del mismo
   * alquiler.
   */
  locator(): string {
    return reservationLocator(this.reservation?.id);
  }

  /** El tic sobre el botón, aparte del aviso. */
  readonly locatorCopied = signal(false);
  private locatorCopiedTimer: ReturnType<typeof setTimeout> | null = null;

  /**
   * Copia el localizador y lo dice.
   *
   * ⚠️ **Se copia el localizador, nunca el id.** Seis caracteres no permiten
   * reconstruir los veinte, y el id es el secreto del enlace corto `/d/r{id}`.
   *
   * ⚠️ **El tic va ADEMÁS del aviso, no en su lugar.** El aviso sale abajo a la
   * derecha y este botón está arriba a la izquierda: en un monitor ancho el
   * operador puede no mirar allí. Y el temporizador se **cancela** antes de
   * rearmarse, o dos pulsaciones seguidas dejarían el primero apagando el tic
   * de la segunda.
   *
   * ⚠️ **Y el fallo se dice.** Un botón de copiar que no copia y se calla deja
   * al operador dictándole al cliente un número que no está en el portapapeles.
   */
  async copyLocator(): Promise<void> {
    const copied = await this.documentService.copyToClipboard(this.locator());
    if (!copied) {
      this.notifications.error('common.copyFailed');
      return;
    }
    this.notifications.success('reservations.locatorCopied');
    this.locatorCopied.set(true);
    if (this.locatorCopiedTimer) clearTimeout(this.locatorCopiedTimer);
    this.locatorCopiedTimer = setTimeout(() => this.locatorCopied.set(false), 2000);
  }

  /**
   * Refresh the local reservation snapshot when a new internal note
   * is added through the notes panel.  We do NOT re-fetch the
   * entire reservation (lightweight) — just patch the array so the
   * panel re-renders with the new entry.
   */
  showCancelModal = false;

  openCancelModal(): void {
    this.showCancelModal = true;
  }

  closeCancelModal(): void {
    this.showCancelModal = false;
  }

  async cancelReservation(): Promise<void> {
    if (!this.reservation?.id) return;

    this.cancelling = true;
    try {
      await this.reservationService.cancelReservation(this.reservation.id);
      this.reservation.reservationStatus = 'cancelled';
      this.showCancelModal = false;
    } catch (error) {
      console.error('Error cancelling reservation:', error);
      this.notifications.error('reservations.errors.cancel', { retry: () => void this.cancelReservation() });
    } finally {
      this.cancelling = false;
    }
  }

  getPickupDate(): Date {
    return this.reservation ? toDate(this.reservation.pickupDateTime) : new Date();
  }

  /**
   * Cerrar el alquiler.
   *
   * ⚠️ **Cerrar no cobra ni perdona nada.** Los cargos extra que queden
   * pendientes siguen siendo deuda del cliente después de cerrar, así que si
   * los hay se pregunta antes, con el importe delante. Cerrar en silencio una
   * reserva con 145 € sin cobrar es exactamente cómo se pierde ese dinero: el
   * alquiler desaparece de la lista de trabajo y nadie vuelve a mirarlo.
   *
   * No **bloquea** el cierre a propósito. Reclamar un cargo puede llevar
   * semanas y la agencia necesita cerrar la operación mientras tanto; lo que no
   * puede es no enterarse.
   */

  /**
   * Borra la reserva con sus pagos, sus inspecciones y sus fotos.
   *
   * Solo aparece sin contrato firmado: uno firmado acredita un alquiler que
   * ocurrió, no se borra nunca, y dejarlo apuntando a una reserva que ya no
   * existe sería peor que no poder limpiar. Para esas está cancelar.
   *
   * ⚠️ Pregunta con `ConfirmService`, como el resto de la aplicación. Había tres
   * modales escritos a mano para la misma pregunta —aquí, en el vehículo y en el
   * cliente— y el del cliente **no tenía estilo ninguno**: siete clases que no
   * declaraba ningún SCSS. Tres copias de algo son tres ocasiones de que una se
   * rompa sin que nadie lo note.
   */
  async deleteReservation(): Promise<void> {
    if (!this.reservation?.id) return;
    const ok = await this.confirm.ask({
      title: 'common.delete',
      message: 'reservations.confirmDelete',
      confirmLabel: 'common.delete',
      danger: true
    });
    if (!ok) return;

    this.deleting = true;
    try {
      await this.reservationService.deleteReservation(this.reservation.id);
      this.router.navigate(['/reservations']);
    } catch (error: any) {
      // El servicio rechaza con clave i18n; sin esto el operador pulsaba
      // «Borrar» y no pasaba nada visible.
      this.notifications.error(error?.message || 'reservations.errors.delete');
    } finally {
      this.deleting = false;
    }
  }

  async closeReservation(): Promise<void> {
    if (!this.reservation?.id) return;

    const pending = this.extraChargesPending;
    if (pending > 0) {
      // El importe va delante: cerrar con cargos pendientes no los cobra ni
      // los perdona, así que la pregunta tiene que decir cuánto se queda vivo.
      const seguir = await this.confirm.ask({
        title: 'reservations.closeWithPendingChargesTitle',
        message: 'reservations.closeWithPendingCharges',
        params: { amount: pending.toFixed(2) },
        confirmLabel: 'reservations.actions.close'
      });
      if (!seguir) return;
    }

    this.closingReservation = true;
    try {
      await this.reservationService.closeReservation(this.reservation.id);
      if (this.reservation) {
        this.reservation.reservationStatus = 'closed';
      }
    } catch (error: any) {
      console.error('Error closing reservation:', error);
      // El servicio rechaza con una razón del workflow, que ya es una clave
      // i18n (`workflow.*`). Va tal cual al aviso, que la traduce.
      this.notifications.error(error?.message || 'workflow.cannotClose');
    } finally {
      this.closingReservation = false;
    }
  }

  getReturnDate(): Date {
    return this.reservation ? toDate(this.reservation.returnDateTime) : new Date();
  }

  // The *_LABELS maps hold i18n keys, and the template calls these getters
  // without a `| translate`, so they resolve the key here.
  getStatusLabel(status: string): string {
    return this.t(RESERVATION_STATUS_LABELS[status as keyof typeof RESERVATION_STATUS_LABELS], status);
  }

  getPaymentLabel(status: string): string {
    return this.t(
      RESERVATION_PAYMENT_STATUS_LABELS[status as keyof typeof RESERVATION_PAYMENT_STATUS_LABELS],
      status
    );
  }

  /**
   * Estado de **un pago** (`pending`, `paid`, `cancelled`, `refunded`…).
   *
   * Ojo con el mapa: esto usaba `RESERVATION_PAYMENT_STATUS_LABELS`, que es el
   * estado de pago **de la reserva** y solo conoce `pending`, `partial` y
   * `paid`. Un pago `cancelled` no estaba ahí, así que caía al respaldo y se
   * pintaba **«cancelled» en crudo, en inglés** — visible al cancelar una
   * reserva. La traducción existía desde siempre en `payments.status.*`.
   */
  getPaymentStatusLabel(status: string): string {
    return this.t(
      PAYMENT_STATUS_LABELS[status as keyof typeof PAYMENT_STATUS_LABELS],
      status
    );
  }

  getContractLabel(status: string): string {
    return this.t(
      RESERVATION_CONTRACT_STATUS_LABELS[status as keyof typeof RESERVATION_CONTRACT_STATUS_LABELS],
      status
    );
  }

  /** Resolve an i18n key, falling back to the raw value for unknown states. */
  private t(key: string | undefined, fallback: string): string {
    return key ? this.translateService.translate(key) : fallback;
  }

  getStatusClass(status: string): string {
    const statusClasses: Record<string, string> = {
      reserved: 'status-reserved',
      confirmed: 'status-confirmed',
      delivered: 'status-delivered',
      returned: 'status-returned',
      closed: 'status-closed',
      cancelled: 'status-cancelled'
    };
    return statusClasses[status] || '';
  }

  getPaymentStatusClass(status: string): string {
    const statusClasses: Record<string, string> = {
      pending: 'payment-pending',
      partial: 'payment-partial',
      paid: 'payment-paid',
      refunded: 'payment-refunded'
    };
    return statusClasses[status] || '';
  }

  // `canCancel()` vivía aquí y copiaba la regla a mano: solo dejaba cancelar en
  // `reserved`, mientras `canCancelReservation()` —que delega en el workflow,
  // la única autoridad— también lo permite en `confirmed`. Las dos reglas
  // convivían en este mismo fichero, así que una reserva con la señal cobrada
  // mostraba un botón «Cancelar» **muerto y sin explicar por qué**: el `title`
  // salía vacío porque el workflow no tenía nada que objetar.

  getFuelLabel(fuel: string): string {
    return this.t(FUEL_TYPE_LABELS[fuel as keyof typeof FUEL_TYPE_LABELS], fuel);
  }

  getTransmissionLabel(trans: string): string {
    return this.t(TRANSMISSION_LABELS[trans as keyof typeof TRANSMISSION_LABELS], trans);
  }

  // === Payment methods ===

  /** Si ya se ha intentado registrar el cobro. */
  paymentSubmitted = false;

  /**
   * Lo que impide registrar el cobro.
   *
   * ⚠️ Un cobro a 0 no es un cobro: liquidaría la fila pendiente sembrada al
   * crear la reserva **sin haber cobrado nada**, y esa fila no volvería a
   * aparecer como pendiente. Es la razón por la que esto se comprueba.
   */
  get paymentProblems(): FieldProblems {
    const problems: FieldProblems = {};
    if (this.newPayment.amount <= 0 && this.newPayment.paidAmount <= 0) {
      problems['amount'] = 'payments.errors.invalidAmount';
    }
    return problems;
  }

  async registerPayment(): Promise<void> {
    if (!this.reservation?.id) return;

    // Antes era un `alert()`: una ventana del navegador que hay que cerrar para
    // poder ver el campo que te está señalando.
    this.paymentSubmitted = true;
    if (hasProblems(this.paymentProblems)) return;

    this.savingPayment = true;
    try {
      // `registerReservationPayment` settles the pending row seeded at
      // reservation time instead of adding a duplicate next to it.
      await this.paymentService.registerReservationPayment({
        reservationId: this.reservation.id,
        clientId: this.reservation.clientId,
        vehicleId: this.reservation.vehicleId,
        type: this.newPayment.type,
        method: this.newPayment.method,
        amount: this.newPayment.amount,
        paidAmount: this.newPayment.paidAmount,
        // ⚠️ **El centinela de «no escribió nada» es la cadena vacía, nunca el
        // tipo.** Mandando el enumerado, `settlePendingPayment()` lo tomaba por
        // concepto tecleado —compara contra el tipo de la fila DESTINO, que al
        // repartir un «pago completo» nunca es `rental_payment`— y pisaba el
        // «Señal reserva» sembrado con la cadena `rental_payment`, que después
        // se pinta en crudo en cuatro pantallas y en el recibo en PDF. Así se
        // escribieron 6 de las 11 filas de cobro de producción.
        concept: this.newPayment.concept.trim(),
        notes: this.newPayment.notes,
        source: 'manual',
        reservationSnapshot: {
          pickupDateTime: this.reservation.pickupDateTime,
          returnDateTime: this.reservation.returnDateTime,
          totalDays: this.reservation.totalDays,
          finalPrice: this.reservation.pricingSnapshot?.finalPrice
        },
        clientSnapshot: this.reservation.clientSnapshot,
        vehicleSnapshot: this.reservation.vehicleSnapshot
      });
      // Sin refrescar a mano: el pago nuevo y el resumen que el servicio
      // recalcula llegan por los dos streams vivos (ver `watchReservation`).
      this.showPaymentForm = false;
      this.resetPaymentForm();
    } catch (error) {
      console.error('Error registering payment:', error);
      this.notifications.error('reservations.errors.registerPayment');
    } finally {
      this.savingPayment = false;
    }
  }

  async processDeposit(): Promise<void> {
    if (!this.reservation?.id) return;
    this.savingDeposit = true;
    try {
      if (this.depositForm.type === 'refund') {
        await this.paymentService.refundDeposit(
          this.reservation.id,
          this.depositForm.amount,
          this.depositForm.method,
          this.depositForm.reason
        );
      } else {
        await this.paymentService.retainDeposit(
          this.reservation.id,
          this.depositForm.amount,
          this.depositForm.reason || 'Retención fianza'
        );
      }
      // Igual que en `registerPayment`: los streams vivos traen el movimiento
      // de fianza y el resumen recalculado sin volver a suscribirse.
      this.showDepositForm = false;
      this.depositForm = { type: 'refund', amount: 0, method: 'cash' };
    } catch (error) {
      console.error('Error processing deposit:', error);
      /**
       * ⚠️ **El motivo exacto estaba traducido a tres idiomas y no se enseñaba
       * en ninguna parte.** `depositMovementProblem()` distingue dos cosas
       * distintas —falta el importe, o el importe supera lo que queda de
       * fianza— y el servicio las lanza como clave i18n; aquí se tiraban las dos
       * y se ponía «No se pudo procesar la fianza», que no dice qué corregir.
       *
       * Mismo criterio que el alta de reserva: una clave conocida se enseña tal
       * cual, y lo demás —un fallo de red— sigue con el mensaje genérico.
       */
      const motivo: string = (error as Error)?.message || '';
      const esClave = /^(payments|reservations|workflow)\./.test(motivo);
      this.notifications.error(esClave ? motivo : 'reservations.errors.processDeposit');
    } finally {
      this.savingDeposit = false;
    }
  }

  resetPaymentForm(): void {
    this.newPayment = {
      type: this.firstPendingPaymentType(),
      method: 'cash',
      amount: 0,
      paidAmount: 0,
      concept: ''
    };
    // Rellena el importe del tipo elegido. Ya funcionaba al cambiar el
    // desplegable a mano; lo que faltaba era abrir en el tipo correcto.
    this.onPaymentTypeChange();
  }

  /**
   * El primer concepto que queda por cobrar, en el orden del alquiler.
   *
   * El formulario abría siempre en «Señal» y a 0 €, aun con la señal cobrada:
   * el operador tenía que elegir el tipo a mano cada vez, y ese es el botón que
   * más se toca al día. Con todo cobrado se queda en el resto, que es lo último
   * que se suele ampliar.
   */
  private firstPendingPaymentType(): PaymentType {
    const pendiente = (type: PaymentType) =>
      this.payments.some(
        (p) => p.type === type && p.status !== 'paid' && p.status !== 'cancelled'
      );

    if (pendiente('initial_payment')) return 'initial_payment';
    if (pendiente('remaining_payment')) return 'remaining_payment';
    if (pendiente('deposit')) return 'deposit';
    return 'remaining_payment';
  }

  /**
   * Prefill the amounts with what is still owed for the selected concept.
   * The screen already knows the figure, and with the settle-the-pending-row
   * model an empty form would otherwise settle a row with 0 €.
   */
  onPaymentTypeChange(): void {
    const outstanding = this.outstandingFor(this.newPayment.type);
    this.newPayment.amount = outstanding;
    this.newPayment.paidAmount = outstanding;
  }

  private outstandingFor(type: PaymentType): number {
    if (!this.reservation) return 0;
    const owed = (required: number, paid: number) =>
      Math.round(Math.max(0, required - paid) * 100) / 100;

    switch (type) {
      case 'initial_payment':
        return owed(this.initialPayment.required, this.initialPayment.paid);
      case 'remaining_payment':
        return owed(this.remainingPayment.required, this.remainingPayment.paid);
      case 'deposit':
        return owed(this.deposit.required, this.deposit.paid);
      case 'rental_payment':
        return owed(
          this.reservation.pricingSnapshot?.finalPrice || 0,
          this.initialPayment.paid + this.remainingPayment.paid
        );
      default:
        return 0;
    }
  }

  togglePaymentForm(): void {
    this.showPaymentForm = !this.showPaymentForm;
    this.showDepositForm = false;
    if (this.showPaymentForm) this.resetPaymentForm();
  }

  /**
   * Lo que queda de fianza por mover.
   *
   * ⚠️ **Se deriva de `payments`, no del resumen guardado en la reserva.** Esa
   * copia se queda vieja y responde `0` cuando está desfasada — aquí eso
   * bloquearía una devolución perfectamente legítima.
   */
  depositAvailableAmount(): number {
    return depositAvailable(collectedTotalsOf(this.payments));
  }

  toggleDepositForm(type: 'refund' | 'retain'): void {
    if (this.showDepositForm && this.depositForm.type === type) {
      this.showDepositForm = false;
    } else {
      this.showDepositForm = true;
      this.showPaymentForm = false;
      /**
       * ⚠️ **Solo se propone importe al DEVOLVER, nunca al retener.**
       *
       * Aquí se proponía lo que quedara de fianza para los dos botones, y el
       * comentario que lo explicaba decía «es el caso normal —devolver la fianza
       * entera—»: estaba escrito pensando en uno solo. Devolver el resto es el
       * caso normal y ahorra teclear; **retener el resto no lo es**, porque lo
       * que se retiene es lo que han costado los daños, y esa cifra no la sabe
       * la aplicación.
       *
       * No se notaba porque `depositAvailable()` contestaba **0 siempre** —el
       * fallo que se arregló el 24 de septiembre de 2026—, así que el campo
       * salía vacío en los dos casos. Al arreglarlo, «Retener» pasó a abrirse
       * con los 150 € del cliente dentro y a un clic de quedárselos enteros.
       * Es la cara b de aquel arreglo, y la lección es que **destapar un valor
       * que llevaba tiempo en cero puede activar código que nadie había visto
       * funcionar**.
       */
      this.depositForm = {
        type,
        amount: type === 'refund' ? this.depositAvailableAmount() : 0,
        method: 'cash'
      };
    }
  }

  viewPayment(paymentId: string | undefined): void {
    if (paymentId) {
      this.router.navigate(['/payments', paymentId]);
    }
  }

  /**
   * Cobra con tarjeta una fila **ya sembrada** (señal, resto o fianza).
   *
   * No crea un pago nuevo: `createRedsysPaymentLink` recibe el id del que ya
   * existe, le adjunta el pedido de Redsys y lo deja en `pending`. Quien lo da
   * por bueno es el webhook, no esta pantalla — por eso aquí no se toca el
   * estado. Si el operador cierra la pasarela sin pagar, la fila se queda
   * pendiente, que es lo correcto.
   *
   * `stopPropagation` porque la fila entera navega al detalle del pago.
   */
  // El evento es opcional porque el reintento del aviso no viene de un clic
  // en la fila: solo hay que parar la propagación cuando la hay.
  async chargeWithCard(payment: Payment, event?: Event): Promise<void> {
    event?.stopPropagation();
    if (!payment.id || this.chargingPaymentId()) return;

    this.chargingPaymentId.set(payment.id);
    try {
      const link = await this.redsysService.createRedsysPaymentLink(payment.id);
      this.redsysService.openGateway(link);
    } catch (err: any) {
      /**
       * El detalle de la pasarela se conserva: «Redsys no está configurado» dice
       * mucho más que un error genérico.
       *
       * ⚠️ **Y se TRADUCE antes de pegarlo.** Lo que lanza el servicio es una
       * clave i18n —el mensaje llegaba en español duro y lo leía igual un
       * operador rumano—, así que pegarlo tal cual sacaría el identificador en
       * crudo al lado del aviso. `translate()` devuelve la propia clave si no la
       * encuentra, que es lo que hace seguro pasarle también un error de red.
       */
      const detalle = err?.message ? this.translateService.translate(err.message) : '';
      this.notifications.error('payments.actions.chargeCardError', {
        params: { detail: detalle ? `: ${detalle}` : '' },
        retry: () => void this.chargeWithCard(payment)
      });
    } finally {
      this.chargingPaymentId.set(null);
    }
  }

  // === Computed for summary ===

  get initialPayment(): { required: number; paid: number } {
    if (!this.reservation) return { required: 0, paid: 0 };
    return {
      required: this.reservation.initialPayment?.requiredAmount || 0,
      paid: this.reservation.initialPayment?.paidAmount || 0
    };
  }

  get remainingPayment(): { required: number; paid: number } {
    if (!this.reservation) return { required: 0, paid: 0 };
    return {
      required: this.reservation.remainingPayment?.requiredAmount || 0,
      paid: this.reservation.remainingPayment?.paidAmount || 0
    };
  }

  get deposit(): { required: number; paid: number; returned: number; retained: number } {
    if (!this.reservation) return { required: 0, paid: 0, returned: 0, retained: 0 };
    return {
      required: this.reservation.deposit?.requiredAmount || 0,
      paid: this.reservation.deposit?.paidAmount || 0,
      returned: this.reservation.deposit?.returnedAmount || 0,
      retained: this.reservation.deposit?.retainedAmount || 0
    };
  }

  /**
   * What the customer has actually paid US: rental plus extra charges.
   *
   * It used to add up every `paidAmount` on the reservation, which folded the
   * deposit, the part retained out of it and the part handed back into one
   * figure — 693 € on a 350 € rental, with a refund counted as income. The
   * split lives in `payment-summary.util.ts` and is covered by tests.
   */
  get totalPaid(): number {
    return collectedTotalsOf(this.payments).income;
  }

  /**
   * Cargos extra devengados y lo que falta por cobrar de ellos.
   *
   * ⚠️ **Se derivan de `payments`, no del `paymentSummary` guardado.** Ese
   * resumen es una copia desnormalizada que se escribe en ciertos momentos, y
   * una copia se queda vieja: al añadir estos dos campos, la reserva que ya
   * existía siguió enseñando «0,00 €» con 145 € pendientes, porque su copia se
   * había escrito antes de que los campos existieran.
   *
   * `payments` es la fuente de verdad declarada del dinero, y
   * `calculateReservationPaymentSummary` es la misma autoridad que produce la
   * copia. Derivando aquí, la pantalla no puede contradecir a los pagos por
   * mucho que la copia vaya con retraso.
   */
  private get liveSummary(): ReservationPaymentSummary | null {
    if (!this.reservation) return null;
    return calculateReservationPaymentSummary(this.payments, this.reservation);
  }

  /**
   * Lo que falta por cobrar de esos cargos. Cero solo si no se debe nada.
   *
   * ⚠️ **Lo usa el aviso previo al cierre**, no la pantalla: los cargos ya se
   * ven en su bloque de la tarjeta del dinero, derivados de las mismas filas.
   */
  get extraChargesPending(): number {
    return this.liveSummary?.extrasPending || 0;
  }

  // -------------------------------------------------------------------------
  // El dinero, en una sola tarjeta
  // -------------------------------------------------------------------------

  /**
   * Las filas de cobro repartidas en bloques: alquiler, servicios, cargos,
   * fianza y otros.
   *
   * ⚠️ **La cabecera se suma de aquí, y ese es todo el cambio.** La ficha tenía
   * **tres** tarjetas de dinero —«Pendiente», «Precio total» y «Resumen»— que
   * contaban lo mismo de tres formas distintas y desde tres fuentes distintas:
   * la primera leía la copia desnormalizada de la reserva, la segunda el
   * `pricingSnapshot` y la tercera solo derivaba los cargos extra. Ninguna
   * contestaba la pregunta del mostrador —cuánto tiene que darme el cliente— y
   * las tres podían discrepar sin que nada fallara. Ahora hay una, y **cada
   * cifra de arriba es la suma de unas filas que están a la vista debajo**: si
   * no cuadra, se ve dónde.
   */
  get paymentGroups(): PaymentGroup[] {
    return groupPaymentsForReservation(this.payments);
  }

  /** Lo que el cliente tiene que entregar en total, fianza incluida. */
  get moneyRequired(): number {
    return roundMoney(this.paymentGroups.reduce((t, g) => t + g.required, 0));
  }

  /** Lo que ya ha entregado. */
  get moneyCollected(): number {
    return roundMoney(this.paymentGroups.reduce((t, g) => t + g.paid, 0));
  }

  /**
   * Lo que falta. Es la cifra grande de la tarjeta y la pregunta del mostrador.
   *
   * ⚠️ **Sale de las filas, no de `reservation.paymentSummary`.** Esa copia se
   * queda vieja y **responde `0` en vez de fallar**, así que una reserva con
   * cargos sin cobrar decía «0,00 €» tres líneas encima de los 145 € que se
   * debían.
   */
  get moneyPending(): number {
    return roundMoney(this.paymentGroups.reduce((t, g) => t + g.pending, 0));
  }

  /**
   * El estado que enseña la chapa de la cabecera de ESTA tarjeta.
   *
   * ⚠️ **No es `reservation.paymentStatus`, y mezclarlos se contradecía a la
   * vista.** Aquel deja la fianza fuera a propósito —es custodia, no precio, y
   * como estado de la **reserva** está bien—, pero aquí queda tres líneas
   * encima de un «Pendiente de cobro» que sí la cuenta: una reserva con el
   * alquiler cobrado y la fianza sin depositar salía con la chapa **PAGADO** y
   * el titular diciendo **150,00 €** por cobrar. Justo el tipo de contradicción
   * que esta tarjeta vino a quitar.
   *
   * Se deriva de las mismas dos cifras que pinta la cabecera, así que no puede
   * discrepar de ellas. La lista de reservas sigue con `paymentStatus`, que
   * allí significa «el alquiler está cobrado» y no tiene ninguna cifra al lado
   * que lo desmienta.
   */
  get moneyStatus(): 'pending' | 'partial' | 'paid' | 'none' {
    /**
     * ⚠️ **Sin dinero de por medio no hay estado que chapar.** Una reserva
     * cancelada sin haber cobrado nada deja todas sus filas en `cancelled`, así
     * que los dos importes valen 0 — y `calculatePaymentStatus(0, 0)` contesta
     * `pending` por su primera línea (`if (paidAmount <= 0)`), que para una
     * **fila** de cobro es correcto y aquí no: la cabecera acababa pintando la
     * chapa ámbar PENDIENTE justo encima de «Pendiente de cobro 0,00 €».
     *
     * Es la misma contradicción que esta tarjeta vino a quitar, con los papeles
     * cambiados: antes afirmaba un cobro que faltaba, y ahora una deuda que no
     * existe. La salida no es inventarle un estado —«Pagado» sobre ceros suena a
     * que entró dinero— sino no enseñar la chapa.
     */
    if (this.moneyRequired <= 0 && this.moneyCollected <= 0) return 'none';

    // `calculatePaymentStatus` declara también `failed`, que aquí no se puede
    // dar: solo compara dos importes. Se estrecha para que la chapa no reciba
    // un estado que no sabe pintar.
    const estado = calculatePaymentStatus(this.moneyRequired, this.moneyCollected);
    return estado === 'paid' ? 'paid' : estado === 'partial' ? 'partial' : 'pending';
  }

  /** El bloque de la fianza, que es el único que se explica aparte. */
  get depositGroup(): PaymentGroup | undefined {
    return this.paymentGroups.find((g) => g.key === 'deposit');
  }

  /**
   * La fianza que todavía está en depósito.
   *
   * ⚠️ **Se deriva de `payments` con `collectedTotalsOf()`**, que es la misma
   * cuenta que topa la devolución en el servicio. Enseñar aquí una cifra y
   * toparlo allí con otra es cómo se acaba ofreciendo devolver un dinero que no
   * se puede devolver.
   */
  get depositHeld(): number {
    return collectedTotalsOf(this.payments).depositHeld;
  }

  /** Cuánto de lo pendiente es fianza: dinero que el cliente recupera. */
  get pendingIsDeposit(): number {
    return this.depositGroup?.pending || 0;
  }

  /** El rótulo i18n de cada bloque. */
  groupLabel(key: PaymentGroupKey): string {
    return `reservations.money.groups.${key}`;
  }

  /**
   * El tipo de cobro, **solo si añade algo** al concepto que ya se lee encima.
   *
   * ⚠️ **Salía repetido en casi todas las filas**: «Entrega a domicilio /
   * Entrega a domicilio», «Fianza / Fianza», «Resto alquiler / Resto alquiler».
   * La aplicación siembra el concepto con el mismo texto que el rótulo del tipo,
   * así que la segunda línea no decía nada y alargaba la tarjeta por seis. Es
   * exactamente lo que ya pasó en el recibo en PDF, y se arregló igual:
   * comparando el texto ya traducido, no el campo.
   *
   * Ahora además el bloque de arriba dice la categoría, así que la línea solo
   * aporta cuando el operador escribió un concepto propio («Rueda pinchada»
   * dentro de CARGOS EXTRA).
   */
  paymentTypeIfUseful(payment: Payment): string {
    const tipo = this.t(PAYMENT_TYPE_LABELS[payment.type], payment.type);
    // ⚠️ **La misma autoridad que el pipe que pinta la línea de encima.**
    // Resolviendo aquí el concepto por su cuenta, una fila con el enumerado
    // dentro calculaba «rental_payment» ≠ «Señal» y pintaba «Señal» debajo de
    // «Señal»: justo la duplicación que este método existe para evitar.
    const concepto = this.translateService.translate(paymentConceptKey(payment));
    return concepto.trim().toLowerCase() === tipo.trim().toLowerCase() ? '' : tipo;
  }

  /** El detalle del precio del alquiler: plegado, porque no se mira a diario. */
  showPriceDetail = false;

  /**
   * Lo que falta por cobrar de una fila.
   *
   * ⚠️ **Se calcula, no se lee de `payment.pendingAmount`.** El subtotal del
   * bloque lo deriva con `calculatePendingAmount()`, así que leer aquí un campo
   * guardado es abrir la puerta a que la fila diga «faltan 30 €» y su bloque
   * sume 10: justo la contradicción entre cifras que esta tarjeta viene a
   * quitar.
   */
  pendingOf(payment: Payment): number {
    return calculatePendingAmount(payment.amount || 0, payment.paidAmount || 0);
  }

  getDueDate(payment: Payment): Date | null {
    return payment.dueDate ? toDate(payment.dueDate) : null;
  }

  // === Inspection helpers ===
  // These wrappers delegate to the central reservation-workflow util so
  // the UI and the service agree on what is allowed at every step. The
  // returned `WorkflowDecision` exposes the reason key for tooltips.

  private get workflowCtx(): WorkflowContext | null {
    if (!this.reservation) return null;
    return {
      reservation: this.reservation,
      pickupInspection: this.pickupInspection,
      returnInspection: this.returnInspection,
      contract: this.contract,
      /**
       * ⚠️ **La ficha viva, para que `canGenerateContract()` mire el DNI de
       * hoy.** El `clientSnapshot` de la reserva se congeló al crearla; sin
       * esto, completar el documento en la ficha del cliente no desbloquearía
       * el contrato nunca. Ver `loadClient()`.
       */
      client: this.client
    } as WorkflowContext;
  }

  /**
   * Public counterpart of `workflowCtx` for the <app-reservation-timeline>
   * component.  Returns null until the reservation doc is loaded.
   */
  get timelineContext(): WorkflowContext | null {
    return this.workflowCtx;
  }

  /**
   * Resuelve un guard **honrando las excepciones documentadas**.
   *
   * `canWithException` existía desde el principio y no la llamaba nadie: las
   * excepciones se podían escribir en el modelo y el workflow las respetaba en
   * teoría, pero ninguna pantalla las consultaba. Pasar por aquí es lo que hace
   * que registrar una excepción sirva de algo.
   */
  private decide(action: ExceptionableAction, guard: (ctx: WorkflowContext) => WorkflowDecision): WorkflowDecision {
    const ctx = this.workflowCtx;
    if (!ctx) return { ok: false, reason: 'workflow.missingReservation' };
    return Workflow.canWithException(guard(ctx), ctx, action);
  }

  /**
   * Abre el diálogo para saltarse un paso.
   *
   * Se ofrece **solo cuando el paso está bloqueado**: si el workflow permite
   * seguir, no hay nada que saltar y el botón normal hace el trabajo.
   */
  openSkipDialog(action: ExceptionableAction): void {
    this.skipReason = '';
    this.skipError = '';
    this.skippingAction.set(action);
  }

  closeSkipDialog(): void {
    this.skippingAction.set(null);
    this.skipReason = '';
    this.skipError = '';
  }

  /**
   * Los motivos habituales que se le ofrecen para ESTE bloqueo.
   *
   * ⚠️ **La lista sale del util y no de la plantilla**, por lo mismo que los
   * rótulos de la deuda del panel: escrita en `@if` del HTML, añadir un caso
   * obliga a acordarse de dos sitios — y es así como un rótulo se queda atrás
   * cuando la regla cambia. Aquí la autoridad es `skipReasonSuggestions()`,
   * que además tiene tests.
   */
  skipSuggestions(): readonly string[] {
    const action = this.skippingAction();
    if (!action) return [];
    return skipReasonSuggestions(action, this.blockReasonOf(action));
  }

  /** El motivo que la pantalla está enseñando para ese paso. */
  private blockReasonOf(action: ExceptionableAction): string {
    switch (action) {
      case 'startPickup':
        return this.startPickupBlockReason();
      case 'startReturn':
        return this.startReturnBlockReason();
      case 'closeReservation':
        return this.closeReservationBlockReason();
      case 'generateContract':
        return this.generateContractBlockReason();
      case 'generateSigningLink':
        return this.createSigningLinkBlockReason();
    }
  }

  /**
   * Pone el motivo sugerido en el campo, **sin guardar nada**.
   *
   * ⚠️ **Queda editable y hay que confirmar igual.** Un motivo que la aplicación
   * diera por bueno sola firmaría la decisión de entregar un coche sin cobrar en
   * nombre de alguien que no la tomó, que es el fallo que `suggestExtraKmCharge()`
   * ya documenta con las palabras de Dorel: *«si se me olvida lo guardo sin
   * querer»*.
   */
  useSkipSuggestion(key: string): void {
    this.skipReason = this.t(key, '');
    this.skipError = '';
  }

  /**
   * Registra la excepción. A partir de aquí el guard deja pasar ese paso.
   *
   * El motivo no se valida aquí: lo hace `buildWorkflowException()`, que lanza
   * si no llega a tres caracteres. Tener la regla en dos sitios es como
   * empezaron los líos de la cancelación.
   */
  async confirmSkip(): Promise<void> {
    const action = this.skippingAction();
    if (!action || !this.reservation?.id || this.savingSkip) return;

    this.savingSkip = true;
    this.skipError = '';
    try {
      await this.reservationService.addWorkflowException(this.reservation.id, action, this.skipReason);
      this.closeSkipDialog();
    } catch (error: any) {
      this.skipError = error?.message || this.t('workflow.exceptionReasonRequired', '');
    } finally {
      this.savingSkip = false;
    }
  }

  /**
   * Copia el enlace de pago de una fila pendiente, listo para WhatsApp.
   *
   * El cliente lo abre en su móvil y paga sin que tú estés delante, que era el
   * hueco: hasta ahora solo se podía cobrar con tarjeta desde aquí, con el
   * cliente al lado.
   *
   * Se construye con el **origen actual**, no con una constante: en local
   * apunta a localhost y en producción al dominio propio, sin configurar nada.
   */
  async copyPaymentLink(payment: Payment, event: Event): Promise<void> {
    event.stopPropagation();
    if (!payment.id) return;

    const link = paymentLink(payment.id);
    const copied = await this.documentService.copyToClipboard(link);
    if (copied) this.showCopyToast();
  }

  // === Parte de entrega y de devolución ===

  /** Id de la inspección cuyo parte se está generando, para no permitir dos clics. */
  readonly generatingReport = signal<string | null>(null);

  /**
   * Genera el parte y **copia su enlace**, listo para pegar en WhatsApp.
   *
   * ⚠️ No se manda solo, y es decisión de Dorel: el cliente lo recibe cuando lo
   * pide. Lo que el contrato promete es que el parte se conserva y se pone a su
   * disposición, no que llegue sin pedirlo.
   */
  /**
   * Abre el parte.
   *
   * ⚠️ **La pestaña se abre AHORA, en el mismo clic, y no después del
   * `await`.** Generar el parte tarda varios segundos, y para cuando vuelve la
   * promesa el navegador ya ha dado por caducado el gesto del usuario: un
   * `window.open()` ahí lo come el bloqueador de emergentes **sin decir nada**.
   * Por eso se abre una pestaña en blanco con el clic todavía vivo y se le pone
   * la dirección cuando llega.
   *
   * ⚠️ **Y sin `noopener` en esa primera llamada**, que es lo que parece de
   * cajón y rompe el arreglo: con `noopener` el navegador corta la referencia y
   * `window.open()` devuelve **null**, así que no habría pestaña a la que
   * ponerle la dirección. Se consigue lo mismo anulando `opener` después.
   *
   * ⚠️ **Antes esto no abría nada: copiaba un enlace.** El botón se llama
   * «Parte PDF» y lo que hacía era meter la URL en el portapapeles, y solo
   * abría el PDF *si la copia fallaba*. Las dos vías dependen del mismo gesto
   * caducado, así que en un móvil podían fallar las dos a la vez y la pantalla
   * se quedaba muda — que es lo que vio Dorel en producción el 5 de octubre de
   * 2026: «al pulsar el botón no hace nada». Medido en desarrollo:
   * `clipboard → NotAllowedError` y `window.open` ni se llegaba a llamar.
   *
   * Copiar el enlace sigue estando, en su propio botón, como ya hacen los
   * cobros de esta misma pantalla —«Cobrar con tarjeta» y «Copiar enlace de
   * pago» son dos—: son dos intenciones distintas y una no puede ser el
   * respaldo silencioso de la otra.
   */
  async openInspectionReport(inspection: Inspection): Promise<void> {
    if (!inspection?.id || this.generatingReport()) return;

    const pestana = openDeferredTab(this.textosDeEspera());

    this.generatingReport.set(inspection.id);
    try {
      const res = await this.inspectionService.generateReport(inspection.id);
      sendDeferredTab(pestana, res.shortUrl);
    } catch (err: any) {
      // La pestaña en blanco no se deja abierta: diría que algo se está
      // cargando cuando lo que ha pasado es que ha fallado.
      pestana?.close();
      this.notifications.error(this.reportErrorKeyOf(err), {
        retry: () => void this.openInspectionReport(inspection)
      });
    } finally {
      this.generatingReport.set(null);
    }
  }

  /**
   * Los textos del cartel de espera, resueltos en el idioma de la plataforma.
   *
   * ⚠️ **Es la única pantalla que el operador ve durante esos segundos**, así
   * que pasa por el traductor como todo lo visible. Y la clave tiene que
   * existir en los tres idiomas: `translate()` devuelve la clave en crudo
   * cuando no la encuentra, y un operador rumano se quedaría nueve segundos
   * mirando `inspections.report.generating`.
   */
  private textosDeEspera(): TextosDeEspera {
    // ⚠️ **Las claves van LITERALES, no compuestas de un prefijo.** Montada al
    // vuelo, la clave deja de poderse encontrar buscando el literal y
    // `i18n:audit` la da por huérfana en los tres idiomas — que es exactamente
    // lo que pasó al escribir esto.
    return {
      titulo: this.translateService.translate('inspections.report.generating'),
      pista: this.translateService.translate('inspections.report.generatingHint'),
      idioma: this.translateService.language()
    };
  }

  /**
   * Genera el parte y copia su enlace, listo para pegar en WhatsApp.
   *
   * ⚠️ No se manda solo, y es decisión de Dorel: el cliente lo recibe cuando lo
   * pide. Lo que el contrato promete es que el parte se conserva y se pone a su
   * disposición, no que llegue sin pedirlo.
   *
   * ⚠️ **Si la copia falla, se DICE.** Es el mismo gesto caducado de arriba, y
   * aquí no hay nada que abrir como respaldo: un botón de copiar que no copia y
   * no avisa deja al operador pegando un enlace viejo en el chat del cliente.
   */
  async copyInspectionReportLink(inspection: Inspection): Promise<void> {
    if (!inspection?.id || this.generatingReport()) return;

    this.generatingReport.set(inspection.id);
    try {
      const res = await this.inspectionService.generateReport(inspection.id);
      const copiado = await this.documentService.copyToClipboard(res.shortUrl);
      if (copiado) this.showCopyToast();
      else this.notifications.error('inspections.report.copyFailed');
    } catch (err: any) {
      this.notifications.error(this.reportErrorKeyOf(err), {
        retry: () => void this.copyInspectionReportLink(inspection)
      });
    } finally {
      this.generatingReport.set(null);
    }
  }

  /**
   * Lo que rechaza la function viaja como clave i18n, y la lista es explícita.
   *
   * Igual que en la factura y en el recibo: si el backend devolviera una clave
   * sin traducir, el operador vería el identificador en crudo —
   * `TranslateService` devuelve la propia clave cuando no la encuentra—.
   */
  private reportErrorKeyOf(err: any): string {
    const conocidas = [
      'inspections.report.problems.inspectionRequired',
      'inspections.report.problems.notFound',
      'invoices.errors.unauthenticated'
    ];
    const msg = typeof err?.message === 'string' ? err.message : '';
    return conocidas.includes(msg) ? msg : 'inspections.report.error';
  }

  // === Recibo de cobro ===

  /**
   * El justificante de un cobro: lo que Dorel hacía a mano en Word cuando
   * alguien le daba la señal.
   *
   * ⚠️ **No es una factura, y el documento lo lleva impreso.** Aquí solo se
   * decide una cosa que la aplicación no puede saber: si va a haber factura.
   * Se factura **a petición**, así que prometerla en todo recibo sería
   * imprimir algo que muchas veces es falso.
   */
  receiptPayment = signal<Payment | null>(null);

  /** ¿Este cobro admite recibo? La regla vive en el util, no aquí. */
  canIssueReceipt(payment: Payment): boolean {
    return canIssueReceipt(payment);
  }

  openReceiptDialog(payment: Payment, event?: Event): void {
    event?.stopPropagation();
    this.receiptPayment.set(payment);
  }

  closeReceiptDialog(): void {
    this.receiptPayment.set(null);
  }

  /** Excepciones ya registradas, para poder mostrarlas en la ficha. */
  get workflowExceptions(): Array<{ action: string; reason: string; createdBy?: string; createdAt?: any }> {
    return this.reservation?.workflowExceptions ?? [];
  }

  /** Etiqueta traducible del paso saltado. */
  exceptionActionLabel(action: string): string {
    return this.t('workflow.' + action, action);
  }

  /** Los timestamps de Firestore no los entiende el pipe `date` a secas. */
  toDateValue(value: any): Date | null {
    return value ? toDate(value) : null;
  }

  /**
   * Returns the workflow decision for "start pickup inspection".
   *
   * ⚠️ **La ITV y el seguro ya NO se miran aquí**, desde el 1 de diciembre de
   * 2026. Hasta ese día un papel caducado cortocircuitaba la decisión antes de
   * `decide()` y además escondía «Saltar este paso», porque el servicio se
   * negaba igual y un botón que no hace nada es un fallo. Dorel lo revocó: el
   * papel caducado **avisa en rojo** (`vehicleBlock`, que sigue cargándose para
   * eso) y no impide entregar.
   */
  startPickupDecision(): WorkflowDecision {
    return this.decide('startPickup', Workflow.canStartPickup);
  }

  /** Boolean shorthand used by the template @if/@else blocks. */
  canStartPickup(): boolean {
    return this.startPickupDecision().ok;
  }

  /** Tooltip key when canStartPickup() is false. */
  startPickupBlockReason(): string {
    return reasonOf(this.startPickupDecision());
  }

  startReturnDecision(): WorkflowDecision {
    return this.decide('startReturn', Workflow.canStartReturn);
  }

  canStartReturn(): boolean {
    return this.startReturnDecision().ok;
  }

  startReturnBlockReason(): string {
    return reasonOf(this.startReturnDecision());
  }

  closeReservationDecision(): WorkflowDecision {
    return this.decide('closeReservation', Workflow.canCloseReservation);
  }

  canCloseReservation(): boolean {
    return this.closeReservationDecision().ok;
  }

  /**
   * Deposit actions. These two buttons had no guard at all: "Devolver total"
   * and "Retener" were clickable with the deposit uncollected (0 € of 150 €),
   * which lets an operator refund money that was never taken. The workflow util
   * is the single authority, so the UI must ask it like every other action.
   */
  private depositDecision(kind: 'refund' | 'retain'): WorkflowDecision {
    const ctx = this.workflowCtx;
    if (!ctx) return { ok: false, reason: 'workflow.missingReservation' };
    return kind === 'refund' ? Workflow.canRefundDeposit(ctx) : Workflow.canRetainDeposit(ctx);
  }

  canRefundDeposit(): boolean {
    return this.depositDecision('refund').ok;
  }

  canRetainDeposit(): boolean {
    return this.depositDecision('retain').ok;
  }

  depositBlockReason(kind: 'refund' | 'retain'): string {
    return reasonOf(this.depositDecision(kind));
  }

  closeReservationBlockReason(): string {
    return reasonOf(this.closeReservationDecision());
  }

  cancelReservationDecision(): WorkflowDecision {
    const ctx = this.workflowCtx;
    if (!ctx) return { ok: false, reason: 'workflow.missingReservation' };
    return canCancelReservation(ctx);
  }

  canCancelReservation(): boolean {
    return this.cancelReservationDecision().ok;
  }

  cancelReservationBlockReason(): string {
    return reasonOf(this.cancelReservationDecision());
  }

  /** One-line next required action for the dashboard / header chip. */
  nextRequiredAction(): string {
    const ctx = this.workflowCtx;
    if (!ctx) return 'workflow.missingReservation';
    return Workflow.getReservationNextRequiredAction(ctx);
  }

  startPickup(): void {
    if (!this.reservation?.id) return;
    this.router.navigate(['/inspections/pickup', this.reservation.id]);
  }

  startReturn(): void {
    if (!this.reservation?.id) return;
    this.router.navigate(['/inspections/return', this.reservation.id]);
  }

  viewPickup(): void {
    if (this.pickupInspection?.id) {
      this.router.navigate(['/inspections', this.pickupInspection.id]);
    }
  }

  viewReturn(): void {
    if (this.returnInspection?.id) {
      this.router.navigate(['/inspections', this.returnInspection.id]);
    }
  }

  getInspectionStatusLabel(status: string): string {
    return this.t(INSPECTION_STATUS_LABELS[status as keyof typeof INSPECTION_STATUS_LABELS], status);
  }

  // === Contract ===

  generateContractDecision(): WorkflowDecision {
    return this.decide('generateContract', Workflow.canGenerateContract);
  }

  canGenerateContract(): boolean {
    return this.generateContractDecision().ok;
  }

  generateContractBlockReason(): string {
    return reasonOf(this.generateContractDecision());
  }

  createSigningLinkDecision(): WorkflowDecision {
    return this.decide('generateSigningLink', Workflow.canGenerateSigningLink);
  }

  canCreateContractSigningLink(): boolean {
    return this.createSigningLinkDecision().ok;
  }

  createSigningLinkBlockReason(): string {
    return reasonOf(this.createSigningLinkDecision());
  }

  hasActiveSigningLink(): boolean {
    return this.contract?.status === 'pending_signature';
  }

  canDownloadContractOriginal(): boolean {
    return !!this.contract?.pdfPath;
  }

  canDownloadContractSigned(): boolean {
    return !!this.contract?.signedPdfPath;
  }

  canSendContractEmail(): boolean {
    return this.contract?.status === 'signed';
  }

  async generateContract(): Promise<void> {
    if (!this.reservation?.id) return;
    this.generatingContract = true;
    try {
      // El contrato lo crea una Cloud Function; el stream vivo lo trae solo.
      await this.contractService.generateContractFromReservation(this.reservation.id);
    } catch (err: unknown) {
      console.error('Error generating contract:', err);
      /**
       * ⚠️ **Lo que rechaza la function se enseña tal cual si es una clave.**
       * El caso concreto es `contracts.errors.alreadySigned`: desde que el
       * backend se niega a pisar un contrato firmado, ese rechazo tiene una
       * explicación buena —«para cambiarlo hay que rehacerlo»— y taparla con un
       * «no se pudo generar el contrato» genérico dejaría al operador
       * reintentando algo que no va a funcionar nunca.
       *
       * Y por eso `retry` solo se ofrece en el caso genérico: reintentar un
       * rechazo permanente es pulsar un botón que ya sabemos que falla.
       */
      const clave = String((err as Error)?.message || '');
      if (clave.startsWith('contracts.')) {
        this.notifications.error(clave);
      } else {
        this.notifications.error('reservations.errors.generateContract', {
          retry: () => void this.generateContract()
        });
      }
    } finally {
      this.generatingContract = false;
    }
  }

  async createContractSigningLink(): Promise<void> {
    if (!this.contract?.id) return;
    this.creatingSigningLink = true;
    try {
      await this.contractService.generateSigningLink(this.contract.id);
    } catch (err) {
      console.error('Error creating signing link:', err);
      this.notifications.error('reservations.errors.createSigningLink', { retry: () => void this.createContractSigningLink() });
    } finally {
      this.creatingSigningLink = false;
    }
  }

  async copyContractSigningLink(): Promise<void> {
    if (!this.contract?.signingLinkPath) return;
    const abs = this.contractService.buildAbsoluteSigningUrl(this.contract.signingLinkPath);
    try {
      await navigator.clipboard.writeText(abs);
      this.showCopyToast();
    } catch {
      const ta = document.createElement('textarea');
      ta.value = abs;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); this.showCopyToast(); } catch { /* noop */ }
      document.body.removeChild(ta);
    }
  }

  getContractSigningUrl(): string {
    if (!this.contract?.signingLinkPath) return '';
    return this.contractService.buildAbsoluteSigningUrl(this.contract.signingLinkPath);
  }

  private showCopyToast(): void {
    this.copyToast = true;
    if (this.copyToastTimer) clearTimeout(this.copyToastTimer);
    this.copyToastTimer = setTimeout(() => (this.copyToast = false), 2200);
  }

  async downloadContractOriginal(): Promise<void> {
    if (!this.contract || !this.reservation) return;
    const url = await this.contractService.getOriginalPdfUrl(this.contract);
    if (!url) {
      this.notifications.error('reservations.errors.pdfNotReady');
      return;
    }
    try {
      await this.contractService.triggerDownload(
        url,
        this.contractService.fileNameFor(this.contract, false)
      );
    } catch {
      // El PDF ya se ha abierto en otra pestaña, pero eso baja la ruta entera
      // de Storage —una carpeta— así que hay que decirlo en vez de callar.
      this.notifications.error('contracts.errors.downloadFallback');
    }
  }

  async downloadContractSigned(): Promise<void> {
    if (!this.contract) return;
    const url = await this.contractService.getSignedPdfUrl(this.contract);
    if (!url) {
      this.notifications.error('reservations.errors.signedPdfNotReady');
      return;
    }
    try {
      await this.contractService.triggerDownload(
        url,
        this.contractService.fileNameFor(this.contract, true)
      );
    } catch {
      // El PDF ya se ha abierto en otra pestaña, pero eso baja la ruta entera
      // de Storage —una carpeta— así que hay que decirlo en vez de callar.
      this.notifications.error('contracts.errors.downloadFallback');
    }
  }

  openContractEmailForm(): void {
    this.showEmailForm = true;
    this.emailError = '';
    if (!this.emailRecipient && this.contract?.clientSnapshot?.email) {
      this.emailRecipient = this.contract.clientSnapshot.email;
    }
  }

  closeContractEmailForm(): void {
    this.showEmailForm = false;
    this.emailError = '';
  }

  /**
   * Si el contrato firmado ya se le mandó por correo, para el sobre de la
   * cabecera y la línea que hay junto al botón de enviar.
   *
   * ⚠️ **Dos candidatos porque el MISMO envío se escribe en dos sitios y con
   * formas distintas.** `sendSignedContractEmail` pone `emailedAt` en el
   * contrato como `Timestamp` y en la reserva como cadena ISO, en la misma
   * llamada. Aquí manda el contrato cuando está cargado —es el documento que
   * manda sobre su propio estado, igual que con el estado del contrato tres
   * líneas más arriba en la plantilla— y la reserva es el respaldo para las
   * tarjetas que no lo cargan.
   */
  contractEmailSent(): EmailSent {
    return emailSentOf(this.contract?.emailedAt, this.reservation?.contractInfo?.emailedAt);
  }

  /** `emailError` guarda una CLAVE i18n. Ver la nota de `contract-detail`. */
  async sendContractEmail(): Promise<void> {
    if (!this.contract?.id) return;
    const email = (this.emailRecipient || '').trim();
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      this.emailError = 'contracts.errors.invalidEmail';
      return;
    }
    this.sendingEmail = true;
    this.emailError = '';
    try {
      await this.contractService.sendSignedContractByEmail(this.contract.id, email);
      this.showEmailForm = false;
    } catch (err: any) {
      console.error('Error sending email:', err);
      const clave = String(err?.message || '');
      this.emailError = clave.startsWith('contracts.') ? clave : 'contracts.errors.sendFailed';
    } finally {
      this.sendingEmail = false;
    }
  }

  viewContract(): void {
    if (this.contract?.id) {
      this.router.navigate(['/contracts', this.contract.id]);
    }
  }

  getContractStatusLabel(status: string): string {
    return this.t(CONTRACT_DOC_STATUS_LABELS[status as keyof typeof CONTRACT_DOC_STATUS_LABELS], status);
  }

  getContractStatusClass(status: string): string {
    return CONTRACT_DOC_STATUS_COLORS[status as keyof typeof CONTRACT_DOC_STATUS_COLORS] || '';
  }
}