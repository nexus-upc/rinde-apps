import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { routeProgress } from '@shared/geo/city-coordinates';
import { ArcMorph } from '@shared/ui/arc-morph/arc-morph';
import { MenuItem, MoreMenu } from '@shared/ui/more-menu/more-menu';
import {
  DRIVER_STATUS_LABELS,
  Driver,
  DriverActivity,
  DriverEligibility,
  DriverTrip,
} from '../../models/driver.models';

const TRIP_LABELS: Record<DriverTrip['status'], string> = {
  SCHEDULED: 'Programado',
  ASSIGNED: 'Asignado',
  IN_ROUTE: 'En ruta',
  FINISHED: 'Por cerrar',
  SETTLED: 'Liquidado',
};

/**
 * Ficha del conductor como panel a la derecha (diseño FichaConductor del lienzo): cifras del mes,
 * el viaje en ruta con su avance y sus últimos viajes, sin perder de vista la lista.
 */
@Component({
  selector: 'app-driver-detail-modal',
  imports: [ArcMorph, DatePipe, MenuItem, MoreMenu, RouterLink],
  templateUrl: './driver-detail-modal.html',
  styleUrl: './driver-detail-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriverDetailModal {
  readonly driver = input<Driver | null>(null);
  readonly eligibility = input<DriverEligibility | null>(null);
  readonly eligibilityLoading = input(false);
  readonly eligibilityError = input<string | null>(null);
  /** Viajes del conductor; null si Trip no respondió. */
  readonly activity = input<DriverActivity | null>(null);
  /** Botón pulsado en la lista; la ficha crece desde él y vuelve al cerrar. */
  readonly origin = input<HTMLElement | null>(null);

  readonly closeModal = output<void>();
  /** La página decide si abre el viaje en su tarjeta o deja seguir el enlace. */
  readonly tripRequested = output<{ event: MouseEvent; tripId: string }>();

  protected readonly statusLabels = DRIVER_STATUS_LABELS;
  protected readonly open = signal(true);

  /** Avance del viaje en ruta según la última posición; sin posición, el camión va al medio. */
  private readonly knownProgress = computed(() => {
    const activity = this.activity();
    const trip = activity?.current;
    if (!trip) return null;
    return routeProgress(trip.origin, trip.destination, activity.currentPosition);
  });
  protected readonly progress = computed(() => this.knownProgress() ?? 0.5);
  protected readonly positionLabel = computed(() => {
    const known = this.knownProgress();
    return known == null ? 'En camino' : `${Math.round(known * 100)} % del recorrido`;
  });

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0] ?? '')
      .join('')
      .toUpperCase();
  }

  protected tripLabel(status: DriverTrip['status']): string {
    return TRIP_LABELS[status] ?? status;
  }

  protected tripTone(status: DriverTrip['status']): string {
    if (status === 'SETTLED' || status === 'IN_ROUTE') return 'success';
    if (status === 'FINISHED') return 'wait';
    return 'muted';
  }
}
