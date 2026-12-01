import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '@core/feedback/toast.service';
import { problemMessage } from '@core/http/problem-message';
import { TripApi } from '../data-access/trip-api';
import { RegisterAdvancePayload, TripConsolidatedSummary } from '../models/trip.models';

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
  private readonly showAdvanceFormState = signal(false);
  private readonly advancePendingState = signal(false);
  private readonly advanceErrorState = signal<string | null>(null);
  private readonly advanceResetCounterState = signal(0);

  readonly state = this.loadState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly summary = this.summaryState.asReadonly();
  readonly showAdvanceForm = this.showAdvanceFormState.asReadonly();
  readonly advancePending = this.advancePendingState.asReadonly();
  readonly advanceError = this.advanceErrorState.asReadonly();
  readonly advanceResetCounter = this.advanceResetCounterState.asReadonly();

  readonly hasExpenses = computed(() => (this.summaryState()?.expenseCount ?? 0) > 0);
  readonly hasIncidents = computed(() => (this.summaryState()?.openIncidents.length ?? 0) > 0);
  readonly isEmpty = computed(() => !this.hasExpenses() && !this.hasIncidents());
  readonly primaryAction = computed<'expenses' | 'settlement'>(() =>
    (this.summaryState()?.pendingReviewCount ?? 0) > 0 ? 'expenses' : 'settlement',
  );

  load(tripId: string): void {
    this.tripIdState.set(tripId);
    this.loadState.set('loading');
    this.errorState.set('');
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
