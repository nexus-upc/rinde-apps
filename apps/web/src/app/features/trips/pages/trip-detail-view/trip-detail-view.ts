import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { UiMorph } from '@shared/ui/ui-morph/ui-morph';
import {
  TripConsolidatedSummary,
  TripExpense,
  TripIncidentType,
  TripStatus,
  TripSummaryUnavailableSource,
} from '../../models/trip.models';
import { TripDetailStore } from '../../state/trip-detail.store';
import { TripAdvanceForm } from '../../ui/trip-advance-form/trip-advance-form';

const STATUS_LABELS: Record<TripStatus, string> = {
  SCHEDULED: 'Programado',
  ASSIGNED: 'Asignado',
  IN_ROUTE: 'En ruta',
  FINISHED: 'Finalizado',
  SETTLED: 'Liquidado',
};

const CATEGORY_LABELS: Record<TripExpense['category'], string> = {
  FUEL: 'Combustible',
  TOLL: 'Peaje',
  FOOD: 'Alimentación',
  LODGING: 'Hospedaje',
  MAINTENANCE: 'Mantenimiento',
  OTHER: 'Otros',
};

const EXPENSE_STATUS: Record<TripExpense['status'], { label: string; tone: string }> = {
  REGISTERED: { label: 'Por revisar', tone: 'muted' },
  PENDING_SUPPORT: { label: 'Falta comprobante', tone: 'muted' },
  APPROVED: { label: 'Aprobado', tone: 'success' },
  OBSERVED: { label: 'Observado', tone: 'wait' },
  LOCKED: { label: 'Liquidado', tone: 'muted' },
};

const INCIDENT_TYPE_LABELS: Record<TripIncidentType, string> = {
  BREAKDOWN: 'Avería',
  DELAY: 'Demora',
  OTHER: 'Otro',
};

const SOURCE_LABELS: Record<TripSummaryUnavailableSource, string> = {
  FLEET: 'la flota',
  EXPENSE: 'los gastos',
  SETTLEMENT: 'la liquidación',
  INCIDENT: 'las incidencias',
};

const timeFormat = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' });
const dayFormat = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit' });
const dayTimeFormat = new Intl.DateTimeFormat('es-PE', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

/**
 * Todo el viaje en una vista (contrato C1, diseño ViajeDetalle): recorrido, gastos, dinero,
 * liquidación e incidencias. Se usa en su página y dentro de la tarjeta que abre la lista.
 */
@Component({
  selector: 'app-trip-detail-view',
  providers: [TripDetailStore],
  imports: [RouterLink, DecimalPipe, StatePanel, UiButton, UiMorph, TripAdvanceForm],
  templateUrl: './trip-detail-view.html',
  styleUrl: './trip-detail-view.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailView {
  readonly tripId = input.required<string>();
  /** Dentro de una tarjeta el título lo pone la vista y no hay enlace de regreso. */
  readonly embedded = input(false);
  /** Avisa a la tarjeta que la contiene antes de ir a otra pantalla. */
  readonly leaving = output<void>();

  protected readonly store = inject(TripDetailStore);
  protected readonly advanceOpen = signal(false);
  protected readonly advanceOrigin = signal<HTMLElement | null>(null);
  private readonly advanceMorph = viewChild<UiMorph>('advanceMorph');

  constructor() {
    effect(() => {
      const id = this.tripId();
      untracked(() => this.store.load(id));
    });
    // Al registrar el adelanto, el store cierra el formulario: la tarjeta vuelve a su botón.
    effect(() => {
      if (!this.store.showAdvanceForm() && untracked(this.advanceOpen)) {
        untracked(() => this.advanceMorph()?.close());
      }
    });
  }

  protected openAdvance(event: Event): void {
    this.advanceOrigin.set(event.currentTarget as HTMLElement);
    this.store.openAdvanceForm();
    this.advanceOpen.set(true);
  }

  protected onAdvanceClosed(): void {
    this.advanceOpen.set(false);
    this.store.closeAdvanceForm();
  }

  protected retry(): void {
    this.store.load(this.tripId());
  }

  protected statusLabel(status: TripStatus): string {
    return STATUS_LABELS[status];
  }

  protected statusTone(status: TripStatus): string {
    if (status === 'IN_ROUTE' || status === 'FINISHED' || status === 'SETTLED') return 'success';
    if (status === 'ASSIGNED') return 'wait';
    return 'muted';
  }

  /** Avance del recorrido para la línea: sale, en ruta o llegó. */
  protected progress(s: TripConsolidatedSummary): 'waiting' | 'moving' | 'arrived' {
    if (s.finishedAt) return 'arrived';
    if (s.startedAt) return 'moving';
    return 'waiting';
  }

  protected departureLine(s: TripConsolidatedSummary): string {
    if (s.startedAt) return `Salió ${timeFormat.format(new Date(s.startedAt))}`;
    return `Sale el ${dayFormat.format(new Date(`${s.departureDate}T00:00:00`))}`;
  }

  protected arrivalLine(s: TripConsolidatedSummary): string {
    if (s.finishedAt) return `Llegó ${timeFormat.format(new Date(s.finishedAt))}`;
    return s.startedAt ? 'En camino' : 'Por salir';
  }

  protected cargoLine(s: TripConsolidatedSummary): string {
    if (s.cargoWeightKg == null) return s.cargoDescription;
    const tons = s.cargoWeightKg / 1000;
    const weight = tons >= 1 ? `${tons.toLocaleString('es-PE')} t` : `${s.cargoWeightKg} kg`;
    return `${s.cargoDescription} · ${weight}`;
  }

  protected categoryLabel(expense: TripExpense): string {
    return CATEGORY_LABELS[expense.category] ?? 'Otros';
  }

  protected expenseStatus(expense: TripExpense): { label: string; tone: string } {
    return EXPENSE_STATUS[expense.status];
  }

  protected expenseMeta(expense: TripExpense): string {
    const when = dayTimeFormat.format(new Date(expense.createdAt)).replace(',', ' ·');
    return `${when} · ${expense.evidence ? 'con comprobante' : 'sin comprobante'}`;
  }

  protected deliveryLabel(method: string | null): string {
    if (method === 'CASH') return 'Adelanto en efectivo';
    if (method === 'TRANSFER') return 'Adelanto por transferencia';
    return 'Adelanto';
  }

  protected abs(value: number): number {
    return Math.abs(value);
  }

  protected incidentLabel(type: TripIncidentType): string {
    return INCIDENT_TYPE_LABELS[type];
  }

  protected incidentWhen(iso: string): string {
    return dayTimeFormat.format(new Date(iso)).replace(',', ' ·');
  }

  protected partialLabel(sources: readonly TripSummaryUnavailableSource[]): string {
    const labels = sources.map((source) => SOURCE_LABELS[source] ?? 'una fuente');
    if (labels.length <= 1) return labels[0] ?? 'una fuente';
    return `${labels.slice(0, -1).join(', ')} y ${labels[labels.length - 1]}`;
  }
}
