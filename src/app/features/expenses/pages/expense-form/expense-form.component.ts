import { DatePickerDirective } from '@shared/directives/date-picker.directive';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { TranslateService } from '@core/i18n/translate.service';
import { AuthService } from '@core/auth/auth.service';
import { ExpenseService } from '@features/expenses/services/expense.service';
import { VehicleService } from '@features/vehicles/services/vehicle.service';
import { ReservationService } from '@features/reservations/services/reservation.service';
import { Vehicle } from '@shared/models/vehicle.model';
import { Reservation } from '@shared/models/reservation.model';
import {
  EXPENSE_CATEGORIES_BY_SCOPE,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_PAYMENT_METHOD_LABELS,
  EXPENSE_SCOPE_LABELS,
  Expense,
  ExpenseCategory,
  ExpensePaymentMethod,
  ExpenseScope
} from '@shared/models/expense.model';
import {
  EXPENSE_VAT_RATES,
  defaultVatRateFor,
  extractVatFromGross,
  toDate,
  validateExpense
} from '@shared/utils/expense.util';
import {
  FieldProblems,
  hasProblems,
  problemKeys
} from '@shared/utils/form-problems.util';
import { FormErrorComponent } from '@shared/components/form-error/form-error.component';
import { PermissionsService } from '@core/auth/permissions.service';
import { ConfirmService } from '@core/notifications/confirm.service';
import { capitalizeWords, transformInput } from '@shared/utils/text-case.util';
import { ClearInputDirective } from '@shared/directives/clear-input.directive';
import { reservationLocator } from '@shared/utils/reservation-locator.util';

/**
 * Alta y edición de un gasto.
 *
 * ⚠️ **Se teclea el TOTAL de la factura y la base se deduce.** Es al revés que
 * en el alquiler, donde lo que se escribe es el neto y el IVA se suma encima.
 * La razón es práctica: del ticket que tienes en la mano el número que se lee es
 * el total. El desglose se enseña debajo en vivo para que se pueda contrastar
 * con la factura antes de guardar.
 */
@Component({
  selector: 'app-expense-form',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, FormErrorComponent, DatePickerDirective, ClearInputDirective],
  templateUrl: './expense-form.component.html',
  styleUrl: './expense-form.component.scss'
})
export class ExpenseFormComponent implements OnInit {
  private confirm = inject(ConfirmService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private expenseService = inject(ExpenseService);
  private vehicleService = inject(VehicleService);
  private reservationService = inject(ReservationService);
  private translate = inject(TranslateService);
  private auth = inject(AuthService);
  /** Público: las plantillas preguntan qué permite el rol. */
  permissions = inject(PermissionsService);

  readonly vatRates = EXPENSE_VAT_RATES;
  readonly scopeOptions: { value: ExpenseScope; label: string }[] = [
    { value: 'vehicle', label: EXPENSE_SCOPE_LABELS.vehicle },
    { value: 'reservation', label: EXPENSE_SCOPE_LABELS.reservation },
    { value: 'general', label: EXPENSE_SCOPE_LABELS.general }
  ];
  readonly methodOptions: { value: ExpensePaymentMethod; label: string }[] = [
    { value: 'card', label: EXPENSE_PAYMENT_METHOD_LABELS.card },
    { value: 'bank_transfer', label: EXPENSE_PAYMENT_METHOD_LABELS.bank_transfer },
    { value: 'direct_debit', label: EXPENSE_PAYMENT_METHOD_LABELS.direct_debit },
    { value: 'cash', label: EXPENSE_PAYMENT_METHOD_LABELS.cash },
    { value: 'other', label: EXPENSE_PAYMENT_METHOD_LABELS.other }
  ];

  expenseId: string | null = null;
  loading = true;
  saving = false;
  errorKey = '';

  /**
   * Si ya se ha intentado guardar. Hasta entonces nada se pinta en rojo: marcar
   * un campo que el operador todavía no ha tenido ocasión de rellenar es
   * regañarle por no haber terminado.
   */
  submitted = false;

  /**
   * Lo que impide guardar, campo a campo.
   *
   * Se recalcula en cada pintado, así que el rojo desaparece en cuanto se
   * corrige, sin volver a pulsar. Es la **misma** función que llama el servicio.
   */
  get problems(): FieldProblems {
    return validateExpense(this.currentPayload());
  }

  get problemList(): string[] {
    return problemKeys(this.problems);
  }

  vehicles: Vehicle[] = [];
  reservations: Reservation[] = [];

  scope: ExpenseScope = 'vehicle';
  vehicleId = '';
  reservationId = '';
  category: ExpenseCategory = 'repair';
  concept = '';
  /** El TOTAL de la factura, con IVA. */
  amount: number | null = null;
  vatRate = 0.21;
  date = new Date().toISOString().slice(0, 10);
  supplier = '';
  invoiceNumber = '';
  paymentMethod: ExpensePaymentMethod = 'card';
  notes = '';

  documentUrl = '';
  documentPath = '';
  uploading = false;
  pendingFile: File | null = null;

  /**
   * El proveedor es un **nombre** —«Talleres Hermanos Pérez»—, así que se
   * capitaliza como el del cliente o el del colaborador. El concepto y el
   * número de factura no: uno es una frase y el otro un código que hay que
   * dejar exactamente como viene impreso en el papel.
   */
  onSupplierInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.supplier = transformInput(input, capitalizeWords);
  }

