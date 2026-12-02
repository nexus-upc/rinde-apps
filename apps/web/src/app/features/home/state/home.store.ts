import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { problemMessage } from '@core/http/problem-message';
import { EMPTY, catchError, filter, forkJoin, interval, of, switchMap } from 'rxjs';
import { HomeApi } from '../data-access/home-api';
import {
  DashboardMetrics,
  MaintenanceAlert,
  OpenIncident,
  TripLocation,
  TripSummary,
  WeekDay,
  DashboardCharts,
} from '../models/home.models';

const DAY_LABELS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const PENDING = new Set(['SCHEDULED', 'ASSIGNED']);
const DONE = new Set(['FINISHED', 'SETTLED']);
/** Cada cuánto se vuelve a pedir la posición de los camiones en ruta. */
export const LOCATION_REFRESH_MS = 10_000;

/** Fecha local en AAAA-MM-DD, el mismo formato de departureDate. */
export function isoDay(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function mondayOf(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - ((date.getDay() + 6) % 7));
}

function firstOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function byDeparture(trips: readonly TripSummary[]): TripSummary[] {
  return [...trips].sort((a, b) => a.departureDate.localeCompare(b.departureDate));
}

/** Resumen del día calculado sobre el tablero de viajes; vive con la página de inicio. */
@Injectable()
export class HomeStore {
  private readonly api = inject(HomeApi);
  private readonly chartsState = signal<DashboardCharts | null>(null);
  private readonly chartsLoadState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  private chartsPeriod: { from: string; to: string } | null = null;
  /** Series de los gráficos del panel (C9); se piden al abrir su tarjeta. */
  readonly charts = this.chartsState.asReadonly();
  readonly chartsState$ = this.chartsLoadState.asReadonly();
  private readonly destroyRef = inject(DestroyRef);
  private readonly loadState = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly errorState = signal('');
  private readonly tripsState = signal<readonly TripSummary[]>([]);
  private readonly platesState = signal<ReadonlyMap<string, string>>(new Map());
  private readonly driversState = signal<ReadonlyMap<string, string>>(new Map());
  private readonly locationsState = signal<readonly TripLocation[] | null>(null);
  private readonly alertsState = signal<readonly MaintenanceAlert[]>([]);
  private readonly incidentsState = signal<readonly OpenIncident[]>([]);
  private readonly todayState = signal(new Date());
  private readonly periodFromState = signal(isoDay(firstOfMonth(new Date())));
  private readonly periodToState = signal(isoDay(new Date()));
  private readonly refreshTrigger = signal(0);
  private readonly metricsLoadState = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly metricsData = signal<DashboardMetrics | null>(null);
  readonly state = this.loadState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly trips = this.tripsState.asReadonly();
  readonly periodFrom = this.periodFromState.asReadonly();
  readonly periodTo = this.periodToState.asReadonly();
  readonly metricsState = this.metricsLoadState.asReadonly();
  readonly metrics = this.metricsData.asReadonly();

