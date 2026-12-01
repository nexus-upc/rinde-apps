import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { TripStatus, TripSummary } from '../../models/trip.models';

const dayFormat = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' });

const STATUS: Record<TripStatus, string> = {
  SCHEDULED: 'Sin asignar',
  ASSIGNED: 'Programado',
  IN_ROUTE: 'En ruta',
  FINISHED: 'Terminado',
  SETTLED: 'Liquidado',
};

/** Lista de viajes del lienzo: filas grises de 56 px con código, ruta, conductor, vehículo, salida y estado. */
@Component({
  selector: 'app-trip-list',
  imports: [],
  templateUrl: './trip-list.html',
  styleUrl: './trip-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripList {
  readonly trips = input.required<readonly TripSummary[]>();
  readonly plates = input<ReadonlyMap<string, string>>(new Map());
  readonly drivers = input<ReadonlyMap<string, string>>(new Map());

  /** Clic en una fila: la página decide si abre la tarjeta o deja seguir el enlace. */
  readonly tripClick = output<{ event: MouseEvent; tripId: string }>();

  protected status(trip: TripSummary): string {
    return STATUS[trip.status];
  }

  protected driver(trip: TripSummary): string | null {
    if (!trip.driverId) return null;
    return this.drivers().get(trip.driverId) ?? 'Conductor asignado';
  }

  protected plate(trip: TripSummary): string {
    if (!trip.vehicleId) return 'Sin unidad';
    return this.plates().get(trip.vehicleId) ?? 'Asignada';
  }

  protected day(trip: TripSummary): string {
    const [year, month, day] = trip.departureDate.split('-').map(Number);
    return dayFormat.format(new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)).replace('.', '');
  }
}
