import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiMorph } from '@shared/ui/ui-morph/ui-morph';
import { TripDetailView } from '../trip-detail-view/trip-detail-view';

/**
 * Ficha del viaje en una tarjeta que crece desde la fila o ficha pulsada. Como la ficha del
 * paciente de Arcadia, se puede expandir a toda la app sin recargar ni cambiar de ruta.
 */
@Component({
  selector: 'app-trip-detail-morph',
  imports: [UiMorph, TripDetailView],
  template: `
    <app-ui-morph
      [origin]="origin()"
      [width]="1040"
      label="Ficha del viaje"
      expandable
      (closed)="closed.emit()"
    >
      <app-trip-detail-view [tripId]="tripId()" [embedded]="true" (leaving)="closed.emit()" />
    </app-ui-morph>
  `,
  styles: `
    app-trip-detail-view {
      padding-top: 8px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailMorph {
  readonly tripId = input.required<string>();
  readonly origin = input<HTMLElement | null>(null);
  readonly closed = output<void>();
}
