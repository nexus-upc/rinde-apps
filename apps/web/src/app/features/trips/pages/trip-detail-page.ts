import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { StatusBadge, StatusBadgeTone } from '@shared/ui/status-badge/status-badge';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import {
  TripConsolidatedSummary,
  TripIncidentType,
  TripStatus,
  TripSummaryUnavailableSource,
} from '../models/trip.models';
import { TripDetailStore } from '../state/trip-detail.store';
import { TripAdvanceForm } from '../ui/trip-advance-form/trip-advance-form';

const STATUS_LABELS: Record<TripStatus, string> = {
  SCHEDULED: 'Programado',
  ASSIGNED: 'Asignado',
  IN_ROUTE: 'En ruta',
  FINISHED: 'Finalizado',
  SETTLED: 'Liquidado',
};

const STATUS_TONES: Record<TripStatus, StatusBadgeTone> = {
  SCHEDULED: 'neutral',
  ASSIGNED: 'wait',
  IN_ROUTE: 'wait',
  FINISHED: 'success',
  SETTLED: 'success',
};

const INCIDENT_TYPE_LABELS: Record<TripIncidentType, string> = {
  BREAKDOWN: 'Avería',
  DELAY: 'Demora',
  OTHER: 'Otro',
};

const SOURCE_LABELS: Partial<Record<TripSummaryUnavailableSource, string>> = {
  FLEET: 'flota',
  EXPENSE: 'gastos',
  SETTLEMENT: 'liquidación',
  INCIDENT: 'incidencias',
};

const dateTimeFormat = new Intl.DateTimeFormat('es-PE', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Página de detalle consolidado de un viaje (contrato C1 — S4-11). */
@Component({
  selector: 'app-trip-detail-page',
  providers: [TripDetailStore],
  imports: [RouterLink, StatePanel, StatusBadge, UiButton, DecimalPipe, TripAdvanceForm],
  templateUrl: './trip-detail-page.html',
  styleUrl: './trip-detail-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailPage implements OnInit {
  protected readonly store = inject(TripDetailStore);
  private readonly route = inject(ActivatedRoute);
  private tripId = '';

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.tripId = id;
      this.store.load(id);
    }
  }

  retry(): void {
    if (this.tripId) this.store.load(this.tripId);
  }

  statusLabel(status: TripStatus): string {
    return STATUS_LABELS[status];
  }

  statusTone(status: TripStatus): StatusBadgeTone {
    return STATUS_TONES[status];
  }

  descriptionOf(s: TripConsolidatedSummary): string {
    const route = `${s.origin} a ${s.destination}`;
    const cargo =
      s.cargoDescription +
      (s.cargoWeightKg != null ? ` (${s.cargoWeightKg.toLocaleString('es-PE')} kg)` : '');
    return `${route} | ${cargo} | Salida ${s.departureDate}`;
  }

  formatDateTime(iso: string | null): string {
    if (!iso) return '—';
    return dateTimeFormat.format(new Date(iso));
  }

  deliveryMethodLabel(method: string | null): string {
    if (method === 'CASH') return 'Efectivo';
    if (method === 'TRANSFER') return 'Transferencia bancaria';
    return '—';
  }

  incidentTypeLabel(type: TripIncidentType): string {
    return INCIDENT_TYPE_LABELS[type];
  }

  partialSourcesLabel(sources: readonly TripSummaryUnavailableSource[]): string {
    const labels = sources.map((s) => SOURCE_LABELS[s] ?? s.toLowerCase()).filter(Boolean);
    if (labels.length === 0) return 'una fuente';
    if (labels.length === 1) return labels[0] ?? '';
    return labels.slice(0, -1).join(', ') + ' y ' + labels[labels.length - 1];
  }
}