  async ngOnInit(): Promise<void> {
    this.expenseId = this.route.snapshot.paramMap.get('id');
    try {
      this.vehicles = await firstValueFrom(this.vehicleService.getVehicles());
      this.reservations = await firstValueFrom(this.reservationService.getReservations());
      if (this.expenseId) await this.loadExpense(this.expenseId);
    } catch {
      this.errorKey = 'expenses.errors.loadFailed';
    } finally {
      this.loading = false;
    }
  }

  private async loadExpense(id: string): Promise<void> {
    const expense = await this.expenseService.getExpenseById(id);
    if (!expense) {
      this.errorKey = 'expenses.errors.notFound';
      return;
    }
    this.scope = expense.scope;
    this.vehicleId = expense.vehicleId || '';
    this.reservationId = expense.reservationId || '';
    this.category = expense.category;
    this.concept = expense.concept;
    this.amount = expense.amount;
    this.vatRate = expense.vatRate;
    const d = toDate(expense.date);
    if (d) this.date = d.toISOString().slice(0, 10);
    this.supplier = expense.supplier || '';
    this.invoiceNumber = expense.invoiceNumber || '';
    this.paymentMethod = expense.paymentMethod || 'card';
    this.notes = expense.notes || '';
    this.documentUrl = expense.documentUrl || '';
    this.documentPath = expense.documentPath || '';
  }

  get categories(): ExpenseCategory[] {
    return EXPENSE_CATEGORIES_BY_SCOPE[this.scope];
  }

  categoryLabel(category: ExpenseCategory): string {
    return this.translate.translate(EXPENSE_CATEGORY_LABELS[category]);
  }

  /** El desglose que se enseña debajo del importe, en vivo. */
  get split() {
    return extractVatFromGross(this.amount || 0, this.vatRate);
  }

  onScopeChange(): void {
    // La lista de categorías cambia con el ámbito: si la elegida ya no está,
    // se cae a la primera de las nuevas en vez de quedarse en una que el
    // desplegable ya no ofrece.
    if (!this.categories.includes(this.category)) {
      this.category = this.categories[0];
    }
    if (this.scope !== 'vehicle') this.vehicleId = '';
    if (this.scope !== 'reservation') this.reservationId = '';
    this.onCategoryChange();
  }

  /**
   * Una multa no lleva IVA, así que al elegirla el tipo se pone a 0.
   *
   * Se propone, no se impone: el campo sigue siendo editable. Es la misma idea
   * que el aviso de kilómetros de M-34 — la aplicación sugiere, el operador
   * decide.
   */
  onCategoryChange(): void {
    this.vatRate = defaultVatRateFor(this.category);
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.pendingFile = input.files?.[0] || null;
  }

  reservationLabel(reservation: Reservation): string {
    const locator = reservationLocator(reservation.id);
    return `${locator} · ${reservation.vehicleSnapshot?.plateNumber || ''} · ${
      reservation.clientSnapshot?.fullName || ''
    }`;
  }

