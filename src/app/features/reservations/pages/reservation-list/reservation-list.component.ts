import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { ReservationService } from '@features/reservations/services/reservation.service';
import {
  Reservation,
  ReservationStatus,
  RESERVATION_STATUS_LABELS,
  RESERVATION_PAYMENT_STATUS_LABELS
} from '@shared/models/reservation.model';
import { TranslateService } from '@core/i18n/translate.service';
import { FilterMemoryService } from '@core/state/filter-memory.service';
import { toDate } from '@shared/utils/reservation-date.util';
import { PAGINA, hayMas, siguientePagina } from '@shared/utils/pagination.util';
import { ClearInputDirective } from '@shared/directives/clear-input.directive';
import { DatePickerDirective } from '@shared/directives/date-picker.directive';
import {
  FILTRO_VACIO,
  OpcionFiltro,
  ReservationFilter,
  SIN_FILTRO,
  clientesDe,
  contarFiltros,
  filtrarReservas,
  vehiculosDe
} from '@shared/utils/reservation-filter.util';

/** La clave con la que esta lista recuerda sus filtros. */
const LISTA = 'reservations';

@Component({
  selector: 'app-reservation-list',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    FormsModule,
    TranslatePipe,
    ClearInputDirective,
    DatePickerDirective
  ],
  templateUrl: './reservation-list.component.html',
  styleUrl: './reservation-list.component.scss'
})
export class ReservationListComponent implements OnInit {
  private router = inject(Router);
  private reservationService = inject(ReservationService);
  private translateService = inject(TranslateService);
  private memoria = inject(FilterMemoryService);

  readonly reservations = signal<Reservation[]>([]);
  loading = true;

  /** Cuántas reservas se traen. Sube al pulsar «cargar más antiguas». */
  readonly tope = signal(PAGINA);
  /** Cuántas devolvió la última consulta, para saber si queda más detrás. */
  private recibidos = 0;

  /**
   * Los filtros, en UN objeto.
   *
   * ⚠️ **Uno y no siete campos sueltos**, y es lo que hace posible la memoria:
   * se guarda y se restaura de una pieza. Con campos sueltos habría que
   * acordarse de incluir cada uno nuevo en el guardado, y el que se olvidara no
   * se recordaría sin que nada lo dijera.
   *
   * ⚠️ **Y se REEMPLAZA entero, nunca se muta.** Mutando el objeto la
   * referencia no cambia, el `computed` no se entera y la lista se queda como
   * estaba — es el mismo aviso que lleva escrito `invoice-list`.
   */
  readonly filtro = signal<ReservationFilter>(FILTRO_VACIO);

  /**
   * Lo que se pinta.
   *
   * ⚠️ **Un `computed` y no un `applyFilters()` imperativo.** Con el método,
   * cada manejador nuevo es una ocasión de no llamarlo — y aquí hay siete
   * controles. Un `computed` no se puede olvidar de recalcular.
   */
  readonly filteredReservations = computed(() =>
    filtrarReservas(this.reservations(), this.filtro())
  );

  /** Las opciones salen de lo CARGADO: ver `clientesDe()`. */
  readonly clientOptions = computed<OpcionFiltro[]>(() => clientesDe(this.reservations()));
  readonly vehicleOptions = computed<OpcionFiltro[]>(() => vehiculosDe(this.reservations()));

  readonly filtrosActivos = computed(() => contarFiltros(this.filtro()));
  readonly hasActiveFilters = computed(() => this.filtrosActivos() > 0);

  /**
   * Hay filtro puesto **y** queda cola por detrás del tope.
   *
   * ⚠️ **Se dice en vez de subir el tope solo.** Subirlo al filtrar convierte
   * un filtro en una descarga de la colección entera sin que nadie lo pida, y
   * hacerlo en silencio es peor que no hacerlo. Lo que no puede pasar es que el
   * operador crea que ha visto todo lo que hay.
   */
  readonly filtrandoSobreLoCargado = computed(
    () => this.hasActiveFilters() && this.puedeCargarMas
  );

  readonly statusOptions: Array<{ value: ReservationStatus | typeof SIN_FILTRO; label: string }> = [
    { value: SIN_FILTRO, label: 'common.all' },
    { value: 'reserved', label: 'reservations.status.reserved' },
    { value: 'confirmed', label: 'reservations.status.confirmed' },
    { value: 'delivered', label: 'reservations.status.delivered' },
    { value: 'returned', label: 'reservations.status.returned' },
    { value: 'closed', label: 'reservations.status.closed' },
    { value: 'cancelled', label: 'reservations.status.cancelled' }
  ];

  /**
   * ⚠️ **El enumerado ENTERO, no lo derivado de lo cargado.** Es un conjunto
   * cerrado, y enumerarlo tiene una consecuencia concreta: un `refunded` que
   * solo esté en reservas antiguas sigue siendo elegible. Derivado,
   * desaparecería del desplegable justo cuando hace falta buscarlo.
   */
  readonly paymentStatusOptions: Array<{ value: string; label: string }> = [
    { value: SIN_FILTRO, label: 'common.all' },
    ...Object.entries(RESERVATION_PAYMENT_STATUS_LABELS).map(([value, label]) => ({
      value,
      label
    }))
  ];

  /** Se mira lo RECIBIDO, no lo filtrado: con un filtro puesto la lista puede
      quedarse en dos filas y seguir habiendo miles por debajo. */
  get puedeCargarMas(): boolean {
    return hayMas(this.recibidos, this.tope());
  }

