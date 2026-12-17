import { CommonModule } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, map, switchMap } from 'rxjs';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { NotificationService } from '@core/notifications/notification.service';
import { ConfirmService } from '@core/notifications/confirm.service';
import { PermissionsService } from '@core/auth/permissions.service';
import { BRAND_CONFIG } from '@core/config/brand.config';
import { BookingRequestService } from './services/booking-request.service';
import { PaymentService } from '@features/payments/services/payment.service';
import { TranslateService } from '@core/i18n/translate.service';
import type { Payment } from '@shared/models/payment.model';
import { suggestInitialPayment } from '@shared/utils/payment-summary.util';
import { interpolate } from '@shared/utils/i18n-params.util';
import {
  BOOKING_REQUEST_STATUS_COLORS,
  BOOKING_REQUEST_STATUS_LABELS,
  type BookingRequest,
  type BookingRequestStatus
} from '@shared/models/booking-request.model';
import {
  canConvert,
  canDiscard,
  canExtendGuarantee,
  extendedGuaranteeUntil,
  formatPhone,
  priceStillGuaranteed,
  requestPickupAt,
  requestReturnAt,
  sortRequests,
  telLink,
  whatsappLink,
  whatsappMessage
} from '@shared/utils/booking-request.util';
import { toDate } from '@shared/utils/reservation-date.util';
import { copyToClipboard } from '@shared/utils/clipboard.util';
import { EmailSentBadgeComponent } from '@shared/components/email-sent-badge/email-sent-badge.component';
import { emailSentOf, type EmailSent } from '@shared/utils/email-sent.util';
import { paymentLink } from '@shared/utils/payment-link.util';

type Filtro = 'open' | 'all' | BookingRequestStatus;

/**
 * Las solicitudes de la web: «que me llamen».
 *
 * ⚠️ **Pantalla propia y no un estado de la reserva.** Una solicitud no tiene
 * contrato, ni pagos, ni fianza, ni inspecciones, y su ciclo no se parece al
 * del alquiler. Y metida como estado habría empezado a **bloquear el coche en
 * la web pública** el mismo día, porque `blocksAvailability()` es una lista
 * invertida donde todo lo que no se enumera bloquea — justo lo contrario de lo
 * que esto promete.
 */
@Component({
  selector: 'app-booking-requests',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, EmailSentBadgeComponent],
  templateUrl: './booking-requests.component.html',
  styleUrl: './booking-requests.component.scss'
})
export class BookingRequestsComponent {
  private service = inject(BookingRequestService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private notifications = inject(NotificationService);
  private confirm = inject(ConfirmService);
  private payments = inject(PaymentService);
  private translate = inject(TranslateService);
  /**
   * ⚠️ **Hace falta explícito**: este `takeUntilDestroyed` corre dentro de un
   * efecto, fuera del contexto de inyección, y sin el `DestroyRef` delante
   * revienta en tiempo de ejecución. Misma trampa que `FormDraftService`.
   */
  private destroyRef = inject(DestroyRef);
  permissions = inject(PermissionsService);

  readonly loading = signal(true);
  readonly requests = signal<BookingRequest[]>([]);
  /**
   * Las referencias cuya señal ya está cobrada.
   *
   * ⚠️ **Es un `Set` de ids de SOLICITUD, no de pagos.** La fila pregunta por
   * sí misma, y así la consulta puede cambiar de forma sin tocar la plantilla.
   */
  readonly senalesCobradas = signal<Set<string>>(new Set());
  readonly filtro = signal<Filtro>('open');
  /** Cuál está abierta. Una ficha desplegable basta para cuatro acciones. */
  readonly abierta = signal<string | null>(null);
  readonly guardando = signal<string | null>(null);
  /** Cuál acaba de copiarse, para enseñar el tic un momento. */
  readonly copiado = signal<string | null>(null);
  readonly mensajeCopiado = signal<string | null>(null);

  /**
   * El mensaje que se le va a mandar al cliente.
   *
   * ⚠️ **Se redacta al abrir la ficha y el operador lo reescribe si quiere**:
   * fue la decisión de Dorel —«redactado y editable antes de enviar»— y hasta
   * hoy no estaba hecha, el texto viajaba fijo dentro del enlace sin que se
   * pudiera ver ni tocar.
   *
   * ⚠️ **Y NO se guarda en Firestore.** Es lo que se le dice a una persona en
   * una conversación, no un dato de la solicitud: guardarlo obligaría a decidir
   * qué pasa cuando el coche o el precio cambian y el texto ya no cuadra. Lo
   * que sí se guarda es la **nota interna**, que es otra cosa.
   */
  mensajeWhatsapp = '';

  notaInterna = '';

  STATUS_LABELS = BOOKING_REQUEST_STATUS_LABELS;
  STATUS_COLORS = BOOKING_REQUEST_STATUS_COLORS;

  constructor() {
    /**
     * ⚠️ Se **escucha**: quien crea una solicitud es un visitante desde fuera,
     * minutos después de que se abriera esta pantalla. Con una lectura de una
     * vez, la lista mentiría hasta que alguien recargase.
     */
    this.service
      .watchRequests()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (r) => {
          this.requests.set(r);
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.notifications.error('bookingRequests.errors.loadFailed');
        }
      });

    /**
     * Cuáles tienen la señal ya **cobrada**, para que se vea en la lista.
     *
     * ⚠️ **Sin esto, dinero cobrado se leía igual que una solicitud sin
     * atender.** Desde que la señal se paga desde la web, el cobro entra solo
     * —de madrugada, sin que nadie lo toque— y la fila seguía diciendo «Sin
     * contestar» como las demás. El aviso de Telegram dice cuál es, pero un
     * aviso que se pierde dejaba dinero en el banco sin nada en la pantalla
     * que lo contara.
     *
     * ⚠️ **No cambia el ESTADO, solo lo enseña.** Pagar no es haber hablado con
     * el cliente: marcarla «contactada» la sacaría de la lista de trabajo
     * pendiente justo cuando hay que estar más pendiente. Es la misma razón por
     * la que `attachSignalPayment()` tampoco lo toca.
     *
     * ⚠️ **Se vuelve a suscribir con CADA lista**, y por eso va con
     * `switchMap`. La consulta lleva los ids dentro, así que una lista nueva
     * necesita una consulta nueva; encadenarlas sin cortar la anterior apilaría
     * un oyente de Firestore por cambio, que es el fallo que este repositorio
     * ya documenta.
     */
    toObservable(this.requests)
      .pipe(
        map((rs) => rs.map((r) => r.id ?? '').filter(Boolean)),
        distinctUntilChanged((a, b) => a.length === b.length && a.every((x, i) => x === b[i])),
        switchMap((ids) => this.service.watchPaidSignals(ids)),
        takeUntilDestroyed()
      )
      .subscribe({
        next: (pagadas) => this.senalesCobradas.set(pagadas),
        /*
         * ⚠️ **Un fallo aquí NO molesta a nadie.** Es un adorno de la lista:
         * si la consulta falla, lo que se pierde es la chapa, y la ficha sigue
         * diciendo la verdad porque carga su propio cobro. Un aviso rojo por
         * esto taparía los que sí importan.
         */
        error: () => this.senalesCobradas.set(new Set())
      });

    /**
     * ⚠️ **El correo de aviso lleva a `/booking-requests/:id`**, y abrir ahí la
     * lista con el filtro de siempre no serviría de nada: la ficha que se venía
     * a ver puede no estar en él —una ya convertida, por ejemplo—, y el
     * operador vería una lista donde la suya no aparece.
     *
     * Por eso se pone «todas» **solo cuando se llega con id**. Sin él manda el
     * filtro normal, que es la pregunta del día.
     */
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.filtro.set('all');
      this.abierta.set(id);
    }

    /**
     * ⚠️ **Y los campos de la ficha se rellenan AQUÍ, no al pulsarla.** Por el
     * enlace del correo nadie pulsa nada y la lista aún no ha llegado; este
     * efecto reacciona a las dos cosas —qué ficha está abierta y cuándo llegan
     * los datos— y por eso funciona por los dos caminos.
     */
    effect(() => this.cargarCamposDeLaFichaAbierta());
  }

  /**
   * ⚠️ **Se abre en «sin cerrar», no en «todas».** La pregunta del día es a
   * quién tengo que llamar; y a diferencia de la lista de reservas, aquí lo
   * recortado no se lee como «no hay más»: el filtro está a la vista con su
   * recuento al lado.
   */
  readonly visibles = computed(() => {
    const f = this.filtro();
    const todas = sortRequests(this.requests());
    if (f === 'all') return todas;
    if (f === 'open') return todas.filter((r) => r.status === 'new' || r.status === 'contacted');
    return todas.filter((r) => r.status === f);
  });

  readonly cuentaNuevas = computed(
    () => this.requests().filter((r) => r.status === 'new').length
  );

  cuentaDe(f: Filtro): number {
    if (f === 'all') return this.requests().length;
    if (f === 'open')
      return this.requests().filter((r) => r.status === 'new' || r.status === 'contacted').length;
    return this.requests().filter((r) => r.status === f).length;
  }

  readonly filtros: Filtro[] = ['open', 'new', 'contacted', 'converted', 'discarded', 'all'];

  /**
   * Abrir y cerrar la ficha. **Los campos NO se rellenan aquí** — ver
   * `cargarCamposDeLaFichaAbierta()`.
   */
  alternar(id?: string): void {
    if (!id) return;
    this.abierta.set(this.abierta() === id ? null : id);
  }

  /**
   * Rellenar la nota y el borrador del mensaje cuando la ficha abierta ESTÁ.
   *
   * ⚠️ **Esto vivía dentro de `alternar()`, y por eso el enlace del correo
   * llevaba a una ficha ROTA.** Entrando por `/booking-requests/:id` nadie
   * pulsa nada: el constructor hace `abierta.set(id)` directamente, y encima lo
   * hace **antes de que la suscripción haya emitido**, así que la solicitud
   * todavía no existe en `requests()`. Resultado: el mensaje de WhatsApp salía
   * **vacío** y la nota interna sin cargar — y entonces «Guardar nota» se
   * encendía y **borraba** la que había, con un «Nota guardada» delante.
   *
   * Lo encontró una revisión adversaria el 29 de septiembre de 2026, sobre
   * código que yo mismo había probado el día anterior: recorrí la ruta y
   * comprobé que abría la ficha correcta, pero no miré los campos de dentro.
   *
   * ⚠️ **Y solo carga al CAMBIAR de ficha, no cada vez que llegan datos.** La
   * lista escucha en vivo: sin `cargadaEn`, cualquier cambio en cualquier
   * solicitud reemitiría y pisaría lo que el operador está escribiendo en ese
   * momento.
   */
  private cargadaEn: string | null = null;

  private cargarCamposDeLaFichaAbierta(): void {
    const id = this.abierta();
    if (!id) {
      this.cargadaEn = null;
      this.notaInterna = '';
      this.mensajeWhatsapp = '';
      return;
    }
    if (this.cargadaEn === id) return;
    const r = this.requests().find((x) => x.id === id);
    // Todavía no ha llegado la lista: se vuelve a intentar en la próxima
    // emisión, que es justo lo que el enlace del correo necesita.
    if (!r) return;

    this.cargadaEn = id;
    this.notaInterna = r.internalNote ?? '';

    /*
     * ⚠️ **El estado de la señal se LEE del cobro, no de la solicitud.** La
     * solicitud solo guarda el id; si guardara además «pagada», sería la
     * segunda copia del mismo hecho y la que se queda vieja — el error que
     * `reservation.paymentSummary` ya enseñó, que responde `0` en vez de
     * fallar.
     *
     * ⚠️ **Y se escucha en vivo** (`watchPaymentById`), no se lee una vez: lo
     * que confirma este cobro es el webhook de Redsys, minutos después de que
     * el operador mande el enlace y con la pantalla abierta delante. Con un
     * `getDocs`, el operador ve «pendiente» mientras el cliente le dice por
     * teléfono que acaba de pagar. Es la regla de la casa para lo que cambia
     * desde fuera.
     */
    this.pagoSenal.set(null);
    if (r.signalPaymentId) {
      this.payments
        .watchPaymentById(r.signalPaymentId)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((p) => {
          // La ficha pudo cambiar mientras llegaba: sin esto, el cobro de una
          // solicitud se pintaría en otra.
          if (this.abierta() === id) this.pagoSenal.set(p);
        });
    }
    /**
     * ⚠️ **`brandName`, no `name`.** Aquel es «Velto Mobility», que es como la
     * empresa se presenta a un cliente; `name` es el nombre corto de la barra
     * lateral y decir «te contacto de Velto» suena a apodo interno.
     */
    this.mensajeWhatsapp = whatsappMessage(r, BRAND_CONFIG.brandName);
  }

  // --- Lo que la ficha pregunta -------------------------------------------

  // --- La señal ------------------------------------------------------------

  /**
   * Cuánta señal se pide por este alquiler.
   *
   * ⚠️ **Sale de `quoteSnapshot.gross`, el precio que se le ENSEÑÓ.** No del
   * coche ni de la tarifa de hoy: al cliente se le garantizó una cifra y la
   * señal es una parte de esa cifra. Las tarifas pueden haber cambiado desde
   * que pidió, y cobrarle una señal calculada sobre otro precio sería empezar
   * la relación discutiendo.
   *
   * ⚠️ **Y la regla es la misma que la del asistente**, que vive en
   * `payment-summary.util.ts`: dos sitios que cobran la misma señal no pueden
   * tener dos reglas.
   */
  senalPropuesta(r: BookingRequest): number {
    return suggestInitialPayment(r.quoteSnapshot?.gross ?? 0);
  }

  /** El cobro de la señal de la ficha abierta, si lo hay. Lo carga el efecto. */
  readonly pagoSenal = signal<Payment | null>(null);
  readonly cobrando = signal<string | null>(null);

  /**
   * El enlace que se le manda al cliente para pagar.
   *
   * ⚠️ **Es la ruta pública `/pay/:id`, y el id del cobro ES el secreto** —la
   * misma regla que los enlaces `/d/…` de los presupuestos—. Por eso la
   * pantalla que hay detrás devuelve lo mínimo: importe, concepto y marca, y
   * nunca el nombre del pagador.
   *
   * ⚠️ **Y el dominio sale de `BRAND_CONFIG`… no.** Sale de `location.origin`,
   * que es el único que no puede equivocarse de entorno: `brand.config.ts` se
   * compila dentro del bundle y vale lo mismo en desarrollo y en producción,
   * que es exactamente lo que hizo que la pantalla de firma enseñara el correo
   * de desarrollo a un cliente real (F-33).
   */
  enlacePago(r: BookingRequest): string {
    return paymentLink(r.signalPaymentId);
  }

  /**
   * Crea el cobro de la señal y deja su enlace listo para mandarlo.
   *
   * ⚠️ **Es un cobro LIBRE, y no puede ser otra cosa.** Aquí todavía no hay
   * reserva: hay un teléfono, un coche elegido y un precio garantizado. Un
   * `initial_payment` necesita una reserva a la que pertenecer, y además
   * `isGovernedByReservation()` impediría corregirlo desde la pantalla de
   * pagos remitiendo a una reserva que no existe — un callejón sin salida para
   * el operador.
   *
   * ⚠️ **Nace PENDIENTE, con `paidAmount: 0`.** Lo que se crea es la petición
   * de cobro, no el cobro: quien dice que el dinero entró es el webhook de
   * Redsys. Sembrarlo pagado sería escribir en los libros un dinero que nadie
   * ha visto.
   *
   * ⚠️ **Y el concepto nombra la referencia.** Ese cobro va a vivir suelto en
   * la lista de Pagos hasta que se asigne a una reserva; sin la referencia
   * dentro, dentro de una semana es un apunte de 50 € sin dueño.
   */
  async cobrarSenal(r: BookingRequest): Promise<void> {
    if (!r.id || r.signalPaymentId || this.cobrando()) return;
    const importe = this.senalPropuesta(r);
    if (importe <= 0) {
      this.notifications.error('bookingRequests.signal.noAmount');
      return;
    }

    this.cobrando.set(r.id);
    try {
      const coche = `${r.vehicleSnapshot?.brand ?? ''} ${r.vehicleSnapshot?.model ?? ''}`.trim();
      const paymentId = await this.payments.createManualPayment({
        isFreePayment: true,
        bookingRequestId: r.id,
        type: 'free_payment',
        /*
         * ⚠️ **`redsys` y no `manual_card`.** El cliente va a pagar él mismo
         * desde el enlace: `manual_card` es el datáfono del mostrador, y
         * confundirlos deja el histórico contando cobros presenciales que
         * nunca ocurrieron.
         */
        method: 'redsys',
        amount: importe,
        paidAmount: 0,
        concept: interpolate(this.translate.translate('bookingRequests.signal.concept'), {
          reference: r.reference
        }),
        payerName: r.name,
        payerPhone: r.phone,
        ...(r.email ? { payerEmail: r.email } : {}),
        vehicleId: r.vehicleId,
        notes: coche
      });
      await this.service.attachSignalPayment(r.id, paymentId);
      this.notifications.success('bookingRequests.signal.created');
    } catch {
      this.notifications.error('bookingRequests.signal.failed');
    } finally {
      this.cobrando.set(null);
    }
  }

  async copiarEnlacePago(r: BookingRequest): Promise<void> {
    const enlace = this.enlacePago(r);
    if (!enlace || !r.id) return;
    if (await copyToClipboard(enlace)) {
      this.enlaceCopiado.set(r.id);
      setTimeout(() => this.enlaceCopiado.set(null), 2000);
    }
  }

  readonly enlaceCopiado = signal<string | null>(null);

  verPago(r: BookingRequest): void {
    if (r.signalPaymentId) void this.router.navigate(['/payments', r.signalPaymentId]);
  }

  precioEnPie(r: BookingRequest): boolean {
    return priceStillGuaranteed(r);
  }

  puedeConvertir(r: BookingRequest): boolean {
    return canConvert(r);
  }

  puedeDescartar(r: BookingRequest): boolean {
    return canDiscard(r);
  }

  telefono(r: BookingRequest): string {
    return telLink(r);
  }

  /** El mismo número que el enlace, pero separado para leerlo y dictarlo. */
  telefonoLegible(r: BookingRequest): string {
    return formatPhone(r.phone);
  }

  /**
   * Si al visitante se le mandó el correo de confirmación con su presupuesto.
   *
   * ⚠️ **Aquí no hay ningún botón de reenviar: el correo es automático.** Así
   * que esto no previene un envío duplicado como el del contrato — sirve para
   * saber, antes de llamar, si el cliente ya tiene el presupuesto delante.
   * Sin sobre se lee «no consta», que para una solicitud anterior al 9 de
   * noviembre de 2026 es exactamente lo que pasa.
   */
  correoEnviado(r: BookingRequest): EmailSent {
    return emailSentOf(r.clientEmailedAt);
  }

  /**
   * El enlace lleva **lo que hay en el campo**, no el borrador.
   *
   * ⚠️ Componerlo aquí otra vez haría que el operador reescribiera el mensaje y
   * saliera el de siempre, y no se enteraría hasta verlo en el chat del
   * cliente. Ver `whatsappMessage()`.
   */
  whatsapp(r: BookingRequest): string {
    return whatsappLink(r, this.mensajeWhatsapp);
  }

  /**
   * Copiar el mensaje, que es la vía de ESCRITORIO.
   *
   * ⚠️ **El enlace `wa.me` solo sirve de verdad en el móvil**, que es donde
   * abre la aplicación con el chat puesto. En el ordenador Dorel no enlaza
   * —escribe desde WhatsApp Web—, así que sin un botón de copiar tendría que
   * seleccionar el texto a mano de un campo de varias líneas. Lo pidió el 29 de
   * septiembre de 2026.
   */
  async copiarMensaje(r: BookingRequest): Promise<void> {
    if (!r.id) return;
    const ok = await copyToClipboard(this.mensajeWhatsapp);
    if (!ok) {
      this.notifications.error('common.copyFailed');
      return;
    }
    this.mensajeCopiado.set(r.id);
    setTimeout(() => {
      if (this.mensajeCopiado() === r.id) this.mensajeCopiado.set(null);
    }, 1500);
  }

  fecha(valor: any): Date | null {
    if (!valor) return null;
    const d = toDate(valor);
    return isNaN(d.getTime()) ? null : d;
  }

  /**
   * ⚠️ **La ficha enseña la hora PROPUESTA, no la ventana guardada.** Lo
   * almacenado son días completos —las 00:00 del día de recogida y, como fin
   * **exclusivo**, la medianoche del día siguiente a la devolución— porque así
   * se cruza con las reservas, y eso no es ni una hora de entrega ni el día que
   * el cliente devuelve. Ver
   * `DEFAULT_REQUEST_HOUR`, que desde el 6 de noviembre de 2026 son las 10:00
   * —las mismas que propone el calendario del asistente— y no el mediodía.
   */
  recogidaPropuesta(r: BookingRequest): Date | null {
    return requestPickupAt(r);
  }

  devolucionPropuesta(r: BookingRequest): Date | null {
    return requestReturnAt(r);
  }

  puedeAmpliar(r: BookingRequest): boolean {
    return canExtendGuarantee(r);
  }

  /**
   * Copiar el teléfono.
   *
   * ⚠️ **Se copia el número CRUDO, no el separado.** Lo formateado es para
   * leerlo y dictarlo; lo que se pega en una agenda o en un WhatsApp tiene que
   * marcar, y `+34 699 887 766` con espacios no siempre lo hace. Es el mismo
   * reparto que entre `telLink()` y `formatPhone()`.
   */
  async copiarTelefono(r: BookingRequest): Promise<void> {
    if (!r.id) return;
    const ok = await copyToClipboard(`+${r.phone}`);
    if (!ok) {
      this.notifications.error('common.copyFailed');
      return;
    }
    // El aspa se convierte en un tic un momento: copiar no deja rastro en la
    // pantalla, y sin esto no hay forma de saber si el botón hizo algo.
    this.copiado.set(r.id);
    setTimeout(() => {
      if (this.copiado() === r.id) this.copiado.set(null);
    }, 1500);
  }

  /** ¿La nota que hay en el campo es distinta de la guardada? */
  notaCambiada(r: BookingRequest): boolean {
    return this.notaInterna.trim() !== (r.internalNote ?? '').trim();
  }

  /**
   * Qué se le enseña al operador cuando el servicio rechaza.
   *
   * ⚠️ **El servicio rechaza con una CLAVE i18n**, no con una frase, y por eso
   * se puede pintar tal cual. Sin esto, «esa solicitud ya está atendida» —el
   * caso de dos pestañas abiertas— saldría como un «No se pudo guardar el
   * cambio» genérico, que no dice qué hacer.
   */
  private avisarDe(error: unknown): void {
    const m = (error as { message?: unknown })?.message;
    const clave =
      typeof m === 'string' && m.startsWith('bookingRequests.')
        ? m
        : 'bookingRequests.errors.saveFailed';
    this.notifications.error(clave);
  }

  // --- Acciones ------------------------------------------------------------

  async contactada(r: BookingRequest): Promise<void> {
    if (!r.id) return;
    this.guardando.set(r.id);
    try {
      /**
       * ⚠️ **El campo NO se vacía después.** Aquí ponía `notaInterna = ''` y
       * eso armaba una trampa: la ficha sigue abierta —`contacted` cae en la
       * misma rama de la plantilla—, así que el operador veía el textarea en
       * blanco con su nota ya guardada en Firestore, daba por hecho que se
       * había perdido, pulsaba «Guardar nota»… y la **borraba**, porque el
       * campo vacío viaja como `deleteField()`. Con un «Nota guardada» de
       * confirmación delante.
       */
      await this.service.markContacted(r.id, this.notaInterna.trim() || undefined);
    } catch (error) {
      this.avisarDe(error);
    } finally {
      this.guardando.set(null);
    }
  }

  /**
   * Guardar la nota, y nada más.
   *
   * ⚠️ **Hasta hoy no había forma de guardarla sola.** Solo viajaba de rebote
   * con «Marcar contactada» y con «Descartar», así que una solicitud ya
   * contactada no admitía una segunda nota: se escribía, no había botón, y al
   * cerrar la ficha se perdía. Lo señaló Dorel el 29 de septiembre de 2026.
   */
  async guardarNota(r: BookingRequest): Promise<void> {
    if (!r.id || !this.notaCambiada(r)) return;
    this.guardando.set(r.id);
    try {
      await this.service.saveInternalNote(r.id, this.notaInterna);
      this.notifications.success('bookingRequests.noteSaved');
    } catch (error) {
      this.avisarDe(error);
    } finally {
      this.guardando.set(null);
    }
  }

  /**
   * Ampliar 24 h el precio garantizado.
   *
   * ⚠️ **Un botón por cada 24 h, y no un desplegable de días.** El caso es «se
   * lo está pensando, dale un día más»: pulsarlo dos veces son dos días, que es
   * lo que Dorel pidió, y el plazo que queda se ve en la línea de encima —así
   * que ampliar de más se ve al momento en vez de decidirse a ciegas.
   */
  async ampliar(r: BookingRequest): Promise<void> {
    if (!r.id || !canExtendGuarantee(r)) return;
    const hasta = extendedGuaranteeUntil(this.fecha(r.priceGuaranteedUntil), 24);
    this.guardando.set(r.id);
    try {
      await this.service.extendPriceGuarantee(r.id, hasta);
      this.notifications.success('bookingRequests.extended');
    } catch (error) {
      this.avisarDe(error);
    } finally {
      this.guardando.set(null);
    }
  }

  async descartar(r: BookingRequest): Promise<void> {
    if (!r.id || !canDiscard(r)) return;
    const ok = await this.confirm.ask({
      title: 'bookingRequests.discard.title',
      message: 'bookingRequests.discard.message'
    });
    if (!ok) return;
    this.guardando.set(r.id);
    try {
      // El campo no se vacía, por lo mismo que en `contactada()`.
      await this.service.discard(r.id, this.notaInterna.trim() || undefined);
    } catch (error) {
      this.avisarDe(error);
    } finally {
      this.guardando.set(null);
    }
  }

  /**
   * Convertir en reserva.
   *
   * ⚠️ **Lleva los datos al asistente por la URL; NO crea la reserva aquí.**
   * Crear una reserva es una sola escritura con sus filas de cobro, sus
   * comprobaciones de disponibilidad y su cliente — todo eso vive en el
   * asistente, y duplicarlo sería una segunda forma de crear alquileres. Lo que
   * esto hace es ahorrarle al operador teclear lo que el cliente ya eligió.
   */
  convertir(r: BookingRequest): void {
    if (!r.id || !canConvert(r)) return;
    /**
     * ⚠️ **Las horas son las PROPUESTAS, no las de la ventana guardada.** Aquí
     * se pasaba `pickupDate` y `returnDate` tal cual, o sea una recogida de
     * madrugada que nadie había pactado y —porque el fin de esa ventana es
     * **exclusivo**— una devolución **un día más tarde** de la pedida: cuatro
     * días de alquiler donde se pidieron tres. Ver `DEFAULT_REQUEST_HOUR`.
     */
    const desde = requestPickupAt(r);
    const hasta = requestReturnAt(r);
    const iso = (d: Date | null) => {
      if (!d) return '';
      const p = (n: number) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
    };
    void this.router.navigate(['/reservations', 'new'], {
      queryParams: {
        fromRequest: r.id,
        /** La referencia, para que el asistente pueda decir de dónde viene. */
        requestRef: r.reference,
        vehicleId: r.vehicleId,
        pickup: iso(desde),
        return: iso(hasta),
        clientName: r.name,
        clientPhone: r.phone,
        /**
         * ⚠️ **El precio que se le PROMETIÓ, para que el asistente no pida
         * más.** La web redondea el total a la baja hasta `,95` y el asistente
         * recalcula desde la curva al céntimo: medido el 8 de octubre de 2026,
         * la web prometía 1.030,95 € por un Kadjar de 31 días y la reserva
         * nacía pidiendo 1.031,52 €. Viaja el **neto**, que es el campo que el
         * asistente edita; allí se usa como techo y no como tarifa, porque un
         * cliente con descuento de fidelidad puede salir más barato. Ver
         * `promisedPriceCeiling()`.
         *
         * ⚠️ **Y viaja también el BRUTO, que es la cifra que el cliente vio de
         * verdad.** El neto guardado es una reconstrucción —`publicPrice()`
         * divide el bruto ya terminado en `,95` y redondea al céntimo más
         * cercano—, así que puede quedar un céntimo por encima: el Peugeot 3008
         * a 31 días se promete en 1.480,95 € y el neto guardado devuelve
         * 1.480,96 €. El asistente deriva el techo del bruto con
         * `netForPromisedGross()`; el neto se queda como respaldo para las
         * solicitudes que no traigan bruto.
         */
        ...((r.quoteSnapshot?.net ?? 0) > 0 ? { quotedNet: r.quoteSnapshot.net } : {}),
        ...((r.quoteSnapshot?.gross ?? 0) > 0 ? { quotedGross: r.quoteSnapshot.gross } : {}),
        /**
         * ⚠️ **El lugar que pidió, para que no haya que volver a leerlo.** Es
         * el campo que más se olvida al teclear una reserva a partir de una
         * llamada, y el que decide si hay que mover una furgoneta. Va vacío
         * cuando la solicitud no lo trae —las anteriores al 2 de octubre de
         * 2026—, y entonces el asistente usa su valor por defecto.
         */
        ...(r.pickupPlace ? { pickupPlace: r.pickupPlace } : {}),
        /**
         * ⚠️ **La señal ya cobrada, para que la reserva NO la vuelva a pedir.**
         * Este campo se escribía desde el 2 de octubre de 2026 y **no lo leía
         * nadie**: comprobado con grep sobre `src/` y `functions/` el 18 de
         * octubre. Así que la secuencia normal del negocio terminaba mal —se
         * cobraban 50 €, se convertía, y `buildInitialPaymentRows()` sembraba
         * una fila nueva pidiendo otros 50—. La reserva decía deber un dinero
         * que ya estaba en el banco y el cobro de verdad se quedaba suelto en
         * Pagos, sin dueño.
         *
         * ⚠️ **Viaja esté pagado o no.** Lo que hay que evitar es la fila
         * duplicada, y eso pasa igual con un cobro pendiente: el operador manda
         * el enlace, el cliente tarda, y mientras tanto la conversión crearía
         * la segunda petición del mismo dinero. Quien decide si se puede
         * adoptar es `canAdoptSignalPayment()`, no esto.
         */
        ...(r.signalPaymentId ? { signalPaymentId: r.signalPaymentId } : {})
      }
    });
  }

  abrirReserva(r: BookingRequest): void {
    if (r.reservationId) void this.router.navigate(['/reservations', r.reservationId]);
  }
}
