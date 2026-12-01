import { Component, OnInit, inject, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { VehicleService } from '@features/vehicles/services/vehicle.service';
import { ConfirmService } from '@core/notifications/confirm.service';
import { NotificationService } from '@core/notifications/notification.service';
import { ReservationService } from '@features/reservations/services/reservation.service';
import { VehicleMaintenanceService } from '@features/vehicles/services/vehicle-maintenance.service';
import { ImageGalleryComponent, GalleryImage } from '@shared/components/image-gallery/image-gallery.component';
import {
  MaintenanceSubmitData,
  VehicleMaintenanceFormComponent
} from '@features/vehicles/components/vehicle-maintenance-form/vehicle-maintenance-form.component';
import {
  PublicVehiclePhoto,
  Vehicle,
  VehicleImage,
  VehicleStatus,
  VehiclePricingRule,
  BodyType,
  VEHICLE_STATUS_LABELS,
  VEHICLE_CATEGORY_LABELS,
  FUEL_TYPE_LABELS,
  TRANSMISSION_LABELS,
  BODY_TYPE_LABELS
} from '@shared/models/vehicle.model';
import {
  Reservation,
  RESERVATION_STATUS_LABELS,
  RESERVATION_PAYMENT_STATUS_LABELS
} from '@shared/models/reservation.model';
import { TranslateService } from '@core/i18n/translate.service';
import { toDate } from '@shared/utils/reservation-date.util';
import {
  MAINTENANCE_PRIORITY_COLORS,
  MAINTENANCE_PRIORITY_LABELS,
  MAINTENANCE_STATUS_COLORS,
  MAINTENANCE_STATUS_LABELS,
  MAINTENANCE_TYPE_ICONS,
  MAINTENANCE_TYPE_LABELS,
  MaintenanceStatus,
  VehicleMaintenance
} from '@shared/models/vehicle-maintenance.model';
import { PermissionsService } from '@core/auth/permissions.service';
import { VehicleBlockService } from '@features/vehicles/services/vehicle-block.service';
import {
  VEHICLE_BLOCK_REASONS,
  VEHICLE_BLOCK_REASON_LABELS,
  VehicleBlock,
  VehicleBlockReason
} from '@shared/models/vehicle-block.model';
import { blockDayRange, blockProblem, blockedDays } from '@shared/utils/vehicle-block.util';
import {
  AvailabilityCalendarComponent
} from '@shared/components/availability-calendar/availability-calendar.component';
import { DateRange, EMPTY_RANGE, occupiedDays } from '@shared/utils/availability-calendar.util';

@Component({
  selector: 'app-vehicle-detail',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TranslatePipe,
    ImageGalleryComponent,
    VehicleMaintenanceFormComponent,
    AvailabilityCalendarComponent
  ],
  templateUrl: './vehicle-detail.component.html',
  styleUrl: './vehicle-detail.component.scss'
})
export class VehicleDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private vehicleService = inject(VehicleService);
  private reservationService = inject(ReservationService);
  private maintenanceService = inject(VehicleMaintenanceService);
  private translateService = inject(TranslateService);
  /** Público: las plantillas preguntan qué permite el rol. */
  permissions = inject(PermissionsService);
  private confirm = inject(ConfirmService);
  private notifications = inject(NotificationService);

  vehicle: Vehicle | null = null;
  loading = true;
  activeTab: 'info' | 'features' | 'photos' | 'pricing' | 'reservations' | 'maintenance' = 'info';
  showStatusModal = false;
  deleting = false;
  showGallery = false;
  galleryIndex = 0;

  // Reservations
  vehicleReservations: Reservation[] = [];
  loadingReservations = false;

  // Maintenance
  maintenanceItems: VehicleMaintenance[] = [];
  loadingMaintenance = false;
  showMaintenanceForm = false;
  maintenanceEditing: VehicleMaintenance | null = null;
  maintenanceSaving = false;
  pendingInvoiceFile: File | null = null;
  pendingInvoiceUrl: string | null = null;
  pendingInvoicePath: string | null = null;

  statusOptions: VehicleStatus[] = ['available', 'rented', 'maintenance', 'out_of_service'];

  // All images from vehicle.images array
  galleryImages = computed<GalleryImage[]>(() => {
    if (!this.vehicle?.images) return [];
    return this.vehicle.images.map(img => ({
      url: img.url,
      path: img.path
    }));
  });

  // ---------------------------------------------------------------------
  // Días apartados (`vehicleBlocks`)
  // ---------------------------------------------------------------------

  private vehicleBlockService = inject(VehicleBlockService);

  readonly bloqueos = signal<VehicleBlock[]>([]);
  readonly cargandoBloqueos = signal(false);
  readonly guardandoBloqueo = signal(false);

  /** Lo que el operador lleva elegido en el calendario. */
  rangoBloqueo: DateRange = EMPTY_RANGE;
  motivoBloqueo: VehicleBlockReason = 'maintenance';
  notaBloqueo = '';

  readonly motivosBloqueo = VEHICLE_BLOCK_REASONS;

  /** Los días apartados, para pintarlos en el calendario. */
  readonly diasApartados = computed(() => blockedDays(this.bloqueos()));

  motivoBloqueoLabel(reason: VehicleBlockReason): string {
    return VEHICLE_BLOCK_REASON_LABELS[reason];
  }

  /**
   * El rango que se va a apartar.
   *
   * ⚠️ **`hasta ?? desde`, y por eso el calendario emite en cada pulsación.**
   * Un alquiler necesita dos extremos —son bloques de 24 horas—, pero apartar
   * **un solo día** es el caso más normal del taller. Con el `rangePicked` del
   * asistente, una cita de una mañana no se podría marcar.
   */
  get bloqueoDesde(): Date | null {
    return this.rangoBloqueo.desde;
  }

  get bloqueoHasta(): Date | null {
    return this.rangoBloqueo.hasta ?? this.rangoBloqueo.desde;
  }

  /** Qué impide guardar, como clave i18n. La misma que comprueba el servicio. */
  problemaBloqueo(): string | null {
    return blockProblem(
      this.bloqueoDesde,
      this.bloqueoHasta,
      occupiedDays(this.vehicleReservations)
    );
  }

  onBlockRangeChanged(rango: DateRange): void {
    this.rangoBloqueo = rango;
  }

  loadBloqueos(vehicleId: string): void {
    this.cargandoBloqueos.set(true);
    this.vehicleBlockService
      .listByVehicle(vehicleId)
      .then((b) => this.bloqueos.set(b))
      .catch(() => this.notifications.error('vehicles.blocks.loadFailed'))
      .finally(() => this.cargandoBloqueos.set(false));
  }

  async apartarDias(): Promise<void> {
    const id = this.vehicle?.id;
    const desde = this.bloqueoDesde;
    const hasta = this.bloqueoHasta;
    if (!id || !desde || !hasta) return;

    const problema = this.problemaBloqueo();
    if (problema) {
      this.notifications.error(problema);
      return;
    }

    this.guardandoBloqueo.set(true);
    try {
      await this.vehicleBlockService.create({
        vehicleId: id,
        desde,
        hasta,
        reason: this.motivoBloqueo,
        notes: this.notaBloqueo
      });
      this.rangoBloqueo = EMPTY_RANGE;
      this.notaBloqueo = '';
      this.loadBloqueos(id);
      this.notifications.success('vehicles.blocks.saved');
    } catch {
      this.notifications.error('vehicles.blocks.saveFailed');
    } finally {
      this.guardandoBloqueo.set(false);
    }
  }

  async quitarBloqueo(bloqueo: VehicleBlock): Promise<void> {
    const id = this.vehicle?.id;
    if (!id || !bloqueo.id) return;
    const ok = await this.confirm.ask({
      title: 'vehicles.blocks.removeTitle',
      message: 'vehicles.blocks.removeConfirm'
    });
    if (!ok) return;
    try {
      await this.vehicleBlockService.remove(bloqueo.id);
      this.loadBloqueos(id);
    } catch {
      this.notifications.error('vehicles.blocks.removeFailed');
    }
  }

  /** `10/03/2027` o `10/03/2027 → 12/03/2027`, que es como se lee un bloqueo. */
  etiquetaBloqueo(bloqueo: VehicleBlock): string {
    const r = blockDayRange(bloqueo);
    if (!r) return '—';
    const f = (d: Date) => d.toLocaleDateString(this.translateService.language());
    return r.desde.getTime() === r.hasta.getTime() ? f(r.desde) : `${f(r.desde)} → ${f(r.hasta)}`;
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.loadVehicle(id);
      this.loadReservations(id);
      this.loadMaintenance(id);
      this.loadBloqueos(id);
      const tab = this.route.snapshot.queryParamMap.get('tab');
      if (
        tab === 'info' ||
        tab === 'features' ||
        tab === 'photos' ||
        tab === 'pricing' ||
        tab === 'reservations' ||
        tab === 'maintenance'
      ) {
        this.activeTab = tab;
      }
    }
  }

  loadVehicle(id: string): void {
    this.loading = true;
    this.vehicleService.getVehicleById(id).subscribe({
      next: (vehicle) => {
        this.vehicle = vehicle;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.router.navigate(['/vehicles']);
      }
    });
  }

  loadReservations(vehicleId: string): void {
    this.loadingReservations = true;
    this.reservationService.getReservationsByVehicle(vehicleId).subscribe({
      next: (reservations) => {
        this.vehicleReservations = reservations;
        this.loadingReservations = false;
      },
      error: () => {
        this.loadingReservations = false;
      }
    });
  }

  setTab(
    tab: 'info' | 'features' | 'photos' | 'pricing' | 'reservations' | 'maintenance'
  ): void {
    this.activeTab = tab;
  }

  // -----------------------------------------------------------------------
  // Maintenance
  // -----------------------------------------------------------------------

  loadMaintenance(vehicleId: string): void {
    this.loadingMaintenance = true;
    this.maintenanceService.getMaintenanceByVehicle(vehicleId).subscribe({
      next: (items) => {
        this.maintenanceItems = items;
        this.loadingMaintenance = false;
      },
      error: () => {
        this.loadingMaintenance = false;
      }
    });
  }

  getEffectiveStatus(m: VehicleMaintenance): MaintenanceStatus {
    return this.maintenanceService.computeEffectiveStatus(m, this.vehicle?.currentKm);
  }

  getMaintenanceTypeLabel(t: VehicleMaintenance['type']): string {
    return this.translateService.translate(MAINTENANCE_TYPE_LABELS[t]);
  }
  getMaintenanceTypeIcon(t: VehicleMaintenance['type']): string {
    return MAINTENANCE_TYPE_ICONS[t];
  }
  getMaintenanceStatusLabel(s: MaintenanceStatus): string {
    return this.translateService.translate(MAINTENANCE_STATUS_LABELS[s]);
  }
  getMaintenanceStatusClass(s: MaintenanceStatus): string {
    return MAINTENANCE_STATUS_COLORS[s];
  }
  getMaintenancePriorityLabel(p: VehicleMaintenance['priority']): string {
    return this.translateService.translate(MAINTENANCE_PRIORITY_LABELS[p]);
  }
  getMaintenancePriorityClass(p: VehicleMaintenance['priority']): string {
    return MAINTENANCE_PRIORITY_COLORS[p];
  }

  getMaintenanceBuckets() {
    const upcoming: VehicleMaintenance[] = [];
    const overdue: VehicleMaintenance[] = [];
    const completed: VehicleMaintenance[] = [];
    for (const m of this.maintenanceItems) {
      const s = this.getEffectiveStatus(m);
      if (s === 'overdue') overdue.push(m);
      else if (s === 'completed' || s === 'cancelled') completed.push(m);
      else upcoming.push(m);
    }
    return { upcoming, overdue, completed };
  }

  openCreateMaintenance(): void {
    this.maintenanceEditing = null;
    this.pendingInvoiceFile = null;
    this.pendingInvoiceUrl = null;
    this.pendingInvoicePath = null;
    this.showMaintenanceForm = true;
  }

  openEditMaintenance(m: VehicleMaintenance): void {
    this.maintenanceEditing = m;
    this.pendingInvoiceFile = null;
    this.pendingInvoiceUrl = m.invoiceUrl || null;
    this.pendingInvoicePath = m.invoicePath || null;
    this.showMaintenanceForm = true;
  }

  cancelMaintenanceForm(): void {
    this.showMaintenanceForm = false;
    this.maintenanceEditing = null;
    this.pendingInvoiceFile = null;
  }

  async onMaintenanceInvoiceSelected(file: File): Promise<void> {
    if (!this.vehicle?.id) return;
    this.maintenanceSaving = true;
    try {
      const id = this.maintenanceEditing?.id || 'pending';
      const { path, url } = await this.maintenanceService.uploadMaintenanceInvoice(
        this.vehicle.id,
        id,
        file
      );
      this.pendingInvoiceFile = file;
      this.pendingInvoiceUrl = url;
      this.pendingInvoicePath = path;
    } catch (err) {
      console.error('Failed to upload maintenance invoice', err);
    } finally {
      this.maintenanceSaving = false;
    }
  }

  /**
   * ⚠️ **El tipo lo pone el formulario, y no se vuelve a escribir aquí.**
   *
   * Esta firma era una copia a mano de la forma del formulario, con las fechas
   * declaradas como `string`. Cuando el formulario empezó a emitir fechas de
   * verdad, la copia habría seguido diciendo texto — y una copia que se queda
   * vieja es exactamente lo que hizo que `nextDueDate` llegara a Firestore como
   * `"2026-09-11"` y la ITV programada no apareciera en ningún sitio.
   *
   * Importando el tipo del formulario, el compilador avisa. Y avisó: lo cazó el
   * **build de Angular**, no `tsc --noEmit`, que no revisa las plantillas.
   */
  async submitMaintenanceForm(form: MaintenanceSubmitData): Promise<void> {
    if (!this.vehicle?.id) return;
    this.maintenanceSaving = true;
    try {
      const snapshot = {
        brand: this.vehicle.brand,
        model: this.vehicle.model,
        plateNumber: this.vehicle.plateNumber,
        mainImageUrl: this.vehicle.images?.[0]?.url
      };
      const data: Omit<VehicleMaintenance, 'id'> = {
        vehicleId: this.vehicle.id,
        vehicleSnapshot: snapshot,
        type: form.type,
        status: form.status,
        priority: form.priority,
        title: form.title,
        description: form.description || undefined,
        performedAtKm: form.performedAtKm ?? undefined,
        performedAtDate: form.performedAtDate ?? undefined,
        nextDueKm: form.nextDueKm ?? undefined,
        nextDueDate: form.nextDueDate ?? undefined,
        cost: form.cost ?? undefined,
        provider: form.provider || undefined,
        invoiceUrl: this.pendingInvoiceUrl || undefined,
        invoicePath: this.pendingInvoicePath || undefined,
        notes: form.notes || undefined
      };

      if (this.maintenanceEditing?.id) {
        await this.maintenanceService.updateMaintenance(this.maintenanceEditing.id, data);
      } else {
        await this.maintenanceService.createMaintenance(data);
      }
      this.loadMaintenance(this.vehicle.id);
      this.showMaintenanceForm = false;
      this.maintenanceEditing = null;
    } catch (err) {
      console.error('Failed to save maintenance', err);
    } finally {
      this.maintenanceSaving = false;
    }
  }

  async completeMaintenanceItem(m: VehicleMaintenance): Promise<void> {
    if (!m.id) return;
    await this.maintenanceService.completeMaintenance(m.id, {
      performedAtDate: new Date(),
      performedAtKm: m.nextDueKm // best-effort: assume current km = next due
    });
    if (this.vehicle?.id) this.loadMaintenance(this.vehicle.id);
  }

  async cancelMaintenanceItem(m: VehicleMaintenance): Promise<void> {
    if (!m.id) return;
    await this.maintenanceService.cancelMaintenance(m.id);
    if (this.vehicle?.id) this.loadMaintenance(this.vehicle.id);
  }

  async deleteMaintenanceItem(m: VehicleMaintenance): Promise<void> {
    if (!m.id) return;
    await this.maintenanceService.deleteMaintenance(m.id);
    if (this.vehicle?.id) this.loadMaintenance(this.vehicle.id);
  }

  // Reservation helpers. The *_LABELS maps hold i18n keys and the template
  // calls these getters without a `| translate`, so they resolve the key here.
  getReservationStatusLabel(status: string): string {
    return this.t(RESERVATION_STATUS_LABELS[status as keyof typeof RESERVATION_STATUS_LABELS], status);
  }

  getReservationPaymentLabel(status: string): string {
    return this.t(
      RESERVATION_PAYMENT_STATUS_LABELS[status as keyof typeof RESERVATION_PAYMENT_STATUS_LABELS],
      status
    );
  }

  /** Resolve an i18n key, falling back to the raw value for unknown states. */
  private t(key: string | undefined, fallback: string): string {
    return key ? this.translateService.translate(key) : fallback;
  }

  getReservationStatusClass(status: string): string {
    const map: Record<string, string> = {
      reserved: 'status-reserved',
      confirmed: 'status-confirmed',
      delivered: 'status-delivered',
      returned: 'status-returned',
      closed: 'status-closed',
      cancelled: 'status-cancelled'
    };
    return map[status] || '';
  }

  getReservationPaymentClass(status: string): string {
    const map: Record<string, string> = {
      pending: 'payment-pending',
      partial: 'payment-partial',
      paid: 'payment-paid',
      refunded: 'payment-refunded'
    };
    return map[status] || '';
  }

  getUpcomingVehicleReservations(): Reservation[] {
    const now = new Date();
    return this.vehicleReservations.filter(r => {
      // Reserved or confirmed but pickup is in the future: upcoming.
      const pickup = toDate(r.pickupDateTime);
      return (
        pickup > now &&
        !['cancelled', 'delivered', 'returned', 'closed'].includes(r.reservationStatus)
      );
    });
  }

  getInProgressVehicleReservations(): Reservation[] {
    const now = new Date();
    return this.vehicleReservations.filter(r => {
      const pickup = toDate(r.pickupDateTime);
      const ret = toDate(r.returnDateTime);
      // Vehicle physically handed over to the customer right now.
      return (
        r.reservationStatus === 'delivered' ||
        (pickup <= now && ret >= now && r.reservationStatus !== 'cancelled')
      );
    });
  }

  getPastVehicleReservations(): Reservation[] {
    const now = new Date();
    return this.vehicleReservations.filter(r => {
      const returnDate = toDate(r.returnDateTime);
      return (
        returnDate < now &&
        !['cancelled'].includes(r.reservationStatus)
      );
    });
  }

  getCancelledVehicleReservations(): Reservation[] {
    return this.vehicleReservations.filter(r => r.reservationStatus === 'cancelled');
  }

  getResPickupDate(r: Reservation): Date {
    return toDate(r.pickupDateTime);
  }

  getResReturnDate(r: Reservation): Date {
    return toDate(r.returnDateTime);
  }

  /** Used by the maintenance tab template to normalise Firestore
   *  Timestamps into JS Dates for the | date pipe. */
  toDate(value: any): Date {
    return toDate(value);
  }

  viewReservation(reservationId: string | undefined): void {
    if (reservationId) {
      this.router.navigate(['/reservations', reservationId]);
    }
  }

  openGallery(index = 0): void {
    this.galleryIndex = index;
    this.showGallery = true;
  }

  openGalleryByUrl(url: string): void {
    const images = this.galleryImages();
    const index = images.findIndex(img => img.url === url);
    this.openGallery(index >= 0 ? index : 0);
  }

  // ---- La web pública ----------------------------------------------------

  /** Qué foto se está publicando o retirando ahora mismo. */
  publishing = signal<string | null>(null);

  canPublishPhotos(): boolean {
    return this.permissions.can('publishPublicWeb');
  }

  /**
   * Las publicadas, con su URL ya compuesta.
   *
   * ⚠️ Método y **no `computed()`**: `vehicle` es una propiedad normal, no una
   * señal, así que un `computed` que la leyera se evaluaría una vez y se
   * quedaría cacheado — publicar una foto no cambiaría la lista hasta recargar.
   */
  publicPhotoUrls(): Array<{ file: string; url: string }> {
    const v = this.vehicle;
    if (!v?.id || !v.publicPhotos?.length) return [];
    const id = v.id;
    return v.publicPhotos.map((p: PublicVehiclePhoto) => ({
      file: p.file,
      url: this.vehicleService.publicPhotoUrl(id, p.file)
    }));
  }

  /**
   * Sacar una foto a la web pública.
   *
   * ⚠️ **Se pregunta antes, y con el motivo delante.** Publicar no se deshace
   * del todo: lo que sale queda en cachés y en buscadores aunque después se
   * retire. Y estas galerías guardan fotos de estado —un golpe, un interior
   * sucio— que nadie subió pensando en un escaparate.
   */
  async publishPhoto(image: VehicleImage, event: Event): Promise<void> {
    // El contenedor abre la galería al pulsar; sin esto, publicar la abriría.
    event.stopPropagation();
    if (!this.vehicle?.id) return;

    const ok = await this.confirm.ask({
      title: 'vehicles.photos.publishConfirmTitle',
      message: 'vehicles.photos.publishConfirmMessage'
    });
    if (!ok) return;

    this.publishing.set(image.path);
    try {
      const foto = await this.vehicleService.publishPhoto(this.vehicle.id, image.path);
      this.vehicle = {
        ...this.vehicle,
        publicPhotos: [...(this.vehicle.publicPhotos || []), foto]
      };

      this.notifications.success('vehicles.photos.published');
    } catch (error) {
      console.error('Error publicando la foto:', error);
      /**
       * El servicio lanza claves i18n —«no se pudo leer la imagen», «ya hay
       * doce»—, así que se enseña la suya cuando la hay. Un `catch` mudo aquí
       * dejaría al operador pulsando sin que pasara nada.
       */
      const clave = (error as { message?: string })?.message || '';
      this.notifications.error(
        clave.startsWith('vehicles.') ? clave : 'vehicles.photos.publishFailed'
      );
    } finally {
      this.publishing.set(null);
    }
  }

  /** Retirar una foto del escaparate. */
  async unpublishPhoto(file: string): Promise<void> {
    if (!this.vehicle?.id) return;
    this.publishing.set(file);
    try {
      await this.vehicleService.unpublishPhoto(this.vehicle.id, file);
      this.vehicle = {
        ...this.vehicle,
        publicPhotos: (this.vehicle.publicPhotos || []).filter(p => p.file !== file)
      };

    } catch (error) {
      console.error('Error retirando la foto:', error);
      this.notifications.error('vehicles.photos.unpublishFailed');
    } finally {
      this.publishing.set(null);
    }
  }

  closeGallery(): void {
    this.showGallery = false;
  }

  getStatusLabel(status: VehicleStatus): string {
    return this.t(VEHICLE_STATUS_LABELS[status], status);
  }

  getCategoryLabel(category: string): string {
    return this.t(VEHICLE_CATEGORY_LABELS[category as keyof typeof VEHICLE_CATEGORY_LABELS], category);
  }

  getFuelLabel(fuel: string): string {
    return this.t(FUEL_TYPE_LABELS[fuel as keyof typeof FUEL_TYPE_LABELS], fuel);
  }

  getTransmissionLabel(trans: string): string {
    return this.t(TRANSMISSION_LABELS[trans as keyof typeof TRANSMISSION_LABELS], trans);
  }

  getBodyTypeLabel(body: BodyType): string {
    return this.t(BODY_TYPE_LABELS[body], body);
  }

  getPricingRuleLabel(rule: VehiclePricingRule): string {
    if (rule.label) return rule.label;
    if (rule.maxDays === null) return `+${rule.minDays} días`;
    if (rule.minDays === rule.maxDays) return `${rule.minDays} día`;
    return `${rule.minDays}-${rule.maxDays} días`;
  }

  getStatusClass(status: VehicleStatus): string {
    const map: Record<VehicleStatus, string> = {
      available: 'status-available',
      rented: 'status-rented',
      maintenance: 'status-maintenance',
      out_of_service: 'status-out'
    };
    return map[status] || '';
  }

  openStatusModal(): void {
    this.showStatusModal = true;
  }

  closeStatusModal(): void {
    this.showStatusModal = false;
  }

  /**
   * Reservas de este coche que **todavía no han pasado** y siguen vivas.
   *
   * Es lo que hay que mirar antes de retirarlo de la flota: una reserva cerrada
   * o cancelada no compromete a nadie, una de la semana que viene sí.
   */
  upcomingReservations(): Reservation[] {
    const ahora = Date.now();
    return this.vehicleReservations.filter((r) => {
      if (r.reservationStatus === 'cancelled' || r.reservationStatus === 'closed') return false;
      const recogida = r.pickupDateTime ? toDate(r.pickupDateTime) : null;
      const devolucion = r.returnDateTime ? toDate(r.returnDateTime) : null;
      // Entra la que aún no se ha recogido y la que está en la calle ahora.
      const fin = devolucion && !isNaN(devolucion.getTime()) ? devolucion : recogida;
      return !!fin && !isNaN(fin.getTime()) && fin.getTime() >= ahora;
    });
  }

  /**
   * Cambia el estado del coche.
   *
   * ⚠️ **Retirar un coche con una entrega comprometida avisa, pero no se
   * bloquea.** Vender o dar de baja un vehículo es una decisión del dueño y
   * puede ser urgente; lo que no puede es **no enterarse** de que hay un cliente
   * con fecha. Es el mismo criterio que cerrar una reserva con cargos
   * pendientes: se pregunta con el dato delante y se decide.
   *
   * ⚠️ Y tenía un `.then()` sin `catch`: si el cambio fallaba, la pantalla
   * enseñaba el estado nuevo sin haberse guardado.
   */
  async changeStatus(status: VehicleStatus): Promise<void> {
    if (!this.vehicle?.id) return;

    if (status === 'out_of_service' || status === 'maintenance') {
      const futuras = this.upcomingReservations();
      if (futuras.length) {
        const ok = await this.confirm.ask({
          title: 'vehicles.status.retireTitle',
          message: 'vehicles.status.hasUpcoming',
          params: { count: String(futuras.length) },
          danger: true
        });
        if (!ok) return;
      }
    }

    const anterior = this.vehicle.status;
    try {
      await this.vehicleService.changeStatus(this.vehicle.id, status);
      this.vehicle.status = status;
      this.closeStatusModal();
    } catch (error: any) {
      // El estado de la pantalla vuelve a lo que hay guardado: enseñar el nuevo
      // sin haberlo guardado es peor que no cambiarlo.
      this.vehicle.status = anterior;
      this.notifications.error(error?.message || 'vehicles.errors.statusChange');
    }
  }

  /**
   * Borra el vehículo, sus fotos y sus mantenimientos.
   *
   * ⚠️ **Tenía un `.then()` sin `catch`**: si el borrado fallaba —permiso
   * denegado, un fichero de Storage que se resiste— el operador pulsaba, no
   * pasaba nada y la pantalla no decía por qué. Si una acción puede fallar,
   * tiene que contarlo.
   */
  async deleteVehicle(): Promise<void> {
    if (!this.vehicle?.id) return;
    const ok = await this.confirm.ask({
      title: 'vehicles.deleteTitle',
      message: 'vehicles.deleteConfirm',
      confirmLabel: 'common.delete',
      danger: true
    });
    if (!ok) return;

    this.deleting = true;
    try {
      await this.vehicleService.deleteVehicle(this.vehicle.id);
      this.router.navigate(['/vehicles']);
    } catch (error: any) {
      this.notifications.error(error?.message || 'vehicles.errors.delete');
    } finally {
      this.deleting = false;
    }
  }

  goBack(): void {
    this.router.navigate(['/vehicles']);
  }

  editVehicle(): void {
    if (this.vehicle?.id) {
      this.router.navigate(['/vehicles', this.vehicle.id, 'edit']);
    }
  }

  /**
   * Empezar una reserva de ESTE coche.
   *
   * ⚠️ **Lleva al asistente de siempre, no crea nada aquí.** Es la misma puerta
   * que usa «Convertir en reserva» de una solicitud —el coche viaja en la URL—
   * y con un parámetro menos: sin fechas, el asistente se queda en el paso de
   * fechas con el calendario de disponibilidad de este coche delante. Crear un
   * alquiler es una sola escritura con sus filas de cobro, su disponibilidad y
   * su cliente; duplicar eso desde aquí sería una segunda forma de crear
   * reservas.
   */
  createReservation(): void {
    if (!this.vehicle?.id) return;
    void this.router.navigate(['/reservations/new'], {
      queryParams: { vehicleId: this.vehicle.id }
    });
  }

  trackByIndex(index: number): number {
    return index;
  }
}