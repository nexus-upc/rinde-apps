import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { VEHICLE_STATUS_LABELS, Vehicle } from '../../models/fleet.models';

/** Lista de unidades en filas como el lienzo; la unidad elegida queda marcada a la izquierda de la ficha. */
@Component({
  selector: 'app-vehicle-list',
  imports: [DecimalPipe],
  templateUrl: './vehicle-list.html',
  styleUrl: './vehicle-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleList {
  readonly vehicles = input<readonly Vehicle[]>([]);
  readonly selectedId = input<string | null>(null);
  readonly loading = input(false);
  readonly vehicleSelected = output<Vehicle>();

  protected readonly statusLabels = VEHICLE_STATUS_LABELS;
}
