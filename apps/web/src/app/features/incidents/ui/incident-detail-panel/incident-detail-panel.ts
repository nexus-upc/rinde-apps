import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import {
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  Incident,
  IncidentStatus,
  IncidentType,
  resolveDriverName,
} from '../../models/incident.models';

/** Panel lateral con el detalle de la incidencia elegida, su evidencia y sus acciones (US30 y US31). */
@Component({
  selector: 'app-incident-detail-panel',
  imports: [DatePipe, UiButton],
  templateUrl: './incident-detail-panel.html',
  styleUrl: './incident-detail-panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentDetailPanel {
  readonly incident = input<Incident | null>(null);
  readonly tripLabels = input<Readonly<Record<string, string>>>({});
  readonly vehicleLabels = input<Readonly<Record<string, string>>>({});
  readonly driverNames = input<Readonly<Record<string, string>>>({});
  readonly busy = input(false);
  readonly error = input<string | null>(null);

  readonly moveToInProgress = output<string>();
  readonly requestClose = output<Incident>();

  protected statusLabel(status: IncidentStatus): string {
    return INCIDENT_STATUS_LABELS[status] ?? status;
  }

  protected typeLabel(type: IncidentType): string {
    return INCIDENT_TYPE_LABELS[type] ?? type;
  }

  protected tripDisplay(tripId: string): string {
    return this.tripLabels()[tripId] ?? tripId;
  }

  protected driverDisplay(reportedBy: string): string {
    return resolveDriverName(reportedBy, this.driverNames());
  }

  protected vehicleDisplay(vehicleId: string): string {
    return this.vehicleLabels()[vehicleId] ?? vehicleId;
  }

  protected isSafeUrl(url: string | null): boolean {
    if (!url) return false;
    return /^https?:\/\//i.test(url.trim()) || url.trim().startsWith('/');
  }
}
