import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { PaymentConceptPipe } from '@shared/pipes/payment-concept.pipe';
import { PaymentService } from '@features/payments/services/payment.service';
import {
  Payment,
  PAYMENT_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  PAYMENT_STATUS_COLORS,
  PAYMENT_METHOD_ICONS
} from '@shared/models/payment.model';
import { toDate } from '@shared/utils/reservation-date.util';
import { PermissionsService } from '@core/auth/permissions.service';
import { canIssueReceipt } from '@shared/utils/receipt.util';
import { ReceiptDialogComponent } from '@shared/components/receipt-dialog/receipt-dialog.component';
import { FormErrorComponent } from '@shared/components/form-error/form-error.component';
import { ConfirmService } from '@core/notifications/confirm.service';
import { NotificationService } from '@core/notifications/notification.service';
import { RedsysPaymentService } from '@features/payments/services/redsys-payment.service';
import {
  amountProblem,
  canEditAmount,
  canUndoCollection,
  undoReasonProblem
} from '@shared/utils/payment-edit.util';
import { isPaymentTypeSentinel } from '@shared/utils/payment-concept.util';
import {
  canRefund,
  refundProblem,
  refundableAmount,
  refundedSoFar
} from '@shared/utils/refund.util';
import { ClearInputDirective } from '@shared/directives/clear-input.directive';
import { firstValueFrom } from 'rxjs';
import { first } from 'rxjs/operators';
import { PaymentType } from '@shared/models/payment.model';
import { Reservation } from '@shared/models/reservation.model';
import { ReservationService } from '@features/reservations/services/reservation.service';
import { PAGINA } from '@shared/utils/pagination.util';
import { reservationLocator } from '@shared/utils/reservation-locator.util';
import { ASSIGNABLE_TYPES, canAssignPayment } from '@shared/utils/payment-assign.util';
import { paymentLink } from '@shared/utils/payment-link.util';
import { copyToClipboard } from '@shared/utils/clipboard.util';
import { TranslateService } from '@core/i18n/translate.service';

@Component({
  selector: 'app-payment-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    PaymentConceptPipe,
    ReceiptDialogComponent,
    FormErrorComponent,
    ClearInputDirective
  ],
  templateUrl: './payment-detail.component.html',
  styleUrl: './payment-detail.component.scss'
})
export class PaymentDetailComponent implements OnInit {
  private confirm = inject(ConfirmService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private paymentService = inject(PaymentService);
  private redsys = inject(RedsysPaymentService);
  private reservationService = inject(ReservationService);
  private translate = inject(TranslateService);
  private notifications = inject(NotificationService);
  private destroyRef = inject(DestroyRef);
  /** Público: las plantillas preguntan qué permite el rol. */
  permissions = inject(PermissionsService);

  payment: Payment | null = null;
  loading = true;
  cancelling = false;
  marking = false;

  // --- Devolver a la tarjeta ------------------------------------------------
  //
  // ⚠️ Es el único sitio de la aplicación por el que sale dinero, así que va con
  // más frenos que nada: permiso propio, importe topado por lo cobrado, y una
  // confirmación en rojo con la cifra delante.

  showRefund = false;
  refundAmount: number | null = null;
  refundReason = '';
  refunding = false;
  refundSubmitted = false;

  /**
   * Una fecha de Firestore como `Date`, para el pipe de la plantilla.
   *
   * ⚠️ **El pipe `date` de Angular NO entiende un `Timestamp` de Firestore**:
   * lanza `InvalidPipeArgument` y **tumba el pintado de todo el bloque**, así
   * que no se pierde la fecha, se pierde la tarjeta entera. Compila, pasa los
   * tests y solo aparece cuando hay un dato real que pintar — por eso el
   * `notifiedAt` de la pasarela llevaba aquí desde siempre sin que se viera:
   * hasta hoy no había en desarrollo ningún cobro con notificación de Redsys.
   */
  asDate(value: unknown): Date | null {
    if (!value) return null;
    if (value instanceof Date) return value;
    const v = value as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof v.toDate === 'function') return v.toDate();
    if (typeof v.seconds === 'number') return new Date(v.seconds * 1000);
    if (typeof v._seconds === 'number') return new Date(v._seconds * 1000);
    return null;
  }

