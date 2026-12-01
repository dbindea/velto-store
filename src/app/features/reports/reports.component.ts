import { DatePickerDirective } from '@shared/directives/date-picker.directive';
import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, effect, inject, signal } from '@angular/core';
import { TranslatePipe } from '@shared/pipes/translate.pipe';
import { TranslateService } from '@core/i18n/translate.service';
import { NotificationService } from '@core/notifications/notification.service';
import { AnalyticsService, AnalyticsData } from '@features/reports/services/analytics.service';
import { WebAnalyticsService, type ResumenDeVisitas } from '@features/reports/services/web-analytics.service';
import { LineChartComponent, LineSeries } from '@shared/components/charts/line-chart.component';
import { DonutChartComponent, DonutSlice } from '@shared/components/charts/donut-chart.component';
import { BarChartComponent, BarRow } from '@shared/components/charts/bar-chart.component';
import { Reservation } from '@shared/models/reservation.model';
import { DEFAULT_VAT_RATE } from '@shared/utils/pricing.util';
import { roundMoney } from '@shared/utils/payment-summary.util';
import { toDate } from '@shared/utils/reservation-date.util';
import {
  DateRange,
  collaboratorOutgoings,
  collaboratorPending,
  daysInRange,
  monthlyRevenue,
  netFromGross,
  occupancy,
  repeatClientStats,
  revenueByMethod,
  revenueByVehicle,
  revenuePayments,
  revenuePerRentalDay,
  sumPaid,
  topClients,
  vatRateOf,
  yearToDate
} from '@shared/utils/analytics.util';
import { ClearInputDirective } from '@shared/directives/clear-input.directive';

/**
 * Los meses del eje, en el idioma de la plataforma.
 *
 * ⚠️ **No son doce claves de i18n por idioma.** Un mes abreviado lo sabe el
 * navegador y lo declina bien en los tres idiomas; escribirlos a mano son 36
 * cadenas que hay que mantener y que solo pueden empeorar. Es el mismo criterio
 * que el selector de países, que sale de `Intl.DisplayNames`.
 */
function mesesAbreviados(idioma: string): string[] {
  const fmt = new Intl.DateTimeFormat(idioma, { month: 'short' });
  return Array.from({ length: 12 }, (_, m) => fmt.format(new Date(2024, m, 1)));
}

/**
 * La salud del negocio de un vistazo.
 *
 * ⚠️ **Lo que se cuenta como ingreso lo decide `analytics.util.ts`, no esta
 * pantalla.** Aquí solo se compone y se pinta: si la definición viviera también
 * aquí, habría dos y el día que discreparan nadie sabría cuál manda.
 *
 * ⚠️ **Y las bases de los números no son la misma en todo.** Los ingresos y los
 * gastos se cuentan **cuando el dinero se mueve**; las comisiones, **cuando se
 * devengan** aunque no estén pagadas — decisión de Dorel del 10 de septiembre de
 * 2026, por prudencia: nunca creerse más rico de lo que uno es. Mezclar dos
 * criterios es legítimo mientras se diga, y por eso la cifra de beneficio lleva
 * su explicación al lado en vez de aparecer sola.
 */
@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, TranslatePipe, LineChartComponent, DonutChartComponent, BarChartComponent, DatePickerDirective, ClearInputDirective],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss'
})
export class ReportsComponent implements OnInit {
  private analytics = inject(AnalyticsService);
  private webAnalytics = inject(WebAnalyticsService);
  private notifications = inject(NotificationService);
  private translate = inject(TranslateService);

  readonly loading = signal(true);
  private readonly data = signal<AnalyticsData | null>(null);

  /** El rango por defecto: del 1 de enero hasta hoy, como pidió Dorel. */
  readonly range = signal<DateRange>(yearToDate());
  readonly topLimit = signal(10);

  // --- Filtro --------------------------------------------------------------

