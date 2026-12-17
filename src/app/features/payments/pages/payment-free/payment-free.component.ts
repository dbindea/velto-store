import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { FieldProblems, hasProblems } from '@shared/utils/form-problems.util';
import { capitalizeWords, transformInput } from '@shared/utils/text-case.util';
import { copyToClipboard } from '@shared/utils/clipboard.util';
import { paymentLink } from '@shared/utils/payment-link.util';
import { FormErrorComponent } from '@shared/components/form-error/form-error.component';
import { PaymentService } from '@features/payments/services/payment.service';
import { RedsysPaymentService, RedsysLinkResponse } from '@features/payments/services/redsys-payment.service';
import { PaymentMethod } from '@shared/models/payment.model';
import { ClearInputDirective } from '@shared/directives/clear-input.directive';

interface FormState {
  amount: number | null;
  concept: string;
  payerName: string;
  payerEmail: string;
  payerPhone: string;
  notes: string;
  method: PaymentMethod;
}

interface CreatedPayment {
  paymentId: string;
  internalReference: string;
  /**
   * El cobro es de tarjeta, así que se puede abrir la pasarela.
   *
   * ⚠️ **Es un booleano y no el formulario guardado**, que es lo que había.
   * Cachearlo obligaba a pedirlo al crear el cobro, y cada formulario entregado
   * acuña un pedido en la pasarela: uno por cada cobro creado, lo usara alguien
   * o no. Ahora el formulario se pide al pulsar.
   */
  conTarjeta: boolean;
}

/**
 * "Cobro libre" — create a payment that is not attached to any
 * reservation.  The user enters an amount + concept, optionally a
 * payer, and the form triggers the Redsys Cloud Function which
 * returns the gateway URL/form data so the customer can pay.
 */
@Component({
  selector: 'app-payment-free',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, RouterLink, FormErrorComponent, ClearInputDirective],
  templateUrl: './payment-free.component.html',
  styleUrl: './payment-free.component.scss'
})
export class PaymentFreeComponent {
  private paymentService = inject(PaymentService);
  private redsysService = inject(RedsysPaymentService);

  form: FormState = {
    amount: null,
    concept: '',
    payerName: '',
    payerEmail: '',
    payerPhone: '',
    notes: '',
    method: 'redsys'
  };

  saving = signal(false);
  error = signal<string | null>(null);
  created = signal<CreatedPayment | null>(null);

  methodOptions: { value: PaymentMethod; label: string }[] = [
    { value: 'redsys', label: 'payments.methods.redsys' },
    { value: 'cash', label: 'payments.methods.cash' },
    { value: 'bank_transfer', label: 'payments.methods.bankTransfer' },
    { value: 'bizum', label: 'payments.methods.bizum' },
    { value: 'manual_card', label: 'payments.methods.manualCard' },
    { value: 'other', label: 'payments.methods.other' }
  ];

  /** Si ya se ha intentado cobrar. Hasta entonces no se marca nada en rojo. */
  readonly submitted = signal(false);

  /** Lo que impide cobrar: campo → clave de i18n. */
  get problems(): FieldProblems {
    const problems: FieldProblems = {};
    if (this.form.amount === null || this.form.amount <= 0) {
      problems['amount'] = 'payments.free.amountRequired';
    }
    if (!this.form.concept.trim()) {
      problems['concept'] = 'payments.free.conceptRequired';
    }
    return problems;
  }

  async generate(): Promise<void> {
    // Antes solo se enseñaba el primero de los dos problemas y sin señalar el
    // campo: con importe y concepto vacíos había que arreglarlos de uno en uno,
    // descubriendo el segundo al resolver el primero.
    this.submitted.set(true);
    if (hasProblems(this.problems)) return;
    this.error.set(null);
    this.saving.set(true);
    try {
      const amount = this.form.amount as number;
      const paidAmount = this.form.method === 'redsys' ? 0 : amount;
      const { id, internalReference } = await this.paymentService.createFreePayment({
        amount,
        paidAmount,
        concept: this.form.concept,
        payerName: this.form.payerName || undefined,
        payerEmail: this.form.payerEmail || undefined,
        payerPhone: this.form.payerPhone || undefined,
        method: this.form.method,
        notes: this.form.notes || undefined
      });

      /**
       * ⚠️ **El formulario ya NO se pide aquí.**
       *
       * Cada formulario entregado acuña un pedido en la pasarela, así que
       * pedirlo al crear el cobro quemaba uno que a lo mejor nadie iba a usar
       * —y, con la reutilización que había antes, ése era el que luego chocaba
       * con `SIS0051`—. Se pide al pulsar «Pagar con tarjeta», que es lo que ya
       * hacían la ficha del pago y la de la reserva: esta pantalla era la
       * excepción.
       */
      /**
       * ⚠️ **La referencia es la del DOCUMENTO, no los ocho primeros
       * caracteres del id en mayúsculas**, que es lo que se enseñaba. Aquello
       * no era la referencia de nada: el documento guarda un `FRE-…` y es por
       * ése por el que busca la lista de Pagos, así que el operador apuntaba
       * un identificador con el que después no encontraba el cobro.
       */
      this.created.set({
        paymentId: id,
        internalReference,
        conTarjeta: this.form.method === 'redsys'
      });
    } catch (err: any) {
      this.error.set(err?.message || 'Error');
    } finally {
      this.saving.set(false);
    }
  }

  /** Mientras se pide el formulario, para que el botón no se pueda pulsar dos veces. */
  readonly abriendoRedsys = signal(false);

  /**
   * Pide el formulario y abre la pasarela. El POST y su porqué viven en el
   * servicio.
   *
   * ⚠️ **Se pide AQUÍ, al pulsar.** Ver la nota de `submit()`: un formulario
   * pedido por adelantado es un pedido acuñado que puede no usarse nunca.
   */
  async openRedsys(): Promise<void> {
    const id = this.created()?.paymentId;
    if (!id || this.abriendoRedsys()) return;
    this.abriendoRedsys.set(true);
    try {
      const response: RedsysLinkResponse = await this.redsysService.createRedsysPaymentLink(id);
      this.redsysService.openGateway({
        paymentUrl: response.paymentUrl,
        formData: response.formData,
        reference: response.reference
      });
    } catch (err: any) {
      this.error.set(err?.message || 'Redsys no disponible');
    } finally {
      this.abriendoRedsys.set(false);
    }
  }

  /**
   * El enlace que se le manda al cliente. Vacío mientras no haya cobro.
   *
   * ⚠️ **Se compone en el frontend y NO se le pide a la function.** Llamar a
   * `createRedsysPaymentLink` para «obtener el enlace» acuñaría un pedido en
   * la pasarela por cada copia — justo lo que se quitó de esta pantalla al
   * dejar de pedir el formulario por adelantado.
   */
  get enlaceDePago(): string {
    return paymentLink(this.created()?.paymentId);
  }

  /** El aspa pasa a tic durante dos segundos. Mismo patrón que la ficha del cobro. */
  readonly copiado = signal(false);
  private temporizadorCopiado: ReturnType<typeof setTimeout> | null = null;

  /**
   * ⚠️ **Copiar pasa por `copyToClipboard`, no por `navigator.clipboard` a
   * secas.** Ese objeto no existe sobre HTTP plano ni en varios navegadores
   * embebidos, y el util lleva el respaldo de `execCommand`. La ficha del
   * cobro lo hace a pelo y por eso su botón puede no hacer nada sin decirlo;
   * aquí no se hereda ese defecto.
   */
  async copiarEnlace(): Promise<void> {
    const enlace = this.enlaceDePago;
    if (!enlace) return;
    const ok = await copyToClipboard(enlace);
    if (!ok) {
      this.error.set('payments.errors.copyFailed');
      return;
    }
    this.error.set(null);
    this.copiado.set(true);
    if (this.temporizadorCopiado) clearTimeout(this.temporizadorCopiado);
    this.temporizadorCopiado = setTimeout(() => this.copiado.set(false), 2000);
  }

  /**
   * ⚠️ **El nombre del pagador se capitaliza, y no es cosmético: sale impreso
   * en el recibo**, detrás de «Recibido de». Tecleado deprisa en el mostrador
   * salía «juan pérez» o «JUAN PEREZ» en un documento que la empresa firma.
   *
   * El concepto NO pasa por aquí, a propósito: es una frase —«señal de la
   * reserva»—, y capitalizar cada palabra daría «Señal de la Reserva». Esta
   * función es para nombres.
   */
  onPayerNameInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.form.payerName = transformInput(input, capitalizeWords);
  }

  reset(): void {
    this.form = {
      amount: null,
      concept: '',
      payerName: '',
      payerEmail: '',
      payerPhone: '',
      notes: '',
      method: 'redsys'
    };
    this.created.set(null);
    this.error.set(null);
  }
}
