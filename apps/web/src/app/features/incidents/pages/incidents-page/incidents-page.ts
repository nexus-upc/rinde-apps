import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { Incident, IncidentStatus } from '../../models/incident.models';
import { IncidentStore } from '../../state/incident.store';
import { IncidentCloseModal } from '../../ui/incident-close-modal/incident-close-modal';
import { IncidentDetailPanel } from '../../ui/incident-detail-panel/incident-detail-panel';
import { IncidentList } from '../../ui/incident-list/incident-list';

/** Modos de la barra "Sin cerrar, Cerradas, Todas". */
type IncidentMode = 'open' | 'closed' | 'all';

/** Pantalla de consulta, atención y cierre de incidencias operativas (US30 y US31). */
@Component({
  selector: 'app-incidents-page',
  providers: [IncidentStore],
  imports: [StatePanel, IncidentList, IncidentDetailPanel, IncidentCloseModal],
  templateUrl: './incidents-page.html',
  styleUrl: './incidents-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentsPage implements OnInit {
  protected readonly store = inject(IncidentStore);
  private readonly route = inject(ActivatedRoute);

  protected readonly mode = signal<IncidentMode>('open');

  protected readonly modeOptions: readonly { value: IncidentMode; label: string }[] = [
    { value: 'open', label: 'Sin cerrar' },
    { value: 'closed', label: 'Cerradas' },
    { value: 'all', label: 'Todas' },
  ];

  /** Incidencias que el modo deja ver; el store solo filtra por un estado, así que "Sin cerrar" se separa aquí. */
  private readonly visible = computed(() => {
    const list = this.store.incidents();
    switch (this.mode()) {
      case 'open':
        return list.filter((item) => item.status !== 'CLOSED');
      case 'closed':
        return list.filter((item) => item.status === 'CLOSED');
      default:
        return list;
    }
  });

  protected readonly openItems = computed(() =>
    this.visible().filter((item) => item.status !== 'CLOSED'),
  );

  protected readonly closedItems = computed(() =>
    this.visible().filter((item) => item.status === 'CLOSED'),
  );

  /** Incidencia del panel: la elegida o, si no hay ninguna, la primera de la lista. */
  protected readonly activeIncident = computed<Incident | null>(
    () =>
      this.store.selectedIncident() ??
      this.openItems()[0] ??
      this.closedItems()[0] ??
      null,
  );

  protected readonly summaryLabel = computed(() => {
    const list = this.store.incidents();
    const countOf = (status: IncidentStatus) =>
      list.filter((item) => item.status === status).length;
    const open = countOf('OPEN');
    const progress = countOf('IN_PROGRESS');
    const closed = countOf('CLOSED');

    switch (this.mode()) {
      case 'open':
        return `${open} ${open === 1 ? 'abierta' : 'abiertas'} · ${progress} en atención`;
      case 'closed':
        return `${closed} ${closed === 1 ? 'cerrada' : 'cerradas'}`;
      default:
        return `${open + progress} sin cerrar · ${closed} ${closed === 1 ? 'cerrada' : 'cerradas'}`;
    }
  });

  ngOnInit(): void {
    const query = this.route.snapshot.queryParamMap;
    const rawStatus = query?.get('status') ?? '';
    const initialStatus: IncidentStatus | '' =
      rawStatus === 'OPEN' || rawStatus === 'IN_PROGRESS' || rawStatus === 'CLOSED'
        ? rawStatus
        : '';
    const initialTripId = query?.get('tripId') ?? '';
    const initialVehicleId = query?.get('vehicleId') ?? '';

    this.mode.set(initialStatus === 'CLOSED' ? 'closed' : 'open');

    this.store.loadInitial({
      status: initialStatus,
      tripId: initialTripId,
      vehicleId: initialVehicleId,
    });

    const routeIncidentId = this.route.snapshot.paramMap?.get('id');
    if (routeIncidentId) {
      this.store.openDetailById(routeIncidentId);
    }
  }

  protected onModeSelected(next: IncidentMode): void {
    this.mode.set(next);
    this.reload(this.store.tripIdFilter(), this.store.vehicleIdFilter());
  }

  /** Quita un filtro que llegó desde otra pantalla y recarga la lista. */
  protected removeFilter(kind: 'trip' | 'vehicle'): void {
    this.reload(
      kind === 'trip' ? '' : this.store.tripIdFilter(),
      kind === 'vehicle' ? '' : this.store.vehicleIdFilter(),
    );
  }

  protected onSelectIncident(incident: Incident): void {
    this.store.openDetail(incident);
  }

  private reload(tripId: string, vehicleId: string): void {
    this.store.applyFilters({
      status: this.mode() === 'closed' ? 'CLOSED' : '',
      tripId,
      vehicleId,
    });
  }
}
