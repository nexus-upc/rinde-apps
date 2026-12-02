import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, interval } from 'rxjs';
import { ToastService } from '@core/feedback/toast.service';
import { problemMessage } from '@core/http/problem-message';
import { TripApi } from '../data-access/trip-api';
import {
  RegisterAdvancePayload,
  TripAdvance,
  TripConsolidatedSummary,
  TripExpense,
  TripLocation,
} from '../models/trip.models';

/** Estado del detalle consolidado de un viaje (contrato C1 — S4-11/S4-15). */
@Injectable()
export class TripDetailStore {
  private readonly api = inject(TripApi);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly tripIdState = signal('');
  private readonly loadState = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly errorState = signal('');
  private readonly summaryState = signal<TripConsolidatedSummary | null>(null);
  private readonly expensesState = signal<readonly TripExpense[] | null>(null);
  private readonly advancesState = signal<readonly TripAdvance[]>([]);
  private readonly locationState = signal<TripLocation | null>(null);
  private readonly showAdvanceFormState = signal(false);
  private readonly advancePendingState = signal(false);
  private readonly advanceErrorState = signal<string | null>(null);
  private readonly advanceResetCounterState = signal(0);

  readonly state = this.loadState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly summary = this.summaryState.asReadonly();
  /** Null mientras carga o si Expense no respondió; el resumen sigue disponible. */
  readonly expenses = this.expensesState.asReadonly();
  /** Última posición del camión; null si el viaje no envía ubicación o Trip no respondió. */
  readonly location = this.locationState.asReadonly();
  /** Adelanto entregado: el de la liquidación si ya existe; antes, la suma de los registrados. */
  readonly advance = computed(() => {
    const summary = this.summaryState();
    if (summary?.advanceAmount != null) {
      return { amount: summary.advanceAmount, method: summary.advanceDeliveryMethod };
    }
    const advances = this.advancesState();
    if (advances.length === 0) return null;
    return {
      amount: advances.reduce((total, item) => total + item.amount, 0),
      method: advances[advances.length - 1]?.deliveryMethod ?? null,
    };
  });
  readonly showAdvanceForm = this.showAdvanceFormState.asReadonly();
  readonly advancePending = this.advancePendingState.asReadonly();
  readonly advanceError = this.advanceErrorState.asReadonly();
  readonly advanceResetCounter = this.advanceResetCounterState.asReadonly();

  /** El adelanto solo se registra antes de que el viaje salga (regla de Settlement). */
  readonly canRegisterAdvance = computed(() => {
    const status = this.summaryState()?.status;
    return status === 'SCHEDULED' || status === 'ASSIGNED';
  });
  /** Montos por estado para las etiquetas de la sección de gastos. */
  readonly expenseTotals = computed(() => {
    const totals = { approved: 0, pending: 0, observed: 0 };
    for (const expense of this.expensesState() ?? []) {
      if (expense.status === 'APPROVED') totals.approved += expense.amount;
      else if (expense.status === 'OBSERVED') totals.observed += expense.amount;
      else if (expense.status === 'REGISTERED' || expense.status === 'PENDING_SUPPORT')
        totals.pending += expense.amount;
    }
    return totals;
  });
  readonly primaryAction = computed<'expenses' | 'settlement'>(() =>
    (this.summaryState()?.pendingReviewCount ?? 0) > 0 ? 'expenses' : 'settlement',
  );

  constructor() {
    // Con el viaje en ruta, la posición del camión se actualiza sola mientras la ficha está abierta.
    interval(10_000)
      .pipe(
        filter(() => typeof document === 'undefined' || !document.hidden),
        filter(() => this.summaryState()?.status === 'IN_ROUTE'),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.loadLocation(this.tripIdState()));
  }

  load(tripId: string): void {
    // Al recargar el mismo viaje se conserva lo que se ve; solo la primera carga muestra la espera.
    const refreshing = this.tripIdState() === tripId && this.summaryState() !== null;
    this.tripIdState.set(tripId);
    if (!refreshing) this.loadState.set('loading');
    this.errorState.set('');
    this.loadExpenses(tripId);
    this.loadAdvances(tripId);
    this.loadLocation(tripId);
    this.api
      .getTripSummary(tripId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary) => {
          this.summaryState.set(summary);
          this.loadState.set('ready');
        },
        error: (error: unknown) => {
          this.errorState.set(
            problemMessage(error, 'No se pudo cargar el detalle del viaje. Intente nuevamente.'),
          );
          this.loadState.set('error');
        },
      });
  }

  private loadLocation(tripId: string): void {
    this.api
      .getLatestLocations()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (locations) => {
          const found = locations.find(
            (item) => item.tripId === tripId && item.latitude != null && item.longitude != null,
          );
          this.locationState.set(found ?? null);
        },
        error: () => this.locationState.set(null),
      });
  }

  private loadAdvances(tripId: string): void {
    this.api
      .getTripAdvances(tripId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (advances) => this.advancesState.set(advances),
        error: () => this.advancesState.set([]),
      });
  }

  private loadExpenses(tripId: string): void {
    this.api
      .getTripExpenses(tripId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (expenses) =>
          this.expensesState.set(
            [...expenses].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          ),
        error: () => this.expensesState.set(null),
      });
  }

  openAdvanceForm(): void {
    this.showAdvanceFormState.set(true);
    this.advanceErrorState.set(null);
  }

  closeAdvanceForm(): void {
    this.showAdvanceFormState.set(false);
    this.advanceErrorState.set(null);
  }

  registerAdvance(payload: RegisterAdvancePayload): void {
    if (this.advancePendingState()) return;
    const tripId = this.tripIdState();
    if (!tripId) return;

    this.advancePendingState.set(true);
    this.advanceErrorState.set(null);

    this.api
      .registerAdvance(tripId, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.advancePendingState.set(false);
          this.showAdvanceFormState.set(false);
          this.advanceResetCounterState.update((c) => c + 1);
          this.toasts.show('Adelanto registrado exitosamente.');
          this.load(tripId);
        },
        error: (error: unknown) => {
          this.advancePendingState.set(false);
          this.advanceErrorState.set(
            problemMessage(error, 'No se pudo registrar el adelanto. Intente nuevamente.'),
          );
        },
      });
  }
}