  cargarMas(): void {
    this.tope.set(siguientePagina(this.tope()));
    this.loadReservations();
  }

  ngOnInit(): void {
    /**
     * ⚠️ **El filtro se restaura ANTES de cargar**, no después: así la primera
     * pintada ya sale filtrada y no se ve la lista entera un instante antes de
     * recortarse.
     */
    this.filtro.set(this.memoria.leer(LISTA, FILTRO_VACIO));
    this.loadReservations();
  }

  /**
   * ⚠️ **Con tope.** Sin él esto leía todas las reservas desde el primer día.
   * El tope es un argumento y no el valor por defecto del servicio a propósito:
   * el calendario, Eventos y el detalle de colaborador llaman al mismo método y
   * **no pueden** recibir una lista recortada — ese último deriva de ahí lo que
   * se le debe a un propietario. Ver la nota en `getReservations()`.
   */
  loadReservations(): void {
    this.loading = true;
    this.reservationService.getReservations(this.tope()).subscribe({
      next: (reservations) => {
        this.recibidos = reservations.length;
        this.reservations.set(reservations);
        this.loading = false;
      },
      error: (error) => {
        console.error('Error loading reservations:', error);
        this.loading = false;
      }
    });
  }

  /**
   * Cambia un criterio y lo recuerda.
   *
   * ⚠️ **Reemplaza el objeto entero**, por lo que dice la nota de `filtro`.
   */
  private actualizar(cambio: Partial<ReservationFilter>): void {
    const siguiente = { ...this.filtro(), ...cambio };
    this.filtro.set(siguiente);
    this.memoria.escribir(LISTA, siguiente);
  }

  setSearch(v: string): void {
    this.actualizar({ search: v || '' });
  }

  setStatus(v: string): void {
    this.actualizar({ status: (v || SIN_FILTRO) as ReservationStatus | typeof SIN_FILTRO });
  }

  setPaymentStatus(v: string): void {
    this.actualizar({ paymentStatus: v || SIN_FILTRO });
  }

  setClient(v: string): void {
    this.actualizar({ clientId: v || SIN_FILTRO });
  }

  setVehicle(v: string): void {
    this.actualizar({ vehicleId: v || SIN_FILTRO });
  }

  setFrom(v: string): void {
    this.actualizar({ from: v || '' });
  }

  setTo(v: string): void {
    this.actualizar({ to: v || '' });
  }

  clearFilters(): void {
    this.filtro.set(FILTRO_VACIO);
    // ⚠️ Se OLVIDA, no se guarda el filtro vacío: así una sesión nueva en otra
    // pestaña no arrastra una entrada muerta.
    this.memoria.olvidar(LISTA);
  }

  viewDetail(reservation: Reservation): void {
    this.router.navigate(['/reservations', reservation.id]);
  }

  createNew(): void {
    this.router.navigate(['/reservations', 'new']);
  }

  // The *_LABELS maps hold i18n keys, and the template calls these getters
  // without a `| translate`, so they resolve the key here.
  getStatusLabel(status: ReservationStatus): string {
    return this.t(RESERVATION_STATUS_LABELS[status], status);
  }

  getPaymentLabel(status: string): string {
    return this.t(
      RESERVATION_PAYMENT_STATUS_LABELS[status as keyof typeof RESERVATION_PAYMENT_STATUS_LABELS],
      status
    );
  }

  /** Resolve an i18n key, falling back to the raw value for unknown states. */
  private t(key: string | undefined, fallback: string): string {
    return key ? this.translateService.translate(key) : fallback;
  }

  getPickupDate(reservation: Reservation): Date {
    return toDate(reservation.pickupDateTime);
  }

  getReturnDate(reservation: Reservation): Date {
    return toDate(reservation.returnDateTime);
  }

  /**
   * Lo que el cliente todavía debe de esta reserva.
   *
   * Sale de `paymentSummary.totalPending`, que **incluye los cargos extra**. La
   * cuenta a mano de aquí solo miraba señal y resto, así que una devolución con
   * 145 € en daños y limpieza sin cobrar aparecía en la lista como si no
   * debiera nada — el mismo agujero que F-34 en la ficha.
   *
   * Se conserva como respaldo para una reserva cuyo resumen aún no se haya
   * escrito; es una cuenta incompleta, pero mejor que ninguna.
   */
  getPendingAmount(reservation: Reservation): number {
    const summary = reservation.paymentSummary?.totalPending;
    if (typeof summary === 'number') return summary;
    return reservation.initialPayment.requiredAmount - reservation.initialPayment.paidAmount +
           reservation.remainingPayment.requiredAmount - reservation.remainingPayment.paidAmount;
  }

  /**
   * Si se enseña o no el saldo pendiente en la tarjeta.
   *
   * ⚠️ **En una cancelada, no** (M-11). El importe deja de ser exigible en
   * cuanto la reserva se anula, y pintarlo en rojo junto a las demás invita a
   * perseguir un cobro que ya no toca. En una **cerrada sí** se enseña: ahí el
   * pendiente son cargos extra reales que el cliente debe, y cerrarla no los
   * perdona.
   */
  showsPendingAmount(reservation: Reservation): boolean {
    if (reservation.reservationStatus === 'cancelled') return false;
    return this.getPendingAmount(reservation) > 0;
  }

  getStatusClass(status: ReservationStatus): string {
    const statusClasses: Record<ReservationStatus, string> = {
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
}