  /** ¿Se le ofrece siquiera el botón? */
  get canRefund(): boolean {
    return this.permissions.can('refundPayments') && canRefund(this.payment);
  }

  /** Lo que queda por devolver de este cobro. */
  get refundable(): number {
    return refundableAmount(this.payment);
  }

  /** Lo ya devuelto, para que la ficha lo diga en vez de esconderlo. */
  get refunded(): number {
    return refundedSoFar(this.payment);
  }

  /**
   * Lo que impide devolver el importe escrito.
   *
   * ⚠️ **Getter y no `computed`**, porque lee `refundAmount`, que es una
   * propiedad de `ngModel`: un `computed` se quedaría con la primera
   * evaluación y el aviso no cambiaría al teclear.
   */
  get refundProblemKey(): string {
    return refundProblem(this.payment, this.refundAmount) || '';
  }

  openRefund(): void {
    // Propone el total pendiente: lo normal es devolverlo entero, y quien
    // devuelve una parte lo teclea a propósito.
    this.refundAmount = this.refundable;
    this.refundReason = '';
    this.refundSubmitted = false;
    this.showRefund = true;
  }

  /**
   * Devolver, con una confirmación que dice el importe **y** que no se deshace.
   *
   * ⚠️ **La confirmación no es burocracia.** Una devolución aceptada por el
   * banco ya ha movido el dinero: recuperarlo es una llamada al comercio, no un
   * botón. Es el único sitio donde la aplicación no puede arreglar su propio
   * error, y por eso pregunta con la cifra delante.
   */
  async doRefund(): Promise<void> {
    this.refundSubmitted = true;
    if (this.refundProblemKey || !this.payment?.id) return;

    const importe = Number(this.refundAmount);
    const ok = await this.confirm.ask({
      title: 'payments.refund.confirmTitle',
      message: 'payments.refund.confirmMessage',
      confirmLabel: 'payments.refund.confirmAction',
      danger: true
    });
    if (!ok) return;

    this.refunding = true;
    try {
      const r = await this.redsys.refundRedsysPayment(
        this.payment.id,
        importe,
        this.refundReason
      );
      this.showRefund = false;
      this.notifications.success('payments.refund.done');
      void r;
    } catch (error: any) {
      /**
       * ⚠️ **No se reintenta, y se dice por qué.** Un fallo después de que el
       * banco haya aceptado es indistinguible de uno anterior, así que ofrecer
       * «reintentar» sería ofrecer devolver dos veces. Lo que toca es mirar el
       * extracto.
       */
      const clave = String(error?.message || '');
      this.notifications.error(
        clave.startsWith('payments.') ? clave : 'payments.refund.errors.failed'
      );
    } finally {
      this.refunding = false;
    }
  }