  /**
   * El gasto tal y como está el formulario ahora mismo.
   *
   * Se construye aquí y no dentro de `save()` para que la validación que pinta
   * la pantalla y la que corre al guardar miren **exactamente lo mismo**. Si
   * cada una montara su objeto, acabarían discrepando en algún campo y el rojo
   * dejaría de corresponderse con lo que rechaza el servicio.
   */
  private currentPayload(): Omit<Expense, 'id'> {
    const split = this.split;
    const vehicle = this.vehicles.find((v) => v.id === this.vehicleId);
    const reservation = this.reservations.find((r) => r.id === this.reservationId);

    return {
      scope: this.scope,
      category: this.category,
      concept: this.concept.trim(),
      amount: split.gross,
      netAmount: split.net,
      vatAmount: split.vat,
      vatRate: split.rate,
      date: new Date(`${this.date}T12:00:00`),
      supplier: this.supplier.trim() || undefined,
      invoiceNumber: this.invoiceNumber.trim() || undefined,
      paymentMethod: this.paymentMethod,
      notes: this.notes.trim() || undefined,
      documentUrl: this.documentUrl || undefined,
      documentPath: this.documentPath || undefined,
      createdBy: this.auth.authorizedUser()?.email || undefined,
      ...(this.scope === 'vehicle' && vehicle
        ? {
            vehicleId: vehicle.id,
            // Congelado: un gasto de 2026 no puede cambiar de matrícula porque
            // el coche se venda o se corrija su ficha.
            vehicleSnapshot: {
              brand: vehicle.brand,
              model: vehicle.model,
              plateNumber: vehicle.plateNumber
            }
          }
        : {}),
      ...(this.scope === 'reservation' && reservation
        ? {
            reservationId: reservation.id,
            reservationSnapshot: {
              // ⚠️ Esto SE PERSISTE en Firestore, así que es la copia que más
              // caro costaría que divergiera: un gasto antiguo se quedaría con
              // un localizador que ya no es el que imprime el justificante.
              locator: reservationLocator(reservation.id),
              plateNumber: reservation.vehicleSnapshot?.plateNumber,
              clientName: reservation.clientSnapshot?.fullName
            }
          }
        : {})
    };
  }

  async save(): Promise<void> {
    if (this.saving) return;
    this.errorKey = '';

    const payload = this.currentPayload();

    // El botón se pulsa siempre; aquí se decide enseñar lo que falta. La misma
    // función la vuelve a llamar el servicio antes de escribir.
    this.submitted = true;
    if (hasProblems(validateExpense(payload))) return;

    this.saving = true;
    try {
      const id = this.expenseId
        ? (await this.expenseService.updateExpense(this.expenseId, payload), this.expenseId)
        : await this.expenseService.createExpense(payload);

      /**
       * ⚠️ **El gasto ya está guardado a partir de aquí.**
       *
       * La factura se sube DESPUÉS porque su ruta de Storage lleva el id dentro.
       * Si falla —y falló de verdad: `storage/unauthorized`, porque a
       * `storage.rules` le faltaba la regla de `expenses/`— el gasto **sigue
       * guardado**. Antes el error dejaba al operador en el formulario, sin
       * saberlo, y volver a pulsar creaba un segundo gasto idéntico.
       *
       * Ahora se recuerda el id, para que un segundo intento actualice ese mismo
       * gasto en vez de duplicarlo, y se sale igualmente avisando de que lo
       * único que faltó fue el adjunto.
       */
      this.expenseId = id;

      if (this.pendingFile) {
        this.uploading = true;
        try {
          const uploaded = await this.expenseService.uploadDocument(id, this.pendingFile);
          await this.expenseService.updateExpense(id, {
            documentUrl: uploaded.url,
            documentPath: uploaded.path
          });
        } catch {
          this.errorKey = 'expenses.errors.savedWithoutDocument';
          this.saving = false;
          this.uploading = false;
          return;
        }
      }

      void this.router.navigate(['/expenses']);
    } catch (err) {
      this.errorKey = (err as Error).message || 'expenses.errors.saveFailed';
    } finally {
      this.saving = false;
      this.uploading = false;
    }
  }

  async remove(): Promise<void> {
    if (!this.expenseId) return;
    const seguir = await this.confirm.ask({
      title: 'expenses.confirmDeleteTitle',
      message: 'expenses.confirmDelete',
      confirmLabel: 'common.delete',
      danger: true
    });
    if (!seguir) return;
    this.saving = true;
    try {
      await this.expenseService.deleteExpense(this.expenseId);
      void this.router.navigate(['/expenses']);
    } catch {
      this.errorKey = 'expenses.errors.deleteFailed';
    } finally {
      this.saving = false;
    }
  }

  cancel(): void {
    void this.router.navigate(['/expenses']);
  }
}