  readonly today = computed(() => isoDay(this.todayState()));
  /** Null cuando Trip no respondió la consulta de ubicaciones; el mapa lo avisa. */
  readonly locations = this.locationsState.asReadonly();
  readonly located = computed(() =>
    (this.locationsState() ?? []).filter(
      (item) => item.latitude !== null && item.longitude !== null,
    ),
  );
  readonly notShared = computed(() =>
    (this.locationsState() ?? []).filter((item) => item.latitude === null),
  );
  /** Vencidas primero; las próximas solo si no hay vencidas. */
  readonly maintenance = computed(() => {
    const alerts = this.alertsState();
    const overdue = alerts.filter((item) => item.state === 'OVERDUE');
    return overdue.length ? overdue : alerts.filter((item) => item.state === 'DUE_SOON');
  });
  readonly incidents = this.incidentsState.asReadonly();
  readonly inRoute = computed(() => this.tripsState().filter((trip) => trip.status === 'IN_ROUTE'));
  /** Salidas pendientes desde hoy, la más próxima primero. */
  readonly upcoming = computed(() =>
    byDeparture(
      this.tripsState().filter(
        (trip) => PENDING.has(trip.status) && trip.departureDate >= this.today(),
      ),
    ),
  );
  readonly nextDeparture = computed(() => this.upcoming()[0] ?? null);
  /** Lo que sale hoy y lo que sigue en ruta; si no hay nada, las próximas salidas. */
  readonly agenda = computed(() => {
    const today = this.today();
    const current = this.tripsState().filter(
      (trip) => trip.departureDate === today || trip.status === 'IN_ROUTE',
    );
    const rows = current.length ? current : this.upcoming();
    return byDeparture(rows).slice(0, 6);
  });
  readonly agendaIsToday = computed(() =>
    this.tripsState().some(
      (trip) => trip.departureDate === this.today() || trip.status === 'IN_ROUTE',
    ),
  );
  readonly unassigned = computed(() =>
    this.upcoming().filter((trip) => trip.status === 'SCHEDULED'),
  );
  readonly week = computed<readonly WeekDay[]>(() => {
    const monday = mondayOf(this.todayState());
    return DAY_LABELS.map((label, index) => {
      const day = isoDay(
        new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + index),
      );
      return {
        label: day === this.today() ? 'Hoy' : label,
        count: this.tripsState().filter((trip) => trip.departureDate === day).length,
        today: day === this.today(),
        future: day > this.today(),
      };
    });
  });
  readonly weekRange = computed(() => {
    const monday = mondayOf(this.todayState());
    const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
    return { from: isoDay(monday), to: isoDay(sunday) };
  });
  readonly weekTotals = computed(() => {
    const { from, to } = this.weekRange();
    const inWeek = this.tripsState().filter(
      (trip) => trip.departureDate >= from && trip.departureDate <= to,
    );
    return {
      finished: inWeek.filter((trip) => DONE.has(trip.status)).length,
      pending: inWeek.filter((trip) => PENDING.has(trip.status)).length,
      inRoute: inWeek.filter((trip) => trip.status === 'IN_ROUTE').length,
    };
  });

  constructor() {
    toObservable(
      computed(() => ({
        from: this.periodFromState(),
        to: this.periodToState(),
        _r: this.refreshTrigger(),
      })),
    )
      .pipe(
        switchMap(({ from, to }) => {
          this.metricsLoadState.set('loading');
          return this.api.metrics(from, to).pipe(
            catchError(() => {
              this.metricsLoadState.set('error');
              return EMPTY;
            }),
          );
        }),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((data) => {
        this.metricsData.set(data);
        this.metricsLoadState.set('ready');
      });

    // El mapa sigue al camión sin recargar la página; se pausa con la pestaña oculta.
    interval(LOCATION_REFRESH_MS)
      .pipe(
        filter(() => typeof document === 'undefined' || !document.hidden),
        filter(() => this.loadState() === 'ready'),
        switchMap(() => this.api.latestLocations().pipe(catchError(() => EMPTY))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((locations) => this.locationsState.set(locations));
  }

  setPeriod(from: string, to: string): void {
    this.periodFromState.set(from);
    this.periodToState.set(to);
  }

  refresh(): void {
    this.load();
    this.refreshTrigger.update((n) => n + 1);
  }

  /** Placa y conductor de un viaje, con los nombres de Fleet cuando se pudieron consultar. */
  assignment(trip: TripSummary): string | null {
    if (!trip.vehicleId || !trip.driverId) return null;
    const plate = this.platesState().get(trip.vehicleId);
    const driver = this.driversState().get(trip.driverId);
    return plate && driver ? `${plate}, ${driver}` : 'Unidad y conductor asignados';
  }

  plate(vehicleId: string | null): string | null {
    return vehicleId ? (this.platesState().get(vehicleId) ?? null) : null;
  }

  driverName(driverId: string | null): string | null {
    return driverId ? (this.driversState().get(driverId) ?? null) : null;
  }

  tripById(tripId: string): TripSummary | null {
    return this.tripsState().find((trip) => trip.id === tripId) ?? null;
  }

  load(): void {
    // Al volver a la pestaña se actualiza sin ocultar el panel que ya se ve.
    if (this.loadState() !== 'ready') this.loadState.set('loading');
    this.todayState.set(new Date());
    // Sin Fleet el inicio sigue funcionando: solo deja de mostrar placas y nombres.
    forkJoin({
      trips: this.api.trips(),
      vehicles: this.api.vehicles().pipe(catchError(() => of([]))),
      drivers: this.api.drivers().pipe(catchError(() => of([]))),
      locations: this.api.latestLocations().pipe(catchError(() => of(null))),
      alerts: this.api.maintenanceAlerts().pipe(catchError(() => of([]))),
      incidents: this.api.openIncidents().pipe(catchError(() => of([]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ trips, vehicles, drivers, locations, alerts, incidents }) => {
          this.locationsState.set(locations);
          this.alertsState.set(alerts);
          this.incidentsState.set(incidents);
          this.platesState.set(new Map(vehicles.map((item) => [item.id, item.plateNumber])));
          this.driversState.set(new Map(drivers.map((item) => [item.id, item.fullName])));
          this.tripsState.set(trips);
          this.loadState.set('ready');
        },
        error: (error: unknown) => {
          this.errorState.set(problemMessage(error, 'No pudimos cargar los viajes.'));
          this.loadState.set('error');
        },
      });
  }

  loadCharts(from: string, to: string): void {
    this.chartsPeriod = { from, to };
    this.chartsLoadState.set('loading');
    this.api
      .charts({ from, to })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (charts) => {
          this.chartsState.set(charts);
          this.chartsLoadState.set('ready');
        },
        error: () => this.chartsLoadState.set('error'),
      });
  }

  retryCharts(): void {
    if (this.chartsPeriod) this.loadCharts(this.chartsPeriod.from, this.chartsPeriod.to);
  }
}
