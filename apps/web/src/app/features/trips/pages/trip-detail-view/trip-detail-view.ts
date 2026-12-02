import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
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
import { MapRoute, MapTruck, TruckMap } from '@shared/ui/truck-map/truck-map';
import { ToastService } from '@core/feedback/toast.service';
import { cityCoordinates, routeProgress } from '@shared/geo/city-coordinates';
import { MenuItem, MoreMenu } from '@shared/ui/more-menu/more-menu';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { ArcMorph } from '@shared/ui/arc-morph/arc-morph';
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
  imports: [
    RouterLink,
    DecimalPipe,
    StatePanel,
    TruckMap,
    UiButton,
    MoreMenu,
    MenuItem,
    ArcMorph,
    TripAdvanceForm,
  ],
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
  /** Ruta de origen a destino cuando ambas ciudades son conocidas. */
  protected readonly route = computed<MapRoute | null>(() => {
    const summary = this.store.summary();
    if (!summary) return null;
    const from = cityCoordinates(summary.origin);
    const to = cityCoordinates(summary.destination);
    return from && to
      ? {
          from,
          to,
          origin: summary.origin,
          destination: summary.destination,
          tripId: summary.tripId,
        }
      : null;
  });
  /** El camión del viaje en el mapa, solo si hay una posición reciente. */
  protected readonly truck = computed<readonly MapTruck[]>(() => {
    const location = this.store.location();
    const summary = this.store.summary();
    if (!location || location.latitude == null || location.longitude == null || !summary) return [];
    return [
      {
        tripId: summary.tripId,
        latitude: location.latitude,
        longitude: location.longitude,
        label: summary.vehiclePlate ?? summary.code,
        alert: summary.openIncidents.length > 0,
      },
    ];
  });
  /** Avance del camión en la barra: 0 por salir, 1 llegó; en ruta, según su última posición. */
  protected readonly progress = computed<{ at: number; known: boolean }>(() => {
    const summary = this.store.summary();
    if (!summary || !summary.startedAt) return { at: 0, known: true };
    if (summary.finishedAt) return { at: 1, known: true };
    const location = this.store.location();
    const position: [number, number] | null =
      location?.latitude != null && location.longitude != null
        ? [location.longitude, location.latitude]
        : null;
    const at = routeProgress(summary.origin, summary.destination, position);
    return at == null ? { at: 0.5, known: false } : { at, known: true };
  });
  private readonly toasts = inject(ToastService);
  protected readonly advanceOrigin = signal<HTMLElement | null>(null);
  private readonly advanceMorph = viewChild<ArcMorph>('advanceMorph');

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

  protected openAdvance(origin: HTMLElement | null): void {
    this.advanceOrigin.set(origin);
    this.store.openAdvanceForm();
    this.advanceOpen.set(true);
  }

  protected openAdvanceFrom(event: Event): void {
    this.openAdvance(event.currentTarget as HTMLElement | null);
  }

  protected onAdvanceClosed(): void {
    this.advanceOpen.set(false);
    this.store.closeAdvanceForm();
  }

  /** Copia la dirección del viaje para compartirla; al abrirla se ve la misma ficha. */
  protected copyLink(tripId: string): void {
    const url = `${window.location.origin}/trips/${tripId}`;
    const done = () => this.toasts.show('Enlace del viaje copiado.');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(done, () => this.toasts.show(url));
    } else {
      this.toasts.show(url);
    }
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

  protected locationAge(iso: string | null): string {
    if (!iso) return 'Ubicación sin hora';
    const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (minutes < 1) return 'Ubicación de hace un momento';
    if (minutes < 60) return `Ubicación de hace ${minutes} min`;
    const hours = Math.round(minutes / 60);
    return hours < 24
      ? `Ubicación de hace ${hours} h`
      : `Ubicación del ${dayTimeFormat.format(new Date(iso))}`;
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
