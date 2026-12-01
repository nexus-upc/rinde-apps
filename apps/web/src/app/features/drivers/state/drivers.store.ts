import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RequestAction } from '@core/async/request-action';
import { ToastService } from '@core/feedback/toast.service';
import { DriversApi } from '../data-access/drivers-api';
import {
  CreateDriverPayload,
  Driver,
  DriverActivity,
  DriverEligibility,
  DriverTrip,
  DriverTripLocation,
  DriverUserAccount,
} from '../models/driver.models';

/** Gestión de estado para el módulo de Conductores: listado, alta y selector de cuentas DRIVER. */
@Injectable()
export class DriversStore {
  private readonly api = inject(DriversApi);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly loadAction = new RequestAction(this.destroyRef);
  readonly createAction = new RequestAction(this.destroyRef);
  private readonly accountsAction = new RequestAction(this.destroyRef);
  private readonly eligibilityAction = new RequestAction(this.destroyRef);

  private readonly driversState = signal<readonly Driver[]>([]);
  private readonly loadState = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly creatingState = signal(false);

  private readonly accountsState = signal<readonly DriverUserAccount[]>([]);

  private readonly selectedDriverState = signal<Driver | null>(null);
  private readonly selectedEligibilityState = signal<DriverEligibility | null>(null);
  private readonly eligibilityState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');

  readonly drivers = this.driversState.asReadonly();
  readonly state = this.loadState.asReadonly();
  readonly error = this.loadAction.error;
  readonly creating = this.creatingState.asReadonly();

  private readonly tripsState = signal<readonly DriverTrip[] | null>(null);
  private readonly locationsState = signal<readonly DriverTripLocation[]>([]);

  readonly selectedDriver = this.selectedDriverState.asReadonly();
  /** Viaje actual, viajes del mes y últimos viajes del conductor abierto; null si Trip no respondió. */
  readonly selectedActivity = computed<DriverActivity | null>(() => {
    const driver = this.selectedDriverState();
    const trips = this.tripsState();
    if (!driver || !trips) return null;
    const own = trips
      .filter((trip) => trip.driverId === driver.id)
      .sort((a, b) => b.departureDate.localeCompare(a.departureDate));
    const current = own.find((trip) => trip.status === 'IN_ROUTE') ?? null;
    const month = new Date().toISOString().slice(0, 7);
    const location = current
      ? this.locationsState().find((item) => item.tripId === current.id)
      : undefined;
    return {
      current,
      currentPosition:
        location?.latitude != null && location.longitude != null
          ? [location.longitude, location.latitude]
          : null,
      currentRecordedAt: location?.recordedAt ?? null,
      monthCount: own.filter((trip) => trip.departureDate.startsWith(month)).length,
      recent: own.filter((trip) => trip !== current).slice(0, 3),
    };
  });
  readonly selectedEligibility = this.selectedEligibilityState.asReadonly();
  readonly eligibilityLoadState = this.eligibilityState.asReadonly();
  readonly eligibilityError = this.eligibilityAction.error;

  /** Solo expone cuentas con rol DRIVER en estado ACTIVE para el selector reactivo. */
  readonly activeAccounts = computed(() =>
    this.accountsState().filter((account) => account.status === 'ACTIVE'),
  );

  readonly countLabel = computed(() => {
    const len = this.driversState().length;
    return len === 1 ? '1 conductor' : `${len} conductores`;
  });

  load(): void {
    this.loadState.set('loading');
    this.loadAction.run(this.api.getDrivers(), {
      onSuccess: (drivers) => {
        this.driversState.set(drivers);
        this.loadState.set('ready');
      },
      onError: () => this.loadState.set('error'),
      errorMessage: 'No se pudo cargar la lista de conductores. Intente nuevamente.',
    });
    this.loadAccounts();
  }

  loadAccounts(): void {
    this.accountsAction.run(this.api.getDriverAccounts(), {
      onSuccess: (accounts) => {
        this.accountsState.set(accounts);
      },
      errorMessage: 'No se pudieron consultar las cuentas de conductor.',
    });
  }

  openCreate(): void {
    this.createAction.clearError();
    this.creatingState.set(true);
    this.loadAccounts();
  }

  closeCreate(): void {
    if (!this.createAction.pending()) {
      this.creatingState.set(false);
    }
  }

  createDriver(payload: CreateDriverPayload): void {
    this.createAction.run(this.api.createDriver(payload), {
      onSuccess: (driver) => {
        this.driversState.update((current) => [driver, ...current]);
        this.creatingState.set(false);
        this.toasts.show(`Conductor ${driver.fullName} registrado exitosamente.`);
      },
      errorMessage: 'No se pudo registrar al conductor. Verifique los datos ingresados.',
    });
  }

  openDriverDetail(driver: Driver): void {
    this.selectedDriverState.set(driver);
    this.loadActivity();
    this.selectedEligibilityState.set(null);
    this.eligibilityState.set('loading');

    this.eligibilityAction.run(this.api.getEligibility(driver.id), {
      onSuccess: (eligibility) => {
        this.selectedEligibilityState.set(eligibility);
        this.eligibilityState.set('ready');
      },
      onError: () => {
        this.eligibilityState.set('error');
      },
      errorMessage: 'Estado de elegibilidad no disponible.',
    });
  }

  /** Viajes y ubicaciones para la ficha; si fallan, la ficha muestra solo los datos del conductor. */
  private loadActivity(): void {
    this.api
      .getTrips()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (trips) => this.tripsState.set(trips),
        error: () => this.tripsState.set(null),
      });
    this.api
      .getLatestLocations()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (locations) => this.locationsState.set(locations),
        error: () => this.locationsState.set([]),
      });
  }

  closeDriverDetail(): void {
    this.selectedDriverState.set(null);
    this.selectedEligibilityState.set(null);
    this.eligibilityState.set('idle');
  }
}