  /**
   * ⚠️ **Un campo vaciado se REPINTA con lo que el informe está usando.**
   *
   * El informe no admite un rango abierto —`DateRange` declara `from` y `to`
   * como `Date`, y de ahí cuelgan la ocupación, la facturación mensual y el
   * beneficio—, así que un vacío no se puede aceptar. Pero descartarlo a secas
   * con `if (!v) return` dejaba algo peor: **el campo se quedaba en blanco y
   * los números seguían saliendo del rango viejo**. El operador leía «Desde:
   * (vacío)» como «sin límite inferior» mientras todas las cifras se
   * calculaban desde el 1 de enero.
   *
   * Y se quedaba en blanco **para siempre**: `[value]` es un binding de una
   * vía, así que Angular solo reescribe el DOM cuando la expresión cambia, y
   * aquí no cambia — ni pulsando «Este año».
   *
   * Era invisible mientras la única forma de vaciar un `input[type=date]` era
   * no tenerla; con el aspa está a un toque.
   */
  setFrom(v: string, campo: HTMLInputElement): void {
    if (!v) {
      campo.value = this.dateInput(this.range().from);
      return;
    }
    this.range.set({ ...this.range(), from: new Date(`${v}T00:00:00`) });
  }

  setTo(v: string, campo: HTMLInputElement): void {
    if (!v) {
      campo.value = this.dateInput(this.range().to);
      return;
    }
    const to = new Date(`${v}T00:00:00`);
    to.setHours(23, 59, 59, 999);
    this.range.set({ ...this.range(), to });
  }

  resetRange(): void {
    this.range.set(yearToDate());
    this.topLimit.set(10);
  }

  dateInput(d: Date): string {
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }

