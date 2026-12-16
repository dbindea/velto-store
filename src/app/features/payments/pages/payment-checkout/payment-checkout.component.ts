import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { Functions, httpsCallable } from '@angular/fire/functions';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { BrandLogoComponent } from '@shared/components/brand-logo/brand-logo.component';
import { RedsysPaymentService } from '@features/payments/services/redsys-payment.service';

interface CheckoutView {
  state: 'pending' | 'paid' | 'unavailable';
  amount: number;
  currency: string;
  concept: string;
  brandName: string;
  /** Razón social y NIF de quien cobra. Los exige el banco en esta pantalla. */
  legalName?: string;
  taxId?: string;
  /** La política de devoluciones. Vacía mientras el dominio no sirva. */
  termsUrl?: string;
  /** Si es la señal de una pre-reserva: decide si se enseña su letra pequeña. */
  isBookingSignal?: boolean;
  paymentUrl?: string;
  formData?: { [key: string]: string };
}

/**
 * Pantalla pública de pago. La abre el cliente en su móvil, sin cuenta.
 *
 * Existe para que el operador **no tenga que estar delante**: hasta ahora solo
 * se podía cobrar con tarjeta desde el backoffice, con el cliente al lado. Se
 * le manda el enlace por WhatsApp y paga cuando pueda.
 *
 * El id del pago es el secreto, igual que en los enlaces `/d/…` de los
 * presupuestos. La function pública devuelve solo importe, concepto y marca:
 * quien abra un enlace reenviado no debe enterarse de con quién trabajas.
 *
 * ⚠️ **Quien da el pago por bueno es el webhook, no esta pantalla.** Aquí se
 * lee el estado para enseñárselo al cliente, pero lo que escribe `paid` en la
 * base de datos es la notificación que Redsys manda por su cuenta. Un cliente
 * que cierre el navegador a mitad no deja el cobro a medias.
 */
@Component({
  selector: 'app-payment-checkout',
  standalone: true,
  imports: [CommonModule, TranslatePipe, BrandLogoComponent],
  templateUrl: './payment-checkout.component.html',
  styleUrl: './payment-checkout.component.scss'
})
export class PaymentCheckoutComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private functions = inject(Functions);
  private redsysService = inject(RedsysPaymentService);

  readonly loading = signal(true);
  readonly errored = signal(false);
  readonly view = signal<CheckoutView | null>(null);
  readonly paying = signal(false);
  /**
   * Falló al preparar el pago.
   *
   * ⚠️ **No se usa `NotificationService` aquí, y es deliberado.** Esta pantalla
   * la abre un cliente desde el enlace de su WhatsApp, a menudo en el navegador
   * embebido de la aplicación: un aviso flotante abajo a la derecha que se
   * retira solo es justo lo que no se ve en ese sitio. El mensaje va dentro de
   * la tarjeta, donde está mirando.
   */
  readonly payError = signal(false);

  private paymentId = '';

  ngOnInit(): void {
    this.paymentId = this.route.snapshot.paramMap.get('paymentId') || '';
    if (!this.paymentId) {
      this.errored.set(true);
      this.loading.set(false);
      return;
    }
    void this.load();
  }

  private checkout(emitirFormulario: boolean) {
    return httpsCallable<
      { paymentId: string; emitirFormulario: boolean },
      CheckoutView
    >(this.functions, 'getPaymentCheckout')({
      paymentId: this.paymentId,
      emitirFormulario
    });
  }

  /**
   * Consulta el estado. **Sin pedir formulario.**
   *
   * ⚠️ **Y eso es la mitad del arreglo del «pedido repetido».** Cada entrega de
   * formulario acuña un pedido nuevo en la pasarela; pidiéndolo al cargar, cada
   * apertura de la pantalla y cada pulsación de «Ya he pagado, actualizar» —el
   * botón que el cliente más usa— quemaba uno y además escribía en el
   * documento. Ahora consultar es solo consultar.
   */
  private async load(): Promise<void> {
    this.loading.set(true);
    try {
      const result = await this.checkout(false);
      this.view.set(result.data);
      this.errored.set(false);
    } catch {
      // No se distingue entre «no existe» y «cancelado»: desde fuera nadie
      // debería poder averiguar si un identificador es real.
      this.errored.set(true);
    } finally {
      this.loading.set(false);
    }
  }

  /**
   * Pide el formulario y abre la pasarela. El POST vive en el servicio,
   * compartido con el backoffice para que el fallo del GET no pueda volver por
   * un lado y no por el otro.
   *
   * ⚠️ **El formulario se pide AQUÍ, no al cargar**, y es lo que convierte
   * «cada vistazo acuña un pedido» en «cada intento de pago acuña el suyo».
   * Converge además con lo que el backoffice ya hacía: allí el enlace se pide
   * al pulsar. Esta pantalla era la única excepción.
   *
   * ⚠️ **Y la respuesta se vuelca en la vista antes de abrir nada.** Si el
   * webhook ha aterrizado entre medias, el estado llega `paid` y la pantalla
   * pasa sola a «Pago recibido» en vez de mandar al cliente a pagar algo que ya
   * pagó.
   */
  async pay(): Promise<void> {
    if (this.paying()) return;
    this.paying.set(true);
    try {
      const result = await this.checkout(true);
      this.view.set(result.data);
      const v = result.data;
      if (v.state !== 'pending' || !v.paymentUrl || !v.formData) {
        this.paying.set(false);
        return;
      }
      /*
       * ⚠️ **En la MISMA pestaña, al revés que en el backoffice.**
       * `Ds_Merchant_UrlOK` ya devuelve al cliente a esta pantalla; abriendo
       * una pestaña nueva, el retorno aterriza allí y ÉSTA se queda con el
       * botón «Pagar» puesto, como si no hubiera pasado nada. Lo contó Dorel
       * pagando en producción. Aquí no hay nada que perder al navegar: la
       * pantalla se reconstruye sola con el id de la URL.
       */
      this.redsysService.openGateway(
        {
          paymentUrl: v.paymentUrl,
          formData: v.formData,
          reference: ''
        },
        { nuevaPestana: false }
      );
      /**
       * ⚠️ **`paying` se queda PUESTO en el camino bueno**, y no es un olvido:
       * `openGateway` publica un formulario en esta misma pestaña, así que la
       * navegación ya está en marcha. Apagarlo aquí devolvería el botón a su
       * estado normal durante el parpadeo previo a la pasarela, e invitaría a
       * un segundo clic — que ahora acuñaría un segundo pedido.
       */
    } catch {
      /**
       * ⚠️ **Un fallo al pedir el formulario se DICE.** Antes no podía fallar
       * —el formulario venía con la pantalla—, y ahora sí: un cobro que entre
       * medias se pagó, se anuló o se cubrió por otra vía responde con su
       * motivo. Callarlo dejaría al cliente pulsando «Pagar» sin que pase nada,
       * que es exactamente lo que este cambio viene a quitar.
       */
      this.payError.set(true);
      this.paying.set(false);
    }
  }

  /**
   * Vuelve a preguntar el estado.
   *
   * Redsys devuelve al cliente aquí después de pagar, pero su notificación
   * viaja por otro camino y puede tardar un instante más que el navegador. El
   * botón es la salida honesta a esa carrera: en vez de fingir que sabemos el
   * resultado, se vuelve a preguntar.
   */
  refresh(): void {
    void this.load();
  }
}
