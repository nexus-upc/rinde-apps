import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { problemMessage } from '@core/http/problem-message';
import { TripApi } from '../data-access/trip-api';
import { TripConsolidatedSummary } from '../models/trip.models';

/** Estado del detalle consolidado de un viaje (contrato C1 — S4-11). */
@Injectable()
export class TripDetailStore {
  private readonly api = inject(TripApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly loadState = signal<'loading' | 'ready' | 'error'>('loading');
  private readonly errorState = signal('');
  private readonly summaryState = signal<TripConsolidatedSummary | null>(null);

  readonly state = this.loadState.asReadonly();
  readonly error = this.errorState.asReadonly();
  readonly summary = this.summaryState.asReadonly();

  readonly hasExpenses = computed(() => (this.summaryState()?.expenseCount ?? 0) > 0);
  readonly hasIncidents = computed(() => (this.summaryState()?.openIncidents.length ?? 0) > 0);
  readonly isEmpty = computed(() => !this.hasExpenses() && !this.hasIncidents());
  readonly primaryAction = computed<'expenses' | 'settlement'>(() =>
    (this.summaryState()?.pendingReviewCount ?? 0) > 0 ? 'expenses' : 'settlement',
  );

  load(tripId: string): void {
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
}