  /**
   * ⚠️ **El panel de visitas tiene que seguir al filtro de fechas, y no lo
   * hacía.** Todo el dinero se recalcula en memoria al mover el rango —son
   * `computed()`, y por eso cambiar de periodo cuesta CERO lecturas—, pero las
   * visitas son la ÚNICA consulta de esta pantalla acotada por fecha en el
   * propio Firestore, así que hay que volver a pedirlas. Sin esto, la pantalla
   * decía «del 1 al 30 de junio» y enseñaba debajo los visitantes, el embudo y
   * las rutas de todo el año: mentía sin decirlo.
   *
   * ⚠️ **Y se vuelve a PEDIR, no se carga la colección entera para filtrarla en
   * memoria como el resto.** `webAnalytics` crece 365 documentos al año —hoy ya
   * es la colección más leída de esta pantalla— y es la única que tiene un
   * índice de rango que funciona de verdad: las fechas de reserva están
   * guardadas como MAPA, y ahí un `where` de rango no devuelve ni un documento.
   */
  private readonly refrescarVisitas = effect(() => {
    this.range();
    void this.cargarVisitas();
  });

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.data.set(await this.analytics.load());
    } catch {
      this.notifications.error('reports.errors.loadFailed', { retry: () => void this.load() });
    } finally {
      this.loading.set(false);
    }
  }

  // --- Visitas de la web pública -------------------------------------------

  readonly visitas = signal<ResumenDeVisitas | null>(null);

  /**
   * ⚠️ **Se carga aparte y su fallo NO tumba Informes.** Las visitas son lo
   * accesorio de esta pantalla: que no se puedan leer no puede dejar sin ver el
   * beneficio, los cobros ni los gastos, que es a lo que se viene. Por eso va
   * fuera del `try` de arriba y con su propio aviso.
   */
  private async cargarVisitas(): Promise<void> {
    try {
      const r = this.range();
      this.visitas.set(await this.webAnalytics.resumen(r.from, r.to));
    } catch {
      this.visitas.set(null);
      this.notifications.error('reports.web.loadFailed', {
        retry: () => void this.cargarVisitas()
      });
    }
  }

  /**
   * La ruta, como se lee.
   *
   * ⚠️ La portada se guarda como `home` porque una clave de mapa no puede
   * llevar `/`; aquí se devuelve la barra, que es lo que el operador reconoce.
   */
  rutaLegible(clave: string): string {
    return clave === 'home' ? '/' : `/${clave}`;
  }

  // --- Ingresos ------------------------------------------------------------

  private readonly revenueRows = computed(() => {
    const d = this.data();
    return d ? revenuePayments(d.payments, this.range()) : [];
  });

  /** Lo cobrado, IVA incluido. Es lo que ha entrado en la cuenta. */
  readonly grossRevenue = computed(() => sumPaid(this.revenueRows()));

  /**
   * La base imponible **estimada**.
   *
   * ⚠️ **Estimada, y la pantalla lo dice.** El tipo se lee del congelado en cada
   * reserva, pero un cobro libre no tiene reserva y los cargos extra todavía no
   * llevan desglose de IVA: ahí se aplica el tipo general. Presentarla como dato
   * fiscal sería dar por exacta una cifra que no lo es — y para lo fiscal están
   * las facturas.
   */
  readonly netRevenue = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const porId = new Map(d.reservations.filter((r) => r.id).map((r) => [r.id!, r]));
    const total = this.revenueRows().reduce(
      (t, p) => t + netFromGross(Number(p.paidAmount) || 0, vatRateOf(p, porId, DEFAULT_VAT_RATE)),
      0
    );
    return roundMoney(total);
  });

  readonly vatCollected = computed(() => roundMoney(this.grossRevenue() - this.netRevenue()));

  // --- Salidas -------------------------------------------------------------

  /** Gastos del periodo, por su fecha. */
  readonly expenses = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const r = this.range();
    return roundMoney(
      d.expenses
        .filter((e) => {
          const f = e.date ? toDate(e.date) : null;
          return f && !isNaN(f.getTime()) && f >= r.from && f <= r.to;
        })
        .reduce((t, e) => t + (Number(e.amount) || 0), 0)
    );
  });

  /**
   * El mantenimiento, que **no vive en `expenses`**.
   *
   * ⚠️ Un gasto de taller se registra en `vehicleMaintenance` y el módulo de
   * Gastos lo lee y lo suma; escribirlo en los dos sitios daría dos fuentes de
   * verdad para el mismo euro. Aquí se hace lo mismo.
   */
  readonly maintenanceCost = computed(() => {
    const d = this.data();
    if (!d) return 0;
    const r = this.range();
    return roundMoney(
      d.maintenance
        .filter((m) => {
          const f = m.performedAtDate ? toDate(m.performedAtDate) : null;
          return f && !isNaN(f.getTime()) && f >= r.from && f <= r.to;
        })
        .reduce((t, m) => t + (Number(m.cost) || 0), 0)
    );
  });

  /**
   * Lo que se les debe a los colaboradores en el periodo, **devengado** y
   * separado por motivo.
   *
   * ⚠️ **El cálculo vive en `analytics.util.ts`**, que es la única autoridad:
   * aquí solo se le pasan los datos. Sumarlo en la pantalla sería un segundo
   * sitio donde vive la definición de «lo que sale», y es justo lo que esta
   * pantalla lleva escrito que no hace.
   *
   * ⚠️ **Incluye el reparto devengado que aún no se ha reconocido.** Desde la
   * entrega 3 ese dinero vive derivado de la reserva cerrada hasta que un
   * administrador lo apunta; mirando solo `collaboratorSales`, no se restaría y
   * el beneficio saldría inflado con una cifra perfectamente creíble.
   */
  readonly collaboratorOut = computed(() => {
    const d = this.data();
    if (!d) return { referral: 0, ownerShare: 0, total: 0 };
    return collaboratorOutgoings(d.commissions, d.reservations, this.range());
  });

  /** Solo las comisiones por traer clientes. */
  readonly commissions = computed(() => this.collaboratorOut().referral);

  /**
   * Solo el reparto a los dueños de los coches cedidos.
   *
   * ⚠️ **Va en su propia línea y no sumado a las comisiones.** Son dos cosas que
   * se pactan, se liquidan y se justifican distinto —una lleva detrás una
   * factura del propietario y la otra no—, y un informe que las funda no permite
   * responder a «¿cuánto me cuestan los coches que no son míos?».
   */
  readonly ownerShares = computed(() => this.collaboratorOut().ownerShare);

  readonly totalOut = computed(() =>
    roundMoney(
      this.expenses() + this.maintenanceCost() + this.commissions() + this.ownerShares()
    )
  );

  /**
   * Lo que queda.
   *
   * ⚠️ Se calcula sobre la **base sin IVA**: el IVA cobrado no es beneficio, es
   * dinero de Hacienda que la empresa recauda y entrega. Restarlo de los gastos
   * sin quitarlo de los ingresos inflaría el resultado en un 21 %.
   */
  readonly profit = computed(() => roundMoney(this.netRevenue() - this.totalOut()));

  readonly margin = computed(() => {
    const base = this.netRevenue();
    return base > 0 ? this.profit() / base : 0;
  });

  // --- Pendiente de cobro --------------------------------------------------

  /**
   * ⚠️ **Va aparte del beneficio, no dentro.** Es dinero que se espera, no que
   * se tiene; sumarlo a los ingresos convertiría una promesa en caja.
   */
  readonly outstanding = computed(() => {
    const d = this.data();
    if (!d) return 0;
    return roundMoney(
      d.payments
        .filter((p) => p.status === 'pending' || p.status === 'partial')
        .filter((p) => p.type !== 'deposit')
        .reduce((t, p) => t + Math.max(0, (Number(p.amount) || 0) - (Number(p.paidAmount) || 0)), 0)
    );
  });

  /**
   * Lo que se debe a los colaboradores y aún no ha salido.
   *
   * ⚠️ **Cuenta también el reparto devengado sin reconocer**: no se le puede
   * haber pagado a nadie algo que ni siquiera está apuntado, así que está
   * pendiente por definición. Dejarlo fuera diría que no se debe nada cuando sí.
   */
  readonly commissionsPending = computed(() => {
    const d = this.data();
    if (!d) return 0;
    return collaboratorPending(d.commissions, d.reservations);
  });

  // --- Gráficos ------------------------------------------------------------

  readonly monthLabels = computed(() => mesesAbreviados(this.translate.language()));

  /**
   * Este año contra el pasado.
   *
   * ⚠️ **Los doce meses siempre, y un solo eje.** Dos escalas en un mismo dibujo
   * permiten hacer que dos líneas parezcan lo que uno quiera moviendo un cero.
   */
  readonly yearSeries = computed<LineSeries[]>(() => {
    const d = this.data();
    if (!d) return [];
    const año = this.range().to.getFullYear();
    return [
      { label: `${año}`, values: monthlyRevenue(d.payments, año).map((p) => p.amount) },
      {
        label: `${año - 1}`,
        values: monthlyRevenue(d.payments, año - 1).map((p) => p.amount),
        reference: true
      }
    ];
  });

  readonly methodSlices = computed<DonutSlice[]>(() =>
    revenueByMethod(this.revenueRows()).map((s) => ({
      label: this.translate.translate(`reports.methods.${s.family}`),
      value: s.amount,
      detail: `${s.count}`
    }))
  );

  readonly vehicleRows = computed<BarRow[]>(() => {
    const d = this.data();
    if (!d) return [];
    return revenueByVehicle(this.revenueRows(), d.reservations, this.range())
      .slice(0, 8)
      .map((v) => ({
        label: v.label,
        value: v.revenue,
        detail: `${v.days} ${this.translate.translate(
          v.days === 1 ? 'reports.dayRented' : 'reports.daysRented'
        )}`
      }));
  });

  // --- Clientes ------------------------------------------------------------

  private readonly allClients = computed(() => {
    const d = this.data();
    return d ? topClients(this.revenueRows(), d.reservations, this.range()) : [];
  });

  readonly clients = computed(() => this.allClients().slice(0, this.topLimit()));
  readonly hasMoreClients = computed(() => this.allClients().length > this.topLimit());

  showMoreClients(): void {
    this.topLimit.update((n) => n + 20);
  }

  readonly repeat = computed(() => repeatClientStats(this.allClients()));

  // --- Flota ---------------------------------------------------------------

  readonly occupancyRate = computed(() => {
    const d = this.data();
    if (!d) return 0;
    return occupancy(this.inRangeReservations(), d.vehicleCount, this.range());
  });

  readonly rentalDays = computed(() =>
    this.inRangeReservations().reduce((t, r) => t + (Number(r.totalDays) || 0), 0)
  );

  readonly perRentalDay = computed(() =>
    revenuePerRentalDay(this.grossRevenue(), this.rentalDays())
  );

  readonly rangeDays = computed(() => daysInRange(this.range()));

  readonly vehicleCount = computed(() => this.data()?.vehicleCount ?? 0);

  private inRangeReservations(): Reservation[] {
    const d = this.data();
    if (!d) return [];
    const r = this.range();
    return d.reservations.filter((res) => {
      if (res.reservationStatus === 'cancelled') return false;
      const f = res.pickupDateTime ? toDate(res.pickupDateTime) : null;
      return f && !isNaN(f.getTime()) && f >= r.from && f <= r.to;
    });
  }

  readonly rentals = computed(() => this.inRangeReservations().length);
}
