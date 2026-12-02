import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { TripPeekService } from '@core/navigation/trip-peek.service';
import { ArcMorph } from '@shared/ui/arc-morph/arc-morph';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { fromEvent } from 'rxjs';
import { filter } from 'rxjs/operators';
import { TripSummary } from '../../models/home.models';
import { HomeStore } from '../../state/home.store';
import { ChartsPeriod, DashboardChartsView } from '../../ui/dashboard-charts/dashboard-charts';
import { cityCoordinates } from '@shared/geo/city-coordinates';
import { MapRoute, MapTruck, TruckMap } from '@shared/ui/truck-map/truck-map';

const dayFormat = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' });
const longFormat = new Intl.DateTimeFormat('es-PE', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});
const INCIDENT_TYPES: Record<string, string> = {
  BREAKDOWN: 'Avería',
  DELAY: 'Retraso',
  OTHER: 'Otra',
};

/** Panel de la empresa como el lienzo: mapa de los camiones en ruta, pendientes y viajes de hoy. */
@Component({
  selector: 'app-home-page',
  providers: [HomeStore],
  imports: [ArcMorph, DashboardChartsView, RouterLink, StatePanel, TruckMap],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage {
  /** Abre el viaje en su tarjeta, crecida desde la fila o la ficha del mapa. */
  protected readonly tripPeek = inject(TripPeekService);

  protected readonly store = inject(HomeStore);
  protected readonly todayLabel = longFormat.format(new Date()).replace(',', '');
  protected readonly selectedTripId = signal<string | null>(null);
  protected readonly chartsOpen = signal(false);
  protected readonly chartsPeriod = signal<ChartsPeriod>('month');

  protected openCharts(): void {
    this.setChartsPeriod(this.chartsPeriod());
    this.chartsOpen.set(true);
  }

  /** Este mes, el mes anterior o los últimos tres meses, siempre hasta un día cerrado. */
  protected setChartsPeriod(period: ChartsPeriod): void {
    this.chartsPeriod.set(period);
    const today = new Date();
    const iso = (date: Date) =>
      `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const year = today.getFullYear();
    const month = today.getMonth();
    if (period === 'previous') {
      this.store.loadCharts(iso(new Date(year, month - 1, 1)), iso(new Date(year, month, 0)));
    } else if (period === 'quarter') {
      this.store.loadCharts(iso(new Date(year, month - 2, 1)), iso(today));
    } else {
      this.store.loadCharts(iso(new Date(year, month, 1)), iso(today));
    }
  }

  protected readonly trucks = computed<readonly MapTruck[]>(() => {
    const incidentTrips = new Set(this.store.incidents().map((item) => item.tripId));
    return this.store.located().map((item) => ({
      tripId: item.tripId,
      latitude: item.latitude!,
      longitude: item.longitude!,
      label: this.store.plate(item.vehicleId) ?? item.code,
      alert: incidentTrips.has(item.tripId),
    }));
  });

  /** Recorrido de cada viaje en ruta cuyas ciudades se conocen. */
  protected readonly routes = computed<readonly MapRoute[]>(() =>
    this.store.inRoute().flatMap((trip) => {
      const from = cityCoordinates(trip.origin);
      const to = cityCoordinates(trip.destination);
      return from && to
        ? [{ from, to, origin: trip.origin, destination: trip.destination, tripId: trip.id }]
        : [];
    }),
  );

  protected readonly inRouteCount = computed(() => {
    const count = this.store.inRoute().length;
    return count === 1 ? '1 camión' : `${count} camiones`;
  });

  protected readonly notSharedLabel = computed(() => {
    const count = this.store.notShared().length;
    return count === 1 ? '1 sin ubicación' : `${count} sin ubicación`;
  });

  /** Viaje de la tarjeta: el elegido en el mapa o el primero que compartió su ubicación. */
  protected readonly selected = computed(() => {
    const located = this.store.located();
    const chosen = located.find((item) => item.tripId === this.selectedTripId()) ?? located[0];
    const fallback = this.store.inRoute()[0];
    const tripId = chosen?.tripId ?? fallback?.id;
    if (!tripId) return null;
    const trip = this.store.tripById(tripId);
    const code = trip?.code ?? chosen?.code ?? '';
    const parts = [
      this.store.driverName(trip?.driverId ?? null),
      this.store.plate(trip?.vehicleId ?? chosen?.vehicleId ?? null),
      chosen?.recordedAt ? since(chosen.recordedAt) : 'Ubicación no compartida',
    ].filter(Boolean);
    return {
      tripId,
      code,
      route: trip ? this.route(trip) : code,
      detail: parts.join(' · '),
    };
  });

  protected readonly nextDepartureLabel = computed(() => {
    const next = this.store.nextDeparture();
    return next
      ? `Próxima salida: ${this.route(next)}, ${this.day(next)}`
      : 'Sin salidas programadas';
  });

  protected readonly pendingExpensesLabel = computed(() => {
    const count = this.store.metrics()?.pendingExpenses;
    if (count === undefined) return '—';
    return count === 1 ? '1 gasto' : `${count} gastos`;
  });

  protected readonly pendingSettlementsLabel = computed(() => {
    const count = this.store.metrics()?.pendingSettlements;
    return count === undefined ? '—' : `${count} por cerrar`;
  });

  protected readonly maintenanceTile = computed(() => {
    const first = this.store.maintenance()[0];
    if (!first) return { value: 'Al día', hint: 'Sin mantenimientos vencidos', tone: 'none' };
    const overdue = first.state === 'OVERDUE';
    const extra = this.store.maintenance().length - 1;
    return {
      value: first.plateNumber,
      hint:
        `${overdue ? 'Vencido el' : 'Vence el'} ${shortDate(first.nextMaintenanceDate)}` +
        (extra > 0 ? ` y ${extra} más` : ''),
      tone: overdue ? 'danger' : 'wait',
    };
  });

  protected readonly incidentTile = computed(() => {
    const incidents = this.store.incidents();
    const count = this.store.metrics()?.incidents.openCount ?? incidents.length;
    const first = incidents[0];
    const hint = first
      ? [INCIDENT_TYPES[first.type] ?? first.type, this.store.plate(first.vehicleId)]
          .filter(Boolean)
          .join(' · ')
      : 'Sin incidencias abiertas';
    return {
      value: count === 1 ? '1 abierta' : `${count} abiertas`,
      hint,
      open: count > 0,
    };
  });

  constructor() {
    this.store.load();
    fromEvent(document, 'visibilitychange')
      .pipe(
        filter(() => document.visibilityState === 'visible'),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.store.refresh());
  }

  protected route(trip: TripSummary): string {
    return `${trip.origin} a ${trip.destination}`;
  }

  protected day(trip: TripSummary): string {
    return trip.departureDate === this.store.today() ? 'hoy' : shortDate(trip.departureDate);
  }

  protected who(trip: TripSummary): string {
    if (!trip.driverId) return 'sin conductor';
    return this.store.driverName(trip.driverId) ?? 'conductor asignado';
  }

  protected rowEnd(trip: TripSummary): string {
    switch (trip.status) {
      case 'IN_ROUTE':
        return 'En ruta';
      case 'FINISHED':
        return 'Terminado';
      case 'SETTLED':
        return 'Liquidado';
      default:
        return `Sale ${this.day(trip)}`;
    }
  }
}

function shortDate(iso: string): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return dayFormat.format(new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)).replace('.', '');
}

/** "hace 4 min" a partir de la hora del punto. */
function since(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'ahora';
  if (minutes < 60) return `hace ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `hace ${hours} h` : `hace ${Math.round(hours / 24)} d`;
}