  // Labels & helpers
  PAYMENT_STATUS_LABELS = PAYMENT_STATUS_LABELS;
  PAYMENT_METHOD_LABELS = PAYMENT_METHOD_LABELS;
  PAYMENT_TYPE_LABELS = PAYMENT_TYPE_LABELS;
  PAYMENT_STATUS_COLORS = PAYMENT_STATUS_COLORS;
  PAYMENT_METHOD_ICONS = PAYMENT_METHOD_ICONS;

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.watchPayment(id);
    } else {
      this.router.navigate(['/payments']);
    }
  }

  /**
   * ⚠️ **Escucha el documento, no lo lee una vez.** Esta es la pantalla desde
   * la que se genera el enlace de Redsys, así que el operador se queda aquí
   * mirando mientras el cliente paga. Quien marca el pago como cobrado es el
   * webhook, minutos después; con una lectura única la ficha seguía diciendo
   * «Pendiente» hasta pulsar F5.
   *
   * ⚠️ **Se llama una sola vez, desde `ngOnInit`.** Antes las mutaciones
   * —cobrar a mano, cancelar, devolver— la volvían a llamar para refrescar;
   * ahora Firestore reemite solo, y repetir la llamada abriría una suscripción
   * nueva por cada acción sin cerrar la anterior.
   */
  private watchPayment(id: string): void {
    this.loading = true;
    this.paymentService
      .watchPaymentById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (payment) => {
          if (!payment) {
            this.router.navigate(['/payments']);
            return;
          }
          this.payment = payment;
          this.loading = false;
        },
        error: () => {
          this.loading = false;
          this.router.navigate(['/payments']);
        }
      });
  }

  goBack(): void {
    this.router.navigate(['/payments']);
  }

  viewReservation(): void {
    if (this.payment?.reservationId) {
      this.router.navigate(['/reservations', this.payment.reservationId]);
    }
  }

  async markAsPaid(): Promise<void> {
    if (!this.payment?.id) return;
    this.marking = true;
    try {
      await this.paymentService.markPaymentAsPaid(this.payment.id, {});
    } catch {
      /**
       * ⚠️ Esto era un `console.error` y nada más: el operador pulsaba «Marcar
       * como cobrado», el pago no se movía y la pantalla no decía nada. Si una
       * acción puede fallar, tiene que contarlo.
       */
      this.notifications.error('payments.errors.markPaidFailed', {
        retry: () => void this.markAsPaid()
      });
    } finally {
      this.marking = false;
    }
  }

  async cancelPayment(): Promise<void> {
    if (!this.payment?.id) return;
    const confirmed = await this.confirm.ask({
      title: 'payments.confirm.cancelTitle',
      message: 'payments.confirm.cancelMessage',
      confirmLabel: 'payments.actions.cancelPayment',
      danger: true
    });
    if (!confirmed) return;

    this.cancelling = true;
    try {
      await this.paymentService.cancelPayment(this.payment.id);
    } catch {
      /** Mismo caso que `markAsPaid`: fallaba en silencio. */
      this.notifications.error('payments.errors.cancelFailed', {
        retry: () => void this.cancelPayment()
      });
    } finally {
      this.cancelling = false;
    }
  }

  canMarkAsPaid(): boolean {
    return this.payment?.status === 'pending' || this.payment?.status === 'partial' || this.payment?.status === 'failed';
  }

  /**
   * ⚠️ **Con algo ya cobrado, NO.** Dejaba cancelar un pago `partial`, y el
   * resumen de la reserva descarta lo cancelado: los 20 € que sí entraron
   * desaparecían de los libros. El servicio ahora lo rechaza, así que dejar el
   * botón encendido sería un botón que no hace nada.
   *
   * Lo que toca cuando el resto no se va a cobrar es **corregir el importe** a
   * lo que entró, que cierra la fila sin borrar dinero.
   */
  canCancel(): boolean {
    if (this.payment?.status !== 'pending' && this.payment?.status !== 'partial') return false;
    return (Number(this.payment?.paidAmount) || 0) === 0;
  }

  // === Asignar el cobro a una reserva ===

  showAssignForm = false;
  savingAssign = false;
  assignSubmitted = false;
  assignReservationId = '';
  assignType: PaymentType | '' = '';
  /** Las reservas entre las que elegir. Se cargan al abrir el formulario. */
  assignReservations: Reservation[] = [];
  loadingAssignReservations = false;

  /** Los conceptos a los que se puede asignar. La lista vive en el util. */
  readonly assignableTypes = ASSIGNABLE_TYPES;

  /**
   * ¿Se le puede ofrecer asignar este cobro?
   *
   * ⚠️ **La regla vive en el util y aquí solo se pinta lo que conteste**, que
   * es la forma de la casa: copiar la condición en la pantalla crearía una
   * segunda autoridad sobre a qué alquiler pertenece un euro.
   */
  get assignable(): boolean {
    return canAssignPayment(this.payment).ok;
  }

  get assignLockReason(): string {
    const d = canAssignPayment(this.payment);
    return d.ok ? '' : d.reason;
  }

  /** Lo que falta por decidir antes de poder guardar. */
  get assignProblems(): Record<string, string> {
    const problems: Record<string, string> = {};
    if (!this.assignReservationId) {
      problems['reservation'] = 'payments.assign.problems.reservationRequired';
    }
    if (!this.assignType) problems['type'] = 'payments.assign.problems.typeRequired';
    return problems;
  }

  async openAssignForm(): Promise<void> {
    this.showAssignForm = true;
    this.assignSubmitted = false;
    this.loadingAssignReservations = true;
    try {
      /**
       * ⚠️ **Con tope.** Son las reservas recientes, que es donde está el
       * alquiler al que pertenece un cobro que acaba de entrar. Sin él esto
       * leería la colección entera cada vez que alguien abre el formulario.
       */
      this.assignReservations =
        (await firstValueFrom(this.reservationService.getReservations(PAGINA).pipe(first()))) || [];
    } catch {
      this.assignReservations = [];
      this.notifications.error('payments.assign.errors.reservationsFailed');
    } finally {
      this.loadingAssignReservations = false;
    }
  }

  closeAssignForm(): void {
    this.showAssignForm = false;
  }

  /** Lo que se lee de cada reserva en el desplegable. */
  assignReservationLabel(r: Reservation): string {
    const coche = r.vehicleSnapshot
      ? `${r.vehicleSnapshot.brand} ${r.vehicleSnapshot.model} · ${r.vehicleSnapshot.plateNumber}`
      : '—';
    return `${reservationLocator(r.id)} · ${coche} · ${r.clientSnapshot?.fullName || '—'}`;
  }

  async saveAssign(): Promise<void> {
    this.assignSubmitted = true;
    if (!this.payment?.id || Object.keys(this.assignProblems).length) return;
    this.savingAssign = true;
    try {
      await this.reservationService.assignPaymentToReservation(
        this.payment.id,
        this.assignReservationId,
        this.assignType as PaymentType
      );
      this.showAssignForm = false;
      this.notifications.success('payments.assign.saved');
      /**
       * ⚠️ **No se recarga nada.** Esta ficha ESCUCHA el pago
       * (`watchPaymentById`), así que la reserva recién atada entra sola.
       * Volver a llamar al `watch…` apilaría un oyente de Firestore por
       * guardado — es la regla de la casa: un stream vivo no se refresca
       * volviéndolo a llamar.
       */
    } catch (error: unknown) {
      const clave = String((error as Error)?.message || '');
      /**
       * ⚠️ **El motivo viaja como clave i18n y se pinta tal cual**, que es lo
       * que permite decirle al operador «ya hay un cobro de este concepto con
       * dinero dentro» en vez de «ha fallado». Y **sin `retry`**: reintentar
       * un duplicado va a fallar igual — hay que decidir algo, no repetir.
       */
      this.notifications.error(
        clave.startsWith('payments.') ? clave : 'payments.assign.failed'
      );
    } finally {
      this.savingAssign = false;
    }
  }

  // === Declarar que por este cobro no entró dinero ===

  showUndoForm = false;
  savingUndo = false;
  undoSubmitted = false;
  undoReason = '';

  /** La regla vive en el util; aquí solo se pinta lo que conteste. */
  get undoable(): boolean {
    return (
      this.permissions.can('cancelReservations') && canUndoCollection(this.payment).ok
    );
  }

  get undoLockReason(): string {
    const d = canUndoCollection(this.payment);
    return d.ok ? '' : d.reason;
  }

  get undoReasonProblemKey(): string | null {
    return undoReasonProblem(this.undoReason);
  }

  openUndoForm(): void {
    this.undoReason = '';
    this.undoSubmitted = false;
    this.showUndoForm = true;
  }

  closeUndoForm(): void {
    this.showUndoForm = false;
  }

  /**
   * ⚠️ **Pregunta antes, y con `danger`.** Esto saca dinero de los libros: no
   * es la misma pregunta que «¿guardo este cambio?». El diálogo propio ya
   * distingue lo irreversible, y es el mecanismo de la casa — nada de
   * `confirm()`.
   */
  async saveUndo(): Promise<void> {
    this.undoSubmitted = true;
    if (!this.payment?.id || this.undoReasonProblemKey) return;

    const seguro = await this.confirm.ask({
      title: 'payments.undo.confirmTitle',
      message: 'payments.undo.confirmMessage',
      confirmLabel: 'payments.undo.save',
      danger: true
    });
    if (!seguro) return;

    this.savingUndo = true;
    const reservaId = this.payment.reservationId;
    const motivo = this.undoReason.trim();
    try {
      await this.paymentService.undoCollection(this.payment.id, motivo);
      /**
       * ⚠️ **La nota va DESPUÉS y su fallo no tumba nada.** El cobro ya está
       * desapuntado; tirar aquí dejaría al operador viendo un error sobre algo
       * que sí ocurrió — y volviéndolo a hacer. Es la misma regla que al
       * marcar una solicitud después de convertirla.
       */
      if (reservaId) {
        try {
          await this.reservationService.addInternalNote(
            reservaId,
            `${this.translate.translate('payments.undo.note')} ${motivo}`
          );
        } catch {
          /* El rastro se pierde; el cambio no. */
        }
      }
      this.showUndoForm = false;
      this.notifications.success('payments.undo.saved');
    } catch (error: unknown) {
      const clave = String((error as Error)?.message || '');
      this.notifications.error(
        clave.startsWith('payments.') || clave.startsWith('permissions.')
          ? clave
          : 'payments.undo.failed'
      );
    } finally {
      this.savingUndo = false;
    }
  }

  // === Corregir el importe ===

  showAmountForm = false;
  savingAmount = false;
  amountDraft: number | null = null;
  conceptDraft = '';

  /** La regla vive en el util; aquí solo se pinta lo que conteste. */
  get amountEditable(): boolean {
    return canEditAmount(this.payment).ok;
  }

  get amountLockReason(): string {
    const d = canEditAmount(this.payment);
    return d.ok ? '' : d.reason;
  }

  get amountDraftProblem(): string | null {
    if (!this.payment) return null;
    return amountProblem(this.amountDraft, this.payment);
  }

  openAmountForm(): void {
    if (!this.payment) return;
    this.amountDraft = this.payment.amount;
    // ⚠️ **Un concepto que es el enumerado se abre VACÍO, no con el
    // identificador dentro.** El concepto de una fila sembrada es el propio
    // tipo —lo escribe el sistema para que cada quien lo lea en su idioma—, y
    // precargándolo el operador que abriera este formulario para corregir el
    // importe guardaría `initial_payment` como si lo hubiera tecleado él,
    // congelándolo en español y en la pantalla del banco. Vacío significa «lo
    // titula su tipo», que es lo que ya hace la pantalla.
    this.conceptDraft = isPaymentTypeSentinel(this.payment.concept)
      ? ''
      : this.payment.concept || '';
    this.showAmountForm = true;
  }

  closeAmountForm(): void {
    this.showAmountForm = false;
  }

  async saveAmount(): Promise<void> {
    if (!this.payment?.id || this.amountDraftProblem) return;
    this.savingAmount = true;
    try {
      await this.paymentService.editPendingPayment(this.payment.id, {
        amount: Number(this.amountDraft),
        concept: this.conceptDraft
      });
      this.showAmountForm = false;
      this.notifications.success('payments.edit.saved');
    } catch (error: unknown) {
      const clave = String((error as Error)?.message || '');
      this.notifications.error(clave.startsWith('payments.') ? clave : 'payments.edit.failed');
    } finally {
      this.savingAmount = false;
    }
  }

  // === Enlace de pago y cobro con tarjeta ===
  //
  // ⚠️ **Estaban solo en la ficha de la RESERVA.** Quien abre Pagos para
  // perseguir un cobro pendiente —que es para lo que se abre esa pantalla—
  // tenía que saltar a la reserva para mandarle el enlace al cliente, y un
  // cobro libre no tiene reserva a la que saltar: ahí no había forma ninguna.

  chargingCard = false;
  copied = false;

  /** Lo que queda por cobrar; es lo que se le va a pedir al cliente. */
  get outstanding(): number {
    if (!this.payment) return 0;
    const pendiente = Number(this.payment.pendingAmount);
    if (Number.isFinite(pendiente)) return Math.max(0, pendiente);
    return Math.max(0, (Number(this.payment.amount) || 0) - (Number(this.payment.paidAmount) || 0));
  }

  get canCharge(): boolean {
    if (!this.payment) return false;
    if (this.payment.status === 'cancelled' || this.payment.status === 'paid') return false;
    // Una devolución o una retención no se cobran con tarjeta: van al revés.
    if (this.payment.direction !== 'income' && this.payment.direction !== 'charge') return false;
    return this.outstanding > 0;
  }

  async chargeWithCard(): Promise<void> {
    if (!this.payment?.id || this.chargingCard) return;
    this.chargingCard = true;
    try {
      // `openGateway` recibe la respuesta entera: dentro va el POST que Redsys
      // exige. Abrirla con un GET lleva a una pantalla de error del banco.
      const link = await this.redsys.createRedsysPaymentLink(this.payment.id);
      this.redsys.openGateway(link);
    } catch (error: unknown) {
      const clave = String((error as Error)?.message || '');
      this.notifications.error(
        clave.startsWith('payments.') ? clave : 'payments.errors.redsysNotConfigured'
      );
    } finally {
      this.chargingCard = false;
    }
  }

  /**
   * ⚠️ **Pasa por `copyToClipboard`, que antes no.** Esto llamaba a
   * `navigator.clipboard` a pelo, y ese objeto no existe sobre HTTP plano ni
   * en varios navegadores embebidos —el de WhatsApp, entre otros, que es justo
   * donde se usa esto—. El util lleva el respaldo de `execCommand`; las otras
   * dos copias del repositorio ya lo usaban y esta se había quedado fuera.
   */
  async copyPaymentLink(): Promise<void> {
    if (!this.payment?.id) return;
    const link = paymentLink(this.payment.id);
    const ok = await copyToClipboard(link);
    if (ok) {
      this.copied = true;
      setTimeout(() => (this.copied = false), 2000);
    } else {
      this.notifications.error('payments.errors.copyFailed');
    }
  }

  // === Recibo de cobro ===
  //
  // Esta pantalla es la **única puerta de un cobro libre**: sin reserva no hay
  // ficha de reserva desde la que pedirlo.

  showReceiptDialog = false;

  /** ¿Este cobro admite recibo? La regla vive en el util, no aquí. */
  canIssueReceipt(): boolean {
    return !!this.payment && canIssueReceipt(this.payment);
  }

  getDueDate(): Date | null {
    return this.payment?.dueDate ? toDate(this.payment.dueDate) : null;
  }

  getPaidAt(): Date | null {
    return this.payment?.paidAt ? toDate(this.payment.paidAt) : null;
  }

  getCreatedAt(): Date | null {
    return this.payment?.createdAt ? toDate(this.payment.createdAt) : null;
  }
}