import { DatePickerDirective } from '@shared/directives/date-picker.directive';
import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { first } from 'rxjs/operators';
// ⚠️ `firstValueFrom` + `first()`: aquél resuelve con la primera emisión y no
// cuelga, pero deja el oyente abierto — `first()` lo cierra. Ver la nota de
// `watch…`/`get…` en CLAUDE.md.
import { firstValueFrom } from 'rxjs';
import { NotificationService } from '@core/notifications/notification.service';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { BookingRequestService } from '@features/booking-requests/services/booking-request.service';
import { Client, QuickClientData } from '@shared/models/client.model';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import {
  calculateCalendarDays,
  getDefaultPickupDateTime,
  getDefaultReturnDateTime,
  parseDateTimeInput,
  toDateString,
  toDateTimeInput,
} from '@shared/utils/reservation-date.util';
import {
  addVat,
  deliveryFeeBreakdown,
  DeliveryFeeBreakdown,
  resolveRentalPrice,
  RentalPriceBreakdown,
  VatBreakdown
} from '@shared/utils/pricing.util';
import { isDepositWaived, needsWaivedReason } from '@shared/utils/deposit.util';
import { netForPromisedGross, promisedPriceCeiling } from '@shared/utils/booking-request.util';
import { interpolate } from '@shared/utils/i18n-params.util';
import { TranslateService } from '@core/i18n/translate.service';
import { SettingsService } from '@features/settings/services/settings.service';
import { FieldProblems, hasProblems } from '@shared/utils/form-problems.util';
import { FormErrorComponent } from '@shared/components/form-error/form-error.component';
import { capitalizeWords, toReference, transformInput } from '@shared/utils/text-case.util';
import { roundMoney, suggestInitialPayment } from '@shared/utils/payment-summary.util';
import { PaymentService } from '@features/payments/services/payment.service';
import {
  adoptedSignalIsPaid,
  canAdoptSignalPayment,
  netPaidOf,
  type AdoptableSignal
} from '@shared/utils/signal-adoption.util';
import {
  canCreateReservationForClient,
  clientTrustWarning as trustWarningOf
} from '@shared/utils/reservation-workflow.util';
import { APP_DEFAULTS } from '@shared/constants/app.constants';
import { ClientService } from '@features/clients/services/client.service';
import { VehicleService } from '@features/vehicles/services/vehicle.service';
import { Vehicle } from '@shared/models/vehicle.model';
import { Reservation } from '@shared/models/reservation.model';
import { AvailabilityCalendarComponent } from '@shared/components/availability-calendar/availability-calendar.component';
import {
  DateRange,
  PICKUP_HOUR,
  RETURN_HOUR,
  asDateTimeInput
} from '@shared/utils/availability-calendar.util';
import { ReservationService, VehicleAvailabilityResult } from '@features/reservations/services/reservation.service';
import { ReservationDocumentService } from '@features/reservations/services/reservation-document.service';
import { PermissionsService } from '@core/auth/permissions.service';
import { ClearInputDirective } from '@shared/directives/clear-input.directive';
import { FUEL_TYPE_LABELS, TRANSMISSION_LABELS } from '@shared/models/vehicle.model';
import {
  ReservationDraft,
  ReservationDraftComponent
} from '@features/reservations/components/reservation-draft/reservation-draft.component';

type Step = 'dates' | 'vehicle' | 'client' | 'summary';

@Component({
  selector: 'app-reservation-create',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    FormErrorComponent,
    DatePickerDirective,
    ClearInputDirective,
    AvailabilityCalendarComponent,
    ReservationDraftComponent
  ],
  templateUrl: './reservation-create.component.html',
  styleUrl: './reservation-create.component.scss',
})
export class ReservationCreateComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private bookingRequests = inject(BookingRequestService);
  private payments = inject(PaymentService);
  private destroyRef = inject(DestroyRef);
  private notifications = inject(NotificationService);
  private reservationService = inject(ReservationService);
  private clientService = inject(ClientService);
  private vehicleService = inject(VehicleService);
  private documentService = inject(ReservationDocumentService);
  private settingsService = inject(SettingsService);
  private translateService = inject(TranslateService);
  /** Público: la plantilla pregunta si se puede tocar el precio. */
  permissions = inject(PermissionsService);

  // Current step
  /**
   * La solicitud de la web de la que viene esta reserva, si viene de una.
   *
   * ⚠️ Se guarda para marcarla **convertida** al crearla: sin esto la solicitud
   * se quedaba en «sin contestar» para siempre, el filtro «Convertidas» no se
   * alcanzaba nunca y la misma solicitud se podía convertir dos veces.
   */
  private fromRequestId: string | null = null;

  /**
   * La referencia de esa solicitud, para poder decirlo en pantalla.
   *
   * ⚠️ **Un asistente que se abre en el paso 3 sin explicar por qué es peor que
   * uno que se abre en el 1.** Al saltar directo al cliente, los pasos de
   * fechas y coche salen en verde y **vacíos**: el operador ve «Nueva reserva»
   * a medio hacer sin una sola pista de qué reserva es. Y es justo lo que Dorel
   * pedía evitar cuando dijo «no me acuerdo qué coche era» — llevarle al paso
   * del cliente sin enseñarle el coche resuelve media petición.
   */
  fromRequestRef = '';

  currentStep: Step = 'dates';
  steps: Step[] = ['dates', 'vehicle', 'client', 'summary'];

  // Loading states
  loading = false;
  searching = false;
  saving = false;

  /**
   * Cuándo se recoge y cuándo se devuelve, **fecha y hora en un solo campo**.
   *
   * ⚠️ **Eran cuatro campos —dos fechas y dos horas— y ahora son dos.** Lo pidió
   * Dorel el 24 de septiembre de 2026 al ver que la edición de reserva ya usaba
   * un `datetime-local` y era mejor: una recogida es **un instante**, no una
   * fecha y aparte una hora, y partirla en dos controles obliga a abrir dos
   * selectores y a que alguien los cuadre. Era además el único sitio de la
   * aplicación con un `input[type=time]`; con esto ya no queda ninguno.
   *
   * ⚠️ **Lo que llega a Firestore no cambia nada.** Estos dos campos son lo que
   * se pinta —cadenas `yyyy-MM-ddTHH:mm`, que es lo que exige el control—; lo
   * que se guarda sigue saliendo de `pickupDateTime` y `returnDateTime`, que
   * siguen devolviendo un `Date` y pasando por `toTimestamp()`. Es el mismo
   * reparto que ya hay entre `netPriceInput` y `netPrice` en este fichero.
   */
  pickupDateTimeInput = toDateTimeInput(getDefaultPickupDateTime());
  returnDateTimeInput = toDateTimeInput(getDefaultReturnDateTime());

  /**
   * Dónde se entrega y dónde se devuelve.
   *
   * Nacen **escritos**: casi todas las reservas salen y vuelven a la oficina,
   * y el operador solo los toca cuando no es así —para eso tienen el aspa—.
   *
   * ⚠️ **Los dos con la MISMA cadena, y eso no es pereza.** En cuanto se
   * teclea la primera letra en la recogida, la devolución se sobrescribe con
   * lo tecleado mientras nadie la haya tocado (ver `onPickupLocationChange`).
   * Con dos textos por defecto distintos, el de la devolución duraría hasta la
   * primera pulsación y desaparecería sin que nadie lo hubiera decidido.
   *
   * ⚠️ **El defecto se pone UNA vez, aquí, y no al leer.** Resolverlo en un
   * getter —«si está vacío, devuelve el de por defecto»— haría que vaciar el
   * campo lo repusiera solo: exactamente el fallo que la fianza tenía tres
   * campos más abajo.
   */
  pickupLocation = APP_DEFAULTS.DEFAULT_RENTAL_LOCATION;
  returnLocation = APP_DEFAULTS.DEFAULT_RENTAL_LOCATION;

  // Availability results
  availabilityResults: VehicleAvailabilityResult[] = [];
  selectedVehicle: VehicleAvailabilityResult | null = null;

  // Client
  clientSearchTerm = '';
  searchResults: Client[] = [];
  recentClients: Client[] = [];
  loadingRecentClients = false;
  selectedClient: Client | null = null;
  showQuickClientForm = false;

  // Quick client form
  quickClient: QuickClientData = {
    fullName: '',
    phone: '',
    email: '',
    documentNumber: '',
  };

  /**
   * Price agreed with the customer, overriding the tariff calculation.
   * `null` means "use the calculation".
   */
  finalPriceOverride: number | null = null;

  /**
   * El operador ha vaciado el campo del precio.
   *
   * Solo gobierna lo que se **pinta**: el precio sigue siendo el de tarifa
   * mientras no se teclee otro. Ver `netPriceInput()`.
   */
  priceCleared = false;

  /**
   * Lo que la web le prometió a este cliente, **sin IVA**. 0 cuando no viene de
   * una solicitud.
   *
   * ⚠️ **Es un techo, no una tarifa**, y la regla vive en
   * `promisedPriceCeiling()`. Aquí solo se guarda y se aplica.
   *
   * ⚠️ **Y caduca al cambiar de coche o de fechas.** La web cotizó ESE coche
   * para ESOS días: con otros, la cifra prometida no dice nada y dejarla puesta
   * acordaría a mano un precio que nadie pactó. Lo limpian los mismos sitios
   * que ya invalidan un precio acordado.
   */
  /**
   * «Crear reserva» desde la ficha de un coche.
   *
   * ⚠️ **Es la MISMA entrada que la conversión de una solicitud**, con un
   * parámetro menos: allí llegan coche y fechas y el asistente salta al paso
   * del cliente; aquí llega solo el coche y se queda en el de fechas, porque es
   * lo único que falta por decidir. Lo pidió Dorel el 5 de noviembre de 2026:
   * «si alguien me pide alquilar este coche… ver el calendario de
   * disponibilidad y seguir el curso de nueva reserva hasta el final».
   *
   * ⚠️ **No es un flujo nuevo.** El coche se fija, se eligen las fechas y a
   * partir de ahí el asistente es exactamente el de siempre — incluida la
   * comprobación de disponibilidad, que es la que de verdad decide. Duplicar la
   * creación de reservas por un atajo de pantalla sería una segunda forma de
   * crear alquileres, que es justo lo que «Convertir en reserva» evitó.
   */
  lockedVehicleId: string | null = null;
  vehiculoFijado: Vehicle | null = null;
  reservasDelCoche: Reservation[] = [];
  cargandoCalendario = false;

  private promisedNetUrl = 0;

  /**
   * El BRUTO prometido: la cifra que el cliente leyó en la página.
   *
   * ⚠️ **Es la autoridad, y el neto solo el respaldo.** El neto guardado en
   * `quoteSnapshot` es una reconstrucción que puede quedar un céntimo por
   * encima del total anunciado; el bruto es literalmente lo que se le enseñó.
   * Ver `netForPromisedGross()`.
   */
  private promisedGross = 0;

  /**
   * El techo en neto, derivado del bruto con el IVA de hoy.
   *
   * ⚠️ **Derivado y no guardado**, porque depende del tipo: con la casilla «sin
   * IVA» marcada, el mismo total prometido significa otro neto. `vatRate` es un
   * getter sobre la señal de Ajustes, así que esto se recalcula solo.
   */
  private get promisedNet(): number {
    return netForPromisedGross(this.promisedGross, this.vatRate) ?? this.promisedNetUrl;
  }

  /**
   * Deposit agreed with the customer. `null` means "use the vehicle's
   * default". 0 is a real answer: regular customers are often not asked for a
   * deposit, and then `depositWaivedReason` becomes mandatory.
   */
  depositOverride: number | null = null;

  /**
   * El operador ha vaciado el campo de fianza.
   *
   * ⚠️ **No se puede decir con `depositOverride` solo.** Ahí `null` ya
   * significa «no lo ha tocado, manda el defecto del coche», y vaciar es lo
   * contrario: es tocarlo para decir que no se pide nada. Sin esta bandera las
   * dos cosas son el mismo valor, y el campo se repone solo al borrarlo. Ver
   * `onDepositChange()`.
   */
  depositCleared = false;
  depositWaivedReason = '';

  // Notes
  notes = '';

  // Validation
  dateError = '';

  // Quote (N-1). Nothing here is persisted: the URL points at a PDF in
  // Storage, and no reservation exists until "Crear reserva" is pressed.
  generatingQuote = false;
  quoteUrl = '';
  quoteStorageUrl = '';
  quoteError = '';
  quoteCopied = false;
  private quoteCopiedTimer: any;

  ngOnInit(): void {
    // Preloaded so the client step opens with something to click on: most
    // bookings are for someone who rented recently.
    this.loadRecentClients();
    // Los ajustes deciden la fianza propuesta y el tipo de IVA de la reserva
    // nueva. Se piden aquí, al abrir el asistente, para que ya estén cuando el
    // operador llegue al resumen. Si fallan, rigen los valores del código.
    void this.settingsService.load();
    void this.precargarDesdeSolicitud();
  }

  /**
   * Venir de una solicitud de la web con todo puesto.
   *
   * ⚠️ **Estos parámetros se mandaban y NO los leía nadie.** «Convertir en
   * reserva» navegaba aquí con el coche, las fechas y el cliente en la URL, y
   * el asistente los ignoraba por completo: se abría en el paso 1 en blanco. Lo
   * contó Dorel el 29 de septiembre de 2026 con la frase que lo resume —«no me
   * acuerdo qué coche era»—, y es el patrón de fallo de siempre: el código
   * estaba escrito y nadie había recorrido el flujo hasta el final.
   *
   * ⚠️ **Se para en el paso del CLIENTE**, que es lo único que la solicitud no
   * trae: la web pide un nombre y un teléfono, no una ficha con su DNI. Las
   * fechas y el coche ya están decididos, así que hacérselos elegir otra vez es
   * pedirle que recuerde algo que la aplicación ya sabe.
   */
  private async precargarDesdeSolicitud(): Promise<void> {
    const q = this.route.snapshot.queryParamMap;
    const vehicleId = q.get('vehicleId');
    const pickup = q.get('pickup');
    const devolucion = q.get('return');

    /**
     * ⚠️ **Con coche pero SIN fechas, se viene de la ficha del coche.** Es la
     * otra entrada por la URL, y se separa aquí arriba a propósito: lo que
     * cambia es solo en qué paso se para, porque lo que falta por decidir es
     * distinto. Con fechas, el asistente salta al cliente; sin ellas, se queda
     * en el calendario de ESE coche.
     */
    if (vehicleId && (!pickup || !devolucion)) {
      await this.fijarCoche(vehicleId);
      return;
    }

    if (!vehicleId || !pickup || !devolucion) return;

    this.fromRequestId = q.get('fromRequest');
    this.fromRequestRef = q.get('requestRef') ?? '';
    this.pickupDateTimeInput = pickup;
    this.returnDateTimeInput = devolucion;

    /**
     * ⚠️ **La señal ya cobrada de la solicitud.** Sin esto, convertir una
     * solicitud cuya señal ya se cobró creaba una fila nueva pidiendo ese mismo
     * dinero otra vez — fallo vivo desde el 2 de octubre de 2026, porque
     * `signalPaymentId` se escribía y no lo leía nadie aquí.
     *
     * Se carga para poder **decirlo en pantalla**: el operador tiene que ver
     * que esa señal ya está cobrada antes de crear la reserva, no enterarse
     * después mirando los pagos.
     */
    const señal = q.get('signalPaymentId');
    if (señal && this.fromRequestId) this.cargarSenalCobrada(señal, this.fromRequestId);

    /**
     * ⚠️ **El alta rápida nace escrita, y el buscador NO.** Lo que la web trae
     * es un nombre tecleado por un desconocido, no una ficha: puede haber un
     * cliente que ya exista con ese teléfono y puede no haberlo. Rellenando el
     * buscador se le daría por bueno el primero que se parezca; rellenando el
     * alta, el operador busca como siempre y, si no está, lo da de alta sin
     * teclear nada.
     */
    this.quickClient.fullName = q.get('clientName') ?? '';
    this.quickClient.phone = q.get('clientPhone') ? `+${q.get('clientPhone')}` : '';

    /**
     * ⚠️ **El lugar que pidió en la web, puesto como lugar de recogida.** Es
     * el campo que más fácil se olvida al convertir y el que decide si hay que
     * mover una furgoneta — y además se **imprime** en el presupuesto, el
     * justificante y el contrato, así que dejarlo en el valor por defecto
     * manda al cliente a una dirección que él no eligió.
     *
     * ⚠️ **Solo la recogida, no la devolución.** Son dos trayectos que se
     * pactan por separado —hay quien pide que se lo lleven y devuelve en
     * oficina—, y la web solo pregunta por uno: rellenar los dos con lo mismo
     * sería inventarse la mitad.
     *
     * ⚠️ **Y no toca `deliveryPickupFee`.** El suplemento lo teclea el
     * operador: la web no cobra nada y el catálogo de zonas es una promesa
     * comercial, no una tarifa que esta pantalla pueda aplicar sola.
     */
    const lugar = q.get('pickupPlace');
    if (lugar) this.pickupLocation = lugar;

    await this.searchAvailability();

    const elegido = this.availabilityResults.find((v) => v.vehicleId === vehicleId);
    /**
     * ⚠️ **Si el coche ya no está libre, NO se sigue adelante.** Entre que el
     * cliente pidió que le llamaran y el operador convierte pueden pasar días:
     * saltar al paso del cliente con otro coche —o sin ninguno— haría que la
     * reserva saliera del que estuviera seleccionado. Se queda en la lista, con
     * su motivo al lado como cualquier otra búsqueda, y el operador decide.
     */
    if (!elegido?.available) {
      this.notifications.error('reservations.fromRequest.vehicleGone');
      return;
    }
    this.selectVehicle(elegido);

    /**
     * ⚠️ **El precio que se le prometió, DESPUÉS de elegir el coche.**
     * `selectVehicle()` invalida el techo —es lo que tiene que hacer cuando el
     * operador cambia de coche—, así que puesto antes se borraría aquí mismo.
     *
     * ⚠️ **Y se aplica aunque todavía no haya cliente.** El descuento de
     * fidelidad puede bajar la tarifa por debajo del techo y entonces el techo
     * se retira solo, pero eso lo decide `aplicarPrecioPrometido()` cada vez:
     * esperar al cliente dejaría el paso del precio enseñando una cifra mayor
     * que la prometida, que es justo lo que el operador va a citar por
     * teléfono.
     */
    const prometido = Number(q.get('quotedNet'));
    this.promisedNetUrl = isFinite(prometido) && prometido > 0 ? prometido : 0;
    const prometidoBruto = Number(q.get('quotedGross'));
    this.promisedGross = isFinite(prometidoBruto) && prometidoBruto > 0 ? prometidoBruto : 0;
    this.aplicarPrecioPrometido();
  }

  /**
   * Pone como precio acordado el que la web prometió, si la tarifa pide más.
   *
   * ⚠️ **No fuerza nada cuando la tarifa ya cumple**: ver
   * `promisedPriceCeiling()`. Marcar «precio pactado» sin que nadie pactara
   * imprimiría una línea de ajuste en el contrato.
   */
  /**
   * Fija el coche y carga su calendario.
   *
   * ⚠️ **Las reservas del coche se leen UNA vez, no se escuchan.** El
   * calendario sirve para elegir unas fechas en los próximos segundos, y quien
   * decide de verdad si se puede es `searchAvailability()`, que vuelve a
   * cruzarlas justo antes de seguir. Un oyente vivo aquí sería un `watch…` por
   * cada vez que se abre el asistente para no cambiar nada de lo que se ve.
   *
   * ⚠️ **Si el coche no se puede cargar, NO se bloquea el asistente**: se
   * avisa y se sigue como una reserva normal, eligiendo coche en su paso. Dejar
   * la pantalla muerta por un id malo en la URL sería peor que el fallo.
   */
  private async fijarCoche(vehicleId: string): Promise<void> {
    this.lockedVehicleId = vehicleId;
    this.cargandoCalendario = true;
    try {
      const coche = await firstValueFrom(
        this.vehicleService.getVehicleById(vehicleId).pipe(first())
      );
      if (!coche) {
        this.lockedVehicleId = null;
        this.notifications.error('reservations.forVehicle.lockedGone');
        return;
      }
      this.vehiculoFijado = coche;
      this.reservasDelCoche = await firstValueFrom(
        this.reservationService.getReservationsByVehicle(vehicleId).pipe(first())
      );
    } catch {
      this.lockedVehicleId = null;
      this.vehiculoFijado = null;
      this.notifications.error('reservations.availability.searchFailed');
    } finally {
      this.cargandoCalendario = false;
    }
  }

  /**
   * El operador cerró un rango en el calendario.
   *
   * ⚠️ **Rellena los campos y NO busca solo.** El calendario elige días y la
   * hora la pone `PICKUP_HOUR`, que es una suposición: el operador casi siempre
   * tiene que corregirla con lo que se habló por teléfono. Buscando aquí, la
   * disponibilidad se comprobaría contra una hora inventada y el paso siguiente
   * se daría por hecho antes de que nadie mirara.
   */
  onCalendarRange(rango: DateRange): void {
    if (!rango.desde || !rango.hasta) return;
    this.onPickupDateTimeChange(asDateTimeInput(rango.desde, PICKUP_HOUR));
    this.onReturnDateTimeChange(asDateTimeInput(rango.hasta, RETURN_HOUR));
  }

  /** Soltar el coche fijado y elegir en la lista, como una reserva normal. */
  soltarCoche(): void {
    this.lockedVehicleId = null;
    this.vehiculoFijado = null;
    this.reservasDelCoche = [];
  }

  private aplicarPrecioPrometido(): void {
    const techo = promisedPriceCeiling(this.promisedNet, this.calculatedFinalPrice);
    if (techo === null) return;
    this.finalPriceOverride = techo;
    this.priceCleared = false;
  }

  /** Lo prometido deja de valer: otro coche u otras fechas. Las DOS cifras. */
  private olvidarPrecioPrometido(): void {
    this.promisedGross = 0;
    this.promisedNetUrl = 0;
  }

  private loadRecentClients(): void {
    this.loadingRecentClients = true;
    this.clientService.getRecentClients(10).subscribe({
      next: (clients) => {
        this.recentClients = clients;
        this.loadingRecentClients = false;
      },
      error: (error) => {
        console.error('Error loading recent clients:', error);
        this.loadingRecentClients = false;
      }
    });
  }

  /**
   * What the client step lists: search results while the operator is typing,
   * the ten most recent clients otherwise.
   */
  get clientOptions(): Client[] {
    return this.isSearchingClients ? this.searchResults : this.recentClients;
  }

  /** True once the search term is long enough for `searchClients()` to run. */
  get isSearchingClients(): boolean {
    return this.clientSearchTerm.trim().length >= 2;
  }

  getStepIndex(step: Step): number {
    return this.steps.indexOf(step) + 1;
  }

  isStepComplete(step: Step): boolean {
    switch (step) {
      case 'dates':
        return this.availabilityResults.length > 0;
      case 'vehicle':
        return this.selectedVehicle !== null;
      case 'client':
        return this.selectedClient !== null;
      case 'summary':
        // Nunca «completo». Devolvía `true` siempre, así que el cuarto paso
        // nacía con el check verde desde que se abría el asistente, sin haber
        // creado nada. Lo que completa el resumen es crear la reserva, y en ese
        // momento se navega fuera: aquí el check no puede significar nada.
        return false;
      default:
        return false;
    }
  }

  goToStep(step: Step): void {
    // Can always go back, can only go forward if previous step is complete
    const currentIndex = this.steps.indexOf(this.currentStep);
    const targetIndex = this.steps.indexOf(step);

    if (targetIndex <= currentIndex) {
      this.currentStep = step;
    } else if (this.isStepComplete(this.steps[targetIndex - 1])) {
      this.currentStep = step;
    }
  }

  async searchAvailability(): Promise<void> {
    // Validate dates
    const pickupDateTime = this.pickupDateTime;
    const returnDateTime = this.returnDateTime;

    /**
     * ⚠️ **Una fecha VACÍA no la paraba nadie, y no se para sola.**
     * `parseDateTimeInput('')` devuelve `new Date(NaN)` a propósito, pero
     * **toda comparación con `NaN` es falsa**: el guard de abajo
     * —`returnDateTime <= pickupDateTime`— la dejaba pasar, y el del servicio
     * —`if (totalDays <= 0) throw`— también, porque `calculateCalendarDays()`
     * ya había devuelto `NaN`. El asistente seguía hasta el resumen, que se
     * quedaba a medio dibujar con «NaN días · 0,00 €», sin desglose y **sin
     * botón de crear**: un callejón sin salida que no explica nada.
     *
     * Era raro hasta el 24 de septiembre de 2026 —había que seleccionar y
     * borrar a mano—, y dejó de serlo el mismo día: el panel de fechas propio
     * pasó a mandar también en el móvil y trae un botón «Borrar», así que
     * vaciar una fecha es ahora un gesto de un toque.
     *
     * De propina, con la devolución en `NaN` el bloqueo por papeles se
     * **invierte**: en `papelCaducado()` la comparación
     * `startOfDay(dueDate) >= devolucion` también es falsa, así que toda ITV o
     * seguro con fecha abierta pasaría a bloquear el coche.
     */
    this.datesSubmitted = true;
    if (hasProblems(this.dateProblems)) {
      // El detalle lo pinta `<app-form-error>` bajo cada campo, que además dice
      // CUÁL de las dos falta. El aviso de arriba se queda para lo que no es de
      // un campo concreto, como un fallo de la búsqueda.
      this.dateError = '';
      return;
    }

    this.dateError = '';
    this.searching = true;
    this.selectedVehicle = null;
    this.selectedClient = null;
    // New dates mean a new calculation; an agreed price for the old one no
    // longer applies.
    this.resetFinalPrice();

    try {
      this.availabilityResults = await this.reservationService.searchAvailability(
        pickupDateTime,
        returnDateTime,
      );

      /**
       * ⚠️ **Con el coche fijado se salta su paso, pero NO su comprobación.**
       * Quien dice si está libre esas fechas sigue siendo `searchAvailability()`:
       * el calendario solo pinta las reservas que bloquean, y entre medias
       * están la ITV, el seguro y el estado del coche, que él sí mira.
       *
       * ⚠️ **Y si no está disponible se queda en la lista con su motivo al
       * lado**, igual que al convertir una solicitud. Saltar al cliente con
       * otro coche haría que la reserva saliera del que estuviera seleccionado.
       */
      if (this.lockedVehicleId) {
        const elegido = this.availabilityResults.find(
          (v) => v.vehicleId === this.lockedVehicleId
        );
        if (elegido?.available) {
          this.selectVehicle(elegido);
          return;
        }
        this.notifications.error('reservations.forVehicle.lockedGone');
      }

      this.currentStep = 'vehicle';
    } catch {
      // ⚠️ Estaba en español duro, y la plantilla ya lo pasa por el pipe: un
      // operador rumano leía castellano justo cuando algo falla, y encima el
      // texto no se podía traducir aunque se quisiera.
      this.dateError = 'reservations.availability.searchFailed';
    } finally {
      this.searching = false;
    }
  }

  selectVehicle(result: VehicleAvailabilityResult): void {
    if (!result.available) return;
    if (this.selectedVehicle?.vehicleId !== result.vehicleId) {
      this.resetFinalPrice();
      // La web cotizó otro coche: lo prometido ya no dice nada de este.
      this.olvidarPrecioPrometido();
    }
    this.selectedVehicle = result;
    this.currentStep = 'client';
  }

  searchClients(): void {
    if (!this.isSearchingClients) {
      this.searchResults = [];
      return;
    }

    this.clientService.searchClients(this.clientSearchTerm).subscribe((clients) => {
      this.searchResults = clients;
    });
  }

  /**
   * El paso del cliente tiene DOS salidas —elegirlo del buscador y darlo de
   * alta con el formulario rápido— y las dos tienen que dejar el precio igual.
   *
   * ⚠️ **Por eso están aquí dentro y no copiadas en cada una.** El alta rápida
   * hacía reset → asignar → resumen y **se dejaba
   * `aplicarPrecioPrometido()`**, así que convertir una solicitud de la web
   * perdía el techo prometido y la reserva nacía pidiendo hasta 0,99 € más de
   * lo que el cliente había leído en la página. Y no es la vía rara: es la
   * diseñada para una pre-reserva, donde `precargarDesdeSolicitud()` rellena a
   * propósito el nombre y el teléfono del alta rápida porque quien escribe por
   * la web todavía no tiene ficha.
   */
  private tomarCliente(client: Client): void {
    // A different client can carry a different loyalty discount, which moves
    // the calculated price. An agreed price measured against the previous
    // baseline no longer means what the operator intended.
    if (this.selectedClient?.id !== client.id) {
      this.resetFinalPrice();
    }
    this.selectedClient = client;
    /**
     * ⚠️ **El techo de la web sobrevive al cambio de cliente**, al revés que un
     * precio acordado. Aquél se pactó contra una base que el descuento acaba de
     * mover; éste es una cifra que ya se le dijo al cliente y que no depende de
     * quién sea — la web cotiza sin saberlo. Y si el descuento deja la tarifa
     * por debajo, el techo se retira solo: la llamada va después de
     * `resetFinalPrice()` precisamente para medirse contra la base nueva.
     */
    this.aplicarPrecioPrometido();
    this.currentStep = 'summary';
  }

  selectClient(client: Client): void {
    this.tomarCliente(client);
    this.searchResults = [];
    this.clientSearchTerm = '';
  }

  toggleQuickClientForm(): void {
    this.showQuickClientForm = !this.showQuickClientForm;
    if (this.showQuickClientForm) {
      this.searchResults = [];
    }
  }

  /** Si ya se ha pulsado «Buscar disponibilidad». */
  datesSubmitted = false;

  /**
   * Lo que impide buscar: campo → clave de i18n.
   *
   * ⚠️ **Sin fecha no hay alquiler, y hasta ahora no había nada que lo dijera.**
   * Vaciar un campo dejaba pasar el asistente entero: `parseDateTimeInput('')`
   * devuelve `new Date(NaN)` y **toda comparación con `NaN` es falsa**, así que
   * ni el guard de la pantalla ni el del servicio la paraban. Se llegaba al
   * resumen con «NaN días», sin desglose y sin botón de crear — un callejón sin
   * salida que no explicaba nada.
   *
   * Sigue el patrón del resto de la aplicación, que es el que Dorel pidió: el
   * botón **no** se apaga por un dato que falte —eso deja al operador pulsando
   * sin que pase nada—, se pulsa, se marca el campo en rojo y se explica debajo.
   * El `required` del HTML va además en los dos campos, para que el navegador y
   * Angular sepan que lo son.
   */
  get dateProblems(): FieldProblems {
    const problems: FieldProblems = {};
    if (!this.pickupDateTimeInput || isNaN(this.pickupDateTime.getTime())) {
      problems['pickupDateTime'] = 'reservations.messages.pickupDateRequired';
    }
    if (!this.returnDateTimeInput || isNaN(this.returnDateTime.getTime())) {
      problems['returnDateTime'] = 'reservations.messages.returnDateRequired';
    } else if (
      !problems['pickupDateTime'] &&
      this.returnDateTime <= this.pickupDateTime
    ) {
      problems['returnDateTime'] = 'reservations.messages.invalidDates';
    }
    return problems;
  }

  /** Si ya se ha intentado crear el cliente rápido. */
  quickClientSubmitted = false;

  /** Lo que impide crearlo: campo → clave de i18n. */
  get quickClientProblems(): FieldProblems {
    const problems: FieldProblems = {};
    if (!this.quickClient.fullName?.trim()) {
      problems['fullName'] = 'reservations.errors.clientNameRequired';
    }
    return problems;
  }

  async createQuickClient(): Promise<void> {
    // El botón ya no se deshabilita por el nombre vacío: se pulsa y es aquí
    // donde se marca el campo. Antes no pasaba nada y no había forma de saberlo.
    this.quickClientSubmitted = true;
    if (hasProblems(this.quickClientProblems)) return;

    this.saving = true;
    try {
      const clientId = await this.clientService.createQuickClient(this.quickClient);

      // Fetch the created client
      this.clientService.getClientById(clientId).subscribe((client) => {
        if (client) {
          // La MISMA salida que el buscador: reset de la base, el cliente, el
          // techo prometido y el resumen. Ver `tomarCliente()`.
          this.tomarCliente(client);
          this.showQuickClientForm = false;
          this.quickClient = { fullName: '', phone: '', email: '', documentNumber: '' };
          // Keep the recent list honest if the operator steps back.
          this.loadRecentClients();
        }
      });
    } catch (error) {
      console.error('Error creating client:', error);
    } finally {
      this.saving = false;
    }
  }

  async createReservation(): Promise<void> {
    if (!this.selectedVehicle || !this.selectedClient) return;
    // A waived deposit with no reason would create a reservation the workflow
    // can never close, so this is refused here as well as in the service.
    if (this.depositReasonMissing) return;

    this.saving = true;
    try {
      const pickupDateTime = this.pickupDateTime;
      const returnDateTime = this.returnDateTime;

      const reservationId = await this.reservationService.createReservationWithClient(
        this.selectedVehicle.vehicle,
        this.selectedClient,
        pickupDateTime,
        returnDateTime,
        this.initialPayment, // Initial payment required, capped at the agreed price
        this.deposit, // Agreed with the customer; 0 when waived
        this.notes || undefined,
        this.pickupLocation || undefined,
        this.returnLocation || undefined,
        // ⚠️ The agreed price travels NET, because that is what
        // `resolveRentalPrice()` measures against. Sending the gross made the
        // service read 121 € as a hand-agreed base over a 110 € tariff and
        // record a +11 € adjustment on a rental the operator had just
        // discounted by 10 €.
        this.priceOverridden ? this.netPrice : undefined,
        this.depositWaived ? this.depositWaivedReason.trim() : undefined,
        this.vatExempt,
        { pickupFee: Number(this.deliveryPickupFee) || 0, returnFee: Number(this.deliveryReturnFee) || 0 },
        /**
         * ⚠️ **La señal ya cobrada, para que la reserva la ADOPTE en vez de
         * volver a pedirla.** Va con su solicitud al lado porque el servicio
         * vuelve a comprobar que ese cobro es de ésta: lo de aquí es la
         * pantalla, y aquello es lo que impide que una pestaña vieja o una URL
         * tecleada aten un cobro ajeno.
         */
        this.senalCobrada?.id && this.fromRequestId
          ? { paymentId: this.senalCobrada.id, bookingRequestId: this.fromRequestId }
          : undefined
      );

      /**
       * ⚠️ **La solicitud se marca convertida DESPUÉS, y su fallo no tumba
       * nada.** La reserva ya está creada y es lo que vale; perder la marca es
       * un desajuste que se arregla a mano, tirar aquí dejaría al operador
       * viendo un error sobre un alquiler que sí existe — y lo crearía otra vez.
       * Misma regla que el aviso de la solicitud, que nunca tumba la solicitud,
       * y que el sellado del contrato, que nunca tumba la firma.
       *
       * Sin esto la solicitud se quedaba **en «sin contestar» para siempre**: el
       * filtro «Convertidas» no se alcanzaba nunca y la misma se podía
       * convertir dos veces, que es justo lo que `canConvert()` existe para
       * impedir.
       */
      if (this.fromRequestId) {
        try {
          await this.bookingRequests.markConverted(this.fromRequestId, reservationId);
        } catch (error) {
          console.error('La reserva se creó, pero la solicitud no se marcó:', error);
          this.notifications.error('reservations.fromRequest.markFailed');
        }
      }

      this.router.navigate(['/reservations', reservationId]);
    } catch (error: any) {
      console.error('Error creating reservation:', error);
      /**
       * El motivo real cuando lo hay, y sin reintentar si no sirve de nada.
       *
       * El servicio vuelve a comprobar la disponibilidad justo antes de
       * escribir, así que dos operadores que preparan la misma reserva a la vez
       * hacen que la segunda falle. Con el mensaje genérico, esa persona leía
       * «No se pudo crear la reserva. Inténtalo de nuevo» y un botón de
       * reintentar que **iba a fallar igual**: hay que cambiar de coche o de
       * fechas, no repetir.
       *
       * Los errores del servicio ya son claves i18n (`reservations.…`,
       * `workflow.…`); cualquier otra cosa —un fallo de red— sí se puede
       * reintentar.
       */
      const reason: string = error?.message || '';
      const isKnownReason = /^(reservations|workflow)\./.test(reason);
      this.notifications.error(
        isKnownReason ? reason : 'reservations.errors.create',
        isKnownReason ? undefined : { retry: () => void this.createReservation() }
      );
    } finally {
      this.saving = false;
    }
  }

  /**
   * Quote PDF for what the summary currently shows, without creating anything.
   *
   * This is the answer to "send the customer a price before they commit": no
   * reservation, no `quote` status, and the vehicle stays available to anyone
   * else — which is why the PDF says so in as many words.
   */
  async generateQuote(): Promise<void> {
    if (!this.selectedVehicle) return;

    this.generatingQuote = true;
    this.quoteError = '';
    try {
      const vehicle = this.selectedVehicle.vehicle;
      const breakdown = this.priceBreakdown;

      const response = await this.documentService.generateQuote({
        client: this.selectedClient
          ? {
              fullName: this.selectedClient.fullName,
              documentNumber: this.selectedClient.documentNumber,
              phone: this.selectedClient.phone,
              email: this.selectedClient.email
            }
          : undefined,
        vehicle: {
          brand: vehicle.brand,
          model: vehicle.model,
          version: vehicle.version,
          plateNumber: vehicle.plateNumber,
          year: vehicle.year,
          fuelType: vehicle.fuelType,
          transmission: vehicle.transmission
        },
        rental: {
          pickupDateTime: this.pickupDateTime.toISOString(),
          returnDateTime: this.returnDateTime.toISOString(),
          totalDays: this.totalDays,
          pickupLocation: this.pickupLocation || undefined,
          returnLocation: this.returnLocation || undefined
        },
        pricing: {
          finalPrice: this.finalPrice,
          depositAmount: this.deposit,
          tariffPrice: breakdown.tariffPrice,
          loyaltyDiscountPercent: breakdown.loyaltyDiscountPercent || undefined,
          loyaltyDiscount: breakdown.loyaltyDiscount || undefined,
          manualAdjustment: breakdown.priceOverridden ? breakdown.manualAdjustment : undefined,
          netPrice: breakdown.netPrice,
          vatRate: this.vatRate,
          // El presupuesto tiene que decir lo mismo que el contrato: si el
          // desplazamiento no sale aquí, el cliente acepta un precio y firma otro.
          deliveryPickupFee: Number(this.deliveryPickupFee) || undefined,
          deliveryReturnFee: Number(this.deliveryReturnFee) || undefined
        }
      });

      // The short link is what the customer gets; the Storage URL is the
      // operator's own shortcut to eyeball the PDF straight away.
      this.quoteUrl = response.pdfUrl;
      this.quoteStorageUrl = response.storageUrl;
      await this.copyQuoteLink();
    } catch (error) {
      console.error('Error generating quote:', error);
      this.quoteError = 'reservations.quote.error';
    } finally {
      this.generatingQuote = false;
    }
  }

  async copyQuoteLink(): Promise<void> {
    if (!this.quoteUrl) return;
    const copied = await this.documentService.copyToClipboard(this.quoteUrl);
    if (copied) {
      this.quoteCopied = true;
      if (this.quoteCopiedTimer) clearTimeout(this.quoteCopiedTimer);
      this.quoteCopiedTimer = setTimeout(() => (this.quoteCopied = false), 2200);
    }
  }

  goBack(): void {
    const currentIndex = this.steps.indexOf(this.currentStep);
    if (currentIndex > 0) {
      this.currentStep = this.steps[currentIndex - 1];
    } else {
      this.router.navigate(['/reservations']);
    }
  }

  // Format fullName - capitalize first letter of each word
  formatFullName(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.quickClient.fullName = transformInput(input, capitalizeWords);
  }

  /**
   * El documento del alta rápida, en mayúsculas y sin espacios.
   *
   * Es el mismo campo que en la ficha de cliente, donde sí se normalizaba: el
   * alta rápida se escribió aparte y se quedó sin ello. Un documento tecleado
   * «x1234567l» acaba impreso así en el contrato, y es el dato con el que se
   * busca a esa persona la próxima vez.
   */
  onQuickClientDocumentInput(event: Event): void {
    this.quickClient.documentNumber = transformInput(
      event.target as HTMLInputElement,
      toReference
    );
  }

  // Computed values for summary
  get pickupDateTime(): Date {
    return parseDateTimeInput(this.pickupDateTimeInput);
  }

  /**
   * El suelo del campo de recogida: hoy a las 00:00.
   *
   * ⚠️ **Un `datetime-local` exige el `min` con hora**, `yyyy-MM-ddTHH:mm`. Con
   * el `yyyy-MM-dd` de antes el navegador **ignora el atributo entero** —no
   * avisa, simplemente no limita— y se podría crear una reserva con fecha de
   * recogida pasada. A las 00:00 y no a la hora actual, porque una reserva que
   * se crea a las 19:00 para recoger a las 18:00 del mismo día es una
   * corrección normal de mostrador.
   */
  get minPickupDateTime(): string {
    return `${toDateString(new Date())}T00:00`;
  }

  /**
   * True once the operator edits the return location themselves. Until then it
   * mirrors the pickup location.
   */
  private returnLocationEdited = false;

  /**
   * Pickup location, mirrored into the return location while the operator has
   * not touched that field.
   *
   * The mirror used to be guarded by `if (!this.returnLocation)` — "only fill
   * it if it is still empty". Since this runs on every keystroke, typing
   * "Arganda" copied the "A" of the first keystroke and then stopped, because
   * from the second keystroke on the field was no longer empty. The return
   * location was left as a single letter.
   *
   * What the guard actually wants to know is whether the operator has typed in
   * the return field, not whether it currently holds text.
   */
  onPickupLocationChange(event: Event): void {
    const formatted = transformInput(event.target as HTMLInputElement, capitalizeWords);
    this.pickupLocation = formatted;
    if (!this.returnLocationEdited) {
      this.returnLocation = formatted;
    }
  }

  /**
   * Return location.
   *
   * Clearing the field resumes mirroring the pickup location, so an operator
   * who empties it by mistake is not left having to retype the whole thing.
   *
   * ⚠️ **Los dos lugares pasan por `transformInput()` y no por
   * `capitalizeWords()` a secas.** Colgados de `(ngModelChange)` nadie tocaba
   * `input.value`, así que el `writeValue` de `NgModel` reescribía el campo
   * con un valor distinto al del DOM y **el cursor saltaba al final en cada
   * pulsación**. Con el campo vacío casi no se notaba, porque se escribe de
   * izquierda a derecha; desde que nacen con un texto puesto, corregir en
   * medio es el caso normal. Es el mismo fallo que `transformInput()` vino a
   * resolver en las matrículas.
   */
  onReturnLocationInput(event: Event): void {
    const value = transformInput(event.target as HTMLInputElement, capitalizeWords);
    this.returnLocationEdited = !!value;
    this.returnLocation = value;
  }

  /**
   * Al mover la recogida, la devolución no puede quedarse antes.
   *
   * ⚠️ **Se comparan las CADENAS, y es correcto.** `yyyy-MM-ddTHH:mm` ordena
   * igual alfabéticamente que cronológicamente —por eso el formato es ese— así
   * que no hace falta convertir a `Date` para saber cuál va primero. Antes se
   * comparaban solo las fechas y la hora se quedaba fuera: recoger a las 18:00
   * y devolver el mismo día a las 12:00 pasaba el guard de aquí y lo paraba
   * después `searchAvailability()`. Ahora no llega a formarse.
   */
  onPickupDateTimeChange(value: string): void {
    this.pickupDateTimeInput = value;
    if (this.returnDateTimeInput < this.pickupDateTimeInput) {
      this.returnDateTimeInput = this.pickupDateTimeInput;
    }
    this.invalidateAvailability();
  }

  onReturnDateTimeChange(value: string): void {
    this.returnDateTimeInput = value;
    this.invalidateAvailability();
  }

  /**
   * Mover una fecha INVALIDA la búsqueda anterior.
   *
   * ⚠️ **Sin esto, la pantalla enseñaba un precio y la reserva se creaba con
   * otro.** `isStepComplete('dates')` contesta `availabilityResults.length > 0`,
   * o sea «hubo una búsqueda alguna vez», y nadie vaciaba ese resultado al
   * cambiar las fechas. Así que se podía volver al paso 1, poner otras fechas y
   * pulsar directamente «Resumen» en el stepper: `totalDays` ya era el nuevo
   * —se calcula en vivo de los campos— mientras el precio seguía saliendo del
   * `selectedVehicle.pricing` congelado en la búsqueda vieja.
   *
   * Reproducido con el Renault Clio, cuyas tarifas son 60 €/día a un día y
   * 50 €/día de cuatro a siete: buscando 1 día y cambiando después a 5, el
   * resumen decía «5 días», «5 x 60 € : 60 €» —aritmética imposible— y
   * «Precio total: 72,60 €», con «Crear reserva» activo. Lo que
   * `createReservationWithClient()` habría escrito son 5 × 50 = 250 € netos,
   * **302,50 €**: 229,90 € de diferencia entre lo que se confirma delante del
   * cliente y lo que se crea. Y el mismo estado alimenta «Generar presupuesto»,
   * así que el PDF que se manda por WhatsApp llevaba la cifra equivocada.
   *
   * ⚠️ **La disponibilidad sí estaba protegida y el precio no**, y ese contraste
   * es lo que lo hacía invisible: el servicio revuelve las fechas antes de
   * escribir y falla con un mensaje si el coche ya no está libre, pero el precio
   * lo **recalcula en silencio**. El caso ruidoso avisaba; el del dinero, no.
   *
   * Vaciar el resultado devuelve `isStepComplete('dates')` a `false`, así que el
   * stepper deja de dejar pasar y hay que volver a buscar — que es lo que el
   * asistente siempre quiso decir.
   */
  private invalidateAvailability(): void {
    if (!this.availabilityResults.length && !this.selectedVehicle) return;
    this.availabilityResults = [];
    this.selectedVehicle = null;
    // Un precio acordado lo era para unas fechas concretas; con otras, no.
    this.resetFinalPrice();
    // Y lo que la web prometió, igual: cotizó esos días y no otros.
    this.olvidarPrecioPrometido();
    if (this.currentStep !== 'dates') this.currentStep = 'dates';
  }

  get returnDateTime(): Date {
    return parseDateTimeInput(this.returnDateTimeInput);
  }

  get totalDays(): number {
    return calculateCalendarDays(this.pickupDateTime, this.returnDateTime);
  }

  /**
   * The whole price, resolved in one place: tariff → loyalty discount →
   * agreed price. Recomputed on read because it depends on the vehicle, the
   * client and the override, any of which the operator can still change.
   */
  private get priceBreakdown(): RentalPriceBreakdown {
    return resolveRentalPrice(
      this.selectedVehicle?.pricing?.finalPrice || 0,
      this.selectedClient?.loyaltyDiscountPercent,
      this.finalPriceOverride,
      // ⚠️ **El tipo se pasa.** Sin el cuarto argumento esto usaba el 21 % fijo
      // de `DEFAULT_VAT_RATE` mientras la fila del IVA de al lado usaba el de
      // Ajustes: con el general los dos coincidían de casualidad, y con «sin
      // IVA» el total habría seguido llevando el impuesto sumado dentro.
      this.vatRate,
      // Y si el coche está publicado, la tarifa es la que anuncia la web —
      // terminada en `,95`—, para que la pantalla y el escaparate no digan dos
      // cifras distintas del mismo alquiler. Ver `netoDeEscaparate()`.
      this.selectedVehicle?.vehicle?.publicEnabled === true
    );
  }

  /** What the tariff rules say, before any discount. */
  get tariffPrice(): number {
    return this.priceBreakdown.tariffPrice;
  }

  /** The client's frozen-at-creation loyalty percentage. 0 when there is none. */
  get loyaltyDiscountPercent(): number {
    return this.priceBreakdown.loyaltyDiscountPercent;
  }

  /** Money taken off by the loyalty discount. Negative, or 0. */
  get loyaltyDiscount(): number {
    return this.priceBreakdown.loyaltyDiscount;
  }

  /** The tariff after the loyalty discount: what the price input starts at. */
  get calculatedFinalPrice(): number {
    return this.priceBreakdown.discountedPrice;
  }

  /**
   * The editable figure, and it is the NET one.
   *
   * That is the number worth negotiating: it is round, and it is exactly what
   * a customer who does not want an invoice hands over. VAT is added below.
   */
  get netPrice(): number {
    return this.priceBreakdown.netPrice;
  }

  /**
   * Lo que se pinta en el campo del precio acordado.
   *
   * ⚠️ **Mismo caso que la fianza, y aquí se notaba menos porque el valor al
   * que volvía era creíble.** Al borrar el último dígito, `ngModel` reescribía
   * el precio de tarifa en el hueco y lo tecleado a continuación se pegaba
   * detrás: vaciar «540» para poner «200» dejaba 540200. Vacío se queda
   * vacío.
   *
   * ⚠️ **Y aquí vaciar significa otra cosa que en la fianza**: no es un precio
   * de 0 —eso sería regalar el alquiler—, es «no hay precio acordado», o sea
   * la tarifa con su descuento. Por eso `finalPriceOverride` se queda en `null`
   * y no en 0.
   */
  get netPriceInput(): number | null {
    return this.priceCleared ? null : this.netPrice;
  }

  /**
   * Se cobra desplazamiento y el lugar sigue diciendo «oficina».
   *
   * ⚠️ **Lo crea el valor por defecto, y por eso el aviso nace con él.** Cuando
   * el campo salía vacío, quien cobraba entrega a domicilio veía el hueco y
   * escribía la dirección; con «Oficinas Velto - Arganda» ya escrito, el
   * contrato puede salir cobrando 30 € por llevar el coche **y diciendo que se
   * entrega en la oficina**. Las dos líneas se imprimen, una al lado de la
   * otra, y es justo la clase de contradicción que un cliente discute con
   * razón.
   *
   * No se impide —hay quien paga el desplazamiento de vuelta y recoge en
   * oficina, y entonces el par es correcto—: se dice. Cada trayecto se mira
   * contra su propio lugar.
   */
  get lugarSinTocarConDomicilio(): boolean {
    const defecto = APP_DEFAULTS.DEFAULT_RENTAL_LOCATION;
    const entrega = Number(this.deliveryPickupFee) > 0 && this.pickupLocation === defecto;
    const recogida = Number(this.deliveryReturnFee) > 0 && this.returnLocation === defecto;
    return entrega || recogida;
  }

  /** What the customer actually pays: net plus VAT. */
  get finalPrice(): number {
    return this.priceBreakdown.finalPrice;
  }

  /** True when the operator agreed a price other than the calculated one. */
  get priceOverridden(): boolean {
    return this.priceBreakdown.priceOverridden;
  }

  /**
   * El precio no es una negociación del operador: es el que la web prometió.
   *
   * ⚠️ **Se dice, porque si no parece un precio pactado a mano.** El campo sale
   * con una cifra por debajo de la tarifa y con el botón de «volver al
   * calculado» al lado: sin explicarlo, el operador lo devuelve a la tarifa
   * creyendo que alguien se equivocó al teclear, y le cobra al cliente más de
   * lo que la web le dijo. Es la misma regla que la cinta de arriba: un
   * asistente que nace a medio rellenar tiene que decir por qué.
   */
  get precioLimitadoPorLaWeb(): boolean {
    return this.promisedNet > 0 && this.finalPriceOverride === this.promisedNet;
  }

  /**
   * El aviso, con la cifra dentro.
   *
   * ⚠️ **Se traduce primero y se sustituye después**, que es la regla de
   * `interpolate()`: el hueco `{price}` no está en el mismo sitio de la frase en
   * los tres idiomas. Y la cifra que se nombra es la que el cliente vio, o sea
   * **con IVA** — el campo de al lado es el neto, y enseñar ahí el neto haría
   * que las dos cifras parecieran contradecirse.
   */
  get avisoPrecioPrometido(): string {
    /**
     * ⚠️ **El bruto prometido se LEE, no se recompone.** Rehaciéndolo desde el
     * neto, el aviso decía «la web prometió 1.480,96 €» de un presupuesto que
     * anunciaba 1.480,95: nunca la cifra real, y es justo la que el operador va
     * a citar por teléfono. Solo se recompone para las solicitudes que no
     * traigan bruto.
     */
    const conIva = this.promisedGross || addVat(this.promisedNet, this.vatRate).total;
    return interpolate(this.translateService.translate('reservations.fromRequest.pricePromised'), {
      price: `${conIva.toFixed(2).replace('.', ',')} €`
    });
  }

  /** Signed difference against the calculation. Negative is a discount. */
  get manualAdjustment(): number {
    return this.priceBreakdown.manualAdjustment;
  }

  /**
   * El tipo que se va a aplicar a esta reserva.
   *
   * Sale de Ajustes y **se congela en el snapshot** al crearla, así que una
   * subida futura del tipo general no mueve un contrato ya firmado. Ese
   * congelado es lo que hace que sea seguro tenerlo configurable.
   */
  get vatRate(): number {
    return this.vatExempt ? 0 : this.settingsService.settings().vatRate;
  }

  /**
   * Este alquiler se cobra **sin IVA**: el cliente paga el neto pactado y ni el
   * contrato ni el presupuesto mencionan el impuesto.
   *
   * ⚠️ **Es una decisión por reserva, no un ajuste global**, y por eso vive aquí
   * y no en Ajustes: el caso es el cliente que no va a pedir factura, y el de al
   * lado sí la pide. Lo que se guarda es el tipo congelado a 0 en el snapshot;
   * `chargesVat()` es quien decide con él qué imprime cada documento.
   */
  vatExempt = false;

  /**
   * Entrega y recogida a domicilio, en **neto**.
   *
   * Velto entrega gratis cerca de Arganda; fuera de ahí se pacta un suplemento,
   * y los dos trayectos son independientes. Se teclean a mano: no hay tarifa por
   * kilómetro (decisión de Dorel, 19 de septiembre de 2026), así que cada
   * reserva lleva la cifra que se dijo por teléfono.
   */
  deliveryPickupFee: number | null = null;
  deliveryReturnFee: number | null = null;

  // === «Datos de la reserva», el bloque del paso del cliente ===

  /**
   * Resuelve una clave de un mapa `*_LABELS`, con el valor crudo de respaldo.
   *
   * ⚠️ **Hace falta el respaldo y no basta con `translate()`.** Un código fuera
   * del enumerado indexa a `undefined`, y `translate(undefined)` devuelve
   * **cadena vacía**: la fila saldría en blanco en vez de con el código, que es
   * peor que verlo feo. Es el mismo helper que la ficha de la reserva, copiado
   * a propósito — allí también es privado.
   */
  private t(key: string | undefined, fallback: string): string {
    return key ? this.translateService.translate(key) : fallback;
  }

  /**
   * Lo decidido hasta el paso del cliente, en un solo objeto.
   *
   * ⚠️ **No calcula NADA.** Lee los getters que ya existen y los empaqueta; la
   * autoridad sobre el precio sigue siendo `resolveRentalPrice()` a través de
   * `priceBreakdown`. Si alguna cifra de este bloque se calculara aquí habría
   * dos respuestas para el mismo euro en la misma pantalla, y la de abajo es la
   * que acaba en el contrato.
   *
   * ⚠️ **Lee `priceBreakdown` UNA vez y reparte.** Cada getter suelto
   * —`tariffPrice`, `netPrice`, `loyaltyDiscount`…— vuelve a llamar a
   * `resolveRentalPrice()`, así que leerlos uno a uno serían ocho resoluciones
   * del precio por ciclo de detección de cambios.
   *
   * ⚠️ **Devuelve `null` sin coche**, que es lo que permite que la plantilla lo
   * envuelva en un `@if`: la entrada del componente es `input.required()` y sin
   * coche no hay nada que contar.
   */
  get reservationDraft(): ReservationDraft | null {
    const elegido = this.selectedVehicle;
    const v = elegido?.vehicle;
    if (!elegido || !v) return null;

    const precio = this.priceBreakdown;
    const iva = addVat(precio.netPrice, this.vatRate);

    return {
      vehicleName: [v.brand, v.model, v.year].filter(Boolean).join(' '),
      plateNumber: v.plateNumber || '',
      acrissCode: v.acrissCode,
      fuelLabel: this.t(
        FUEL_TYPE_LABELS[v.fuelType as keyof typeof FUEL_TYPE_LABELS],
        v.fuelType || '—'
      ),
      transmissionLabel: this.t(
        TRANSMISSION_LABELS[v.transmission as keyof typeof TRANSMISSION_LABELS],
        v.transmission || '—'
      ),
      includedKmPerDay: v.includedKmPerDay,
      extraKmPrice: v.extraKmPrice,

      pickupAt: this.pickupDateTime,
      returnAt: this.returnDateTime,
      totalDays: this.totalDays,
      pickupLocation: this.pickupLocation,
      returnLocation: this.returnLocation,

      tariffPrice: precio.tariffPrice,
      loyaltyDiscountPercent: precio.loyaltyDiscountPercent,
      loyaltyDiscount: precio.loyaltyDiscount,
      priceOverridden: precio.priceOverridden,
      manualAdjustment: precio.manualAdjustment,
      netPrice: precio.netPrice,
      vatPercent: Math.round(iva.rate * 100),
      vatAmount: iva.vat,
      finalPrice: precio.finalPrice,
      // Los dos trayectos juntos y con su IVA: es lo que el cliente paga por el
      // servicio. No suma al total del alquiler a propósito — ver el HTML.
      deliveryGross: this.deliveryFeesBreakdown.gross,
      initialPayment: this.initialPayment,
      remainingPayment: this.remainingPayment,
      deposit: this.deposit,
      depositWaived: this.depositWaived
    };
  }

  /** Lo que el cliente paga por el servicio a domicilio, con su IVA. */
  get deliveryFeesBreakdown(): DeliveryFeeBreakdown {
    return deliveryFeeBreakdown(
      { pickupFee: this.deliveryPickupFee, returnFee: this.deliveryReturnFee },
      this.vatRate
    );
  }

  /**
   * Los días que el presupuesto se anuncia como válido.
   *
   * Lo lee de Ajustes, igual que la Cloud Function que compone el PDF. Antes era
   * un literal de traducción con un 7 dentro, así que el día que alguien cambió
   * la validez, la pantalla siguió prometiendo siete días y el papel decía otra
   * cosa.
   */
  get quoteValidityDays(): number {
    return this.settingsService.settings().quoteValidityDays;
  }

  /** VAT added on top of the net — the tariff is net now. */
  get vat(): VatBreakdown {
    return addVat(this.netPrice, this.vatRate);
  }

  /** The rate as a percentage, for the "IVA (21 %)" label. */
  get vatPercent(): number {
    return Math.round(this.vat.rate * 100);
  }

  /**
   * The operator can overwrite the calculated price on the summary — a deal
   * closed at 500 € net on a 540 € tariff.
   *
   * ⚠️ The figure typed here is the NET. That is the number that gets
   * negotiated, and VAT is added to it below; binding this to the gross while
   * the label said "sin IVA" made the two disagree by 21 %.
   */
  onNetPriceChange(value: unknown): void {
    if (value === null || value === undefined || value === '') {
      this.priceCleared = true;
      this.finalPriceOverride = null;
      return;
    }
    this.priceCleared = false;
    const parsed = typeof value === 'number' ? value : parseFloat(String(value));
    this.finalPriceOverride =
      !isFinite(parsed) || parsed < 0 ? null : Math.round(parsed * 100) / 100;
  }

  resetFinalPrice(): void {
    this.finalPriceOverride = null;
    this.priceCleared = false;
  }

  // --- La señal ya cobrada de la solicitud ---------------------------------

  /**
   * El cobro de la señal que esta reserva va a adoptar, si lo hay.
   *
   * ⚠️ **Nace `null` y se queda `null` si no se puede adoptar.** El id llega
   * por la URL, así que puede señalar a un cobro cancelado o de otra solicitud;
   * quien lo decide es `canAdoptSignalPayment()`, la misma autoridad que vuelve
   * a preguntar el servicio antes de escribir. Aquí es para la pantalla — allí
   * es lo que impide que una pestaña vieja ate un cobro ajeno.
   */
  senalCobrada: AdoptableSignal | null = null;

  private cargarSenalCobrada(paymentId: string, bookingRequestId: string): void {
    this.payments
      .getPaymentById(paymentId)
      .pipe(first(), takeUntilDestroyed(this.destroyRef))
      .subscribe((pago) => {
        if (!pago) return;
        /**
         * ⚠️ **Si no se puede adoptar, se avisa y se sigue.** Lo que no puede
         * pasar es que el operador cree la reserva creyendo que la señal está
         * cobrada cuando no se va a adoptar; y tampoco tumbar la conversión por
         * esto, que dejaría una solicitud imposible de convertir por un cobro
         * mal apuntado. Se queda sin adoptar y la reserva pide la señal como
         * cualquier otra — que es el comportamiento de siempre.
         */
        const decision = canAdoptSignalPayment(pago, bookingRequestId);
        if (!decision.ok) {
          this.notifications.error(decision.reason);
          return;
        }
        this.senalCobrada = pago;
      });
  }

  /** Lo que de verdad entró por esa señal, descontando lo devuelto. */
  get senalYaPagada(): number {
    return this.senalCobrada ? netPaidOf(this.senalCobrada) : 0;
  }

  /** Si esa señal está cobrada del todo. La pantalla lo dice distinto. */
  get senalEstaCobrada(): boolean {
    return !!this.senalCobrada && adoptedSignalIsPaid(this.senalCobrada);
  }

  /**
   * ⚠️ **La regla vive en `payment-summary.util.ts`, no aquí.** Estaba escrita
   * en este getter —`min(50, precio)`— y era el único sitio que sabía cuánta
   * señal se pide; en cuanto hubo que cobrarla también desde la ficha de una
   * solicitud de la web, eso se habría copiado. Y de paso cambia: por debajo
   * de 50 € la señal son 25 y no el alquiler entero.
   *
   * ⚠️ **Con señal adoptada manda el COBRO, no la propuesta.** Al cliente se le
   * pidió una cifra y pagó contra ella; recalcularla aquí haría que el resumen
   * enseñara una señal distinta de la que la reserva va a reconocer, y de la
   * que el cliente tiene en su extracto. El tope contra el precio lo mantiene
   * el servicio, que es quien cierra el total.
   */
  get initialPayment(): number {
    if (this.senalCobrada) {
      return roundMoney(
        Math.min(Math.max(0, Number(this.senalCobrada.amount) || 0), this.finalPrice)
      );
    }
    return suggestInitialPayment(this.finalPrice);
  }

  /**
   * ⚠️ Rounded, because this is money that gets written down.
   *
   * `108.9 - 50` is `58.900000000000006` in binary floating point, and the
   * summary printed exactly that — then seeded a payment row with it.
   */
  get remainingPayment(): number {
    return roundMoney(Math.max(0, this.finalPrice - this.initialPayment));
  }

  /**
   * What the vehicle asks for by default, before the operator decides.
   *
   * Manda la fianza del coche; si no la tiene, la de **Ajustes**; y si tampoco
   * —porque nadie ha guardado ajustes todavía— la constante del código. El orden
   * es de lo más concreto a lo más general, que es el mismo criterio que sigue
   * el precio: tarifa del vehículo antes que nada global.
   */
  get defaultDeposit(): number {
    return (
      this.selectedVehicle?.vehicle.defaultDepositAmount ??
      this.settingsService.settings().defaultDepositAmount ??
      APP_DEFAULTS.DEFAULT_DEPOSIT_AMOUNT
    );
  }

  /**
   * The deposit actually agreed. Editable, and legitimately 0: known customers
   * are not asked for one.
   *
   * Un campo **vaciado** vale 0, que es lo que dice la pantalla: no se pide
   * fianza. Y como cualquier otro 0, exige motivo para poder guardar.
   */
  get deposit(): number {
    if (this.depositCleared) return 0;
    return this.depositOverride ?? this.defaultDeposit;
  }

  /**
   * Lo que se pinta en el campo, que **no** es lo mismo que `deposit`.
   *
   * ⚠️ **Un campo vacío tiene que quedarse vacío**, y por eso hay dos getters
   * donde parecía bastar uno. Devolviendo aquí el 0 de `deposit`, `ngModel`
   * escribiría un «0» en el hueco en cuanto se borra el último dígito, y el
   * siguiente número se teclearía detrás: quien vacía «150» para escribir
   * «200» acabaría con 0200. Vacío es un estado del campo, no un importe.
   */
  get depositInput(): number | null {
    return this.depositCleared ? null : this.deposit;
  }

  /** True when this rental carries no deposit, which needs a recorded reason. */
  get depositWaived(): boolean {
    return isDepositWaived(this.deposit);
  }

  /** True while the operator has waived the deposit without saying why. */
  get depositReasonMissing(): boolean {
    return needsWaivedReason(this.deposit, this.depositWaivedReason);
  }

  /**
   * True when the selected customer is marked "do not rent". The button is
   * disabled and the service refuses it as well — the rule lives in the
   * workflow util, not here.
   */
  get clientBlocked(): boolean {
    return !canCreateReservationForClient(this.selectedClient?.trustLevel).ok;
  }

  /** i18n key of the notice about this customer, or '' when there is none. */
  get clientTrustWarning(): string {
    return trustWarningOf(this.selectedClient?.trustLevel);
  }

  /**
   * Bound to `(ngModelChange)`, which emits the value — not a DOM Event.
   *
   * ⚠️ **Vaciar el campo NO es escribir algo ilegible, y confundir las dos
   * cosas hacía la fianza imposible de bajar a 0.** Esto decía «lo que no se
   * pueda interpretar, vuelve al valor por defecto», y un campo numérico vacío
   * emite `null`: `parseFloat(String(null ?? ''))` es `NaN`, o sea ilegible, o
   * sea de vuelta a los 150 €. Consecuencia, contada por Dorel el 23 de
   * septiembre de 2026: borrando con retroceso, el importe se reponía solo en
   * cuanto desaparecía el último dígito, y para poner 0 había que seleccionar
   * el contenido y sobrescribirlo.
   *
   * Son tres estados y no dos, y por eso hace falta la bandera: **sin tocar**
   * (manda el defecto del coche), **con un importe puesto**, y **vacío**, que
   * es una decisión del operador —no pido fianza— y vale 0 con su motivo
   * obligatorio, como cualquier otro 0.
   *
   * Lo ilegible de verdad —un texto que el navegador no acepta como número, un
   * importe negativo— sí sigue cayendo al defecto.
   */
  onDepositChange(value: unknown): void {
    if (value === null || value === undefined || value === '') {
      this.depositCleared = true;
      this.depositOverride = null;
      return;
    }
    this.depositCleared = false;
    const parsed = typeof value === 'number' ? value : parseFloat(String(value));
    this.depositOverride = !isFinite(parsed) || parsed < 0 ? null : Math.round(parsed * 100) / 100;
  }

  resetDeposit(): void {
    this.depositOverride = null;
    this.depositCleared = false;
    this.depositWaivedReason = '';
  }
}
