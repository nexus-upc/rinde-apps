import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  INCIDENT_STATUS_LABELS,
  INCIDENT_TYPE_LABELS,
  Incident,
  IncidentStatus,
  IncidentType,
  resolveDriverName,
} from '../../models/incident.models';

/** Filas de incidencias: abiertas y en atención primero, cerradas bajo su rótulo (US30 y US31). */
@Component({
  selector: 'app-incident-list',
  imports: [DatePipe],
  templateUrl: './incident-list.html',
  styleUrl: './incident-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentList {
  readonly openIncidents = input.required<readonly Incident[]>();
  readonly closedIncidents = input<readonly Incident[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly tripLabels = input<Readonly<Record<string, string>>>({});
  readonly vehicleLabels = input<Readonly<Record<string, string>>>({});
  readonly driverNames = input<Readonly<Record<string, string>>>({});

  readonly selectIncident = output<Incident>();

  protected statusLabel(status: IncidentStatus): string {
    return INCIDENT_STATUS_LABELS[status] ?? status;
  }

  protected typeLabel(type: IncidentType): string {
    return INCIDENT_TYPE_LABELS[type] ?? type;
  }

  /** Código de viaje, placa y conductor de la fila. Sin datos de referencia, muestra el identificador. */
  protected referenceLine(item: Incident): string {
    const trip = this.labelHead(this.tripLabels(), item.tripId);
    const plate = this.labelHead(this.vehicleLabels(), item.vehicleId);
    const driver = resolveDriverName(item.reportedBy, this.driverNames());
    return [trip, plate, driver].filter(Boolean).join(' · ');
  }

  private labelHead(labels: Readonly<Record<string, string>>, id: string): string {
    return (labels[id] ?? id).split(' · ')[0] ?? id;
  }
}
