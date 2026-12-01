import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiMorph } from '@shared/ui/ui-morph/ui-morph';
import { TripDetailView } from '../trip-detail-view/trip-detail-view';

/** Abre el detalle del viaje en una tarjeta que crece desde la fila o ficha pulsada. */
@Component({
  selector: 'app-trip-detail-morph',
  imports: [UiMorph, TripDetailView],
  template: `
    <app-ui-morph #morph [origin]="origin()" [width]="1040" (closed)="closed.emit()">
      <button
        type="button"
        class="trip-morph__close arc-tap"
        aria-label="Cerrar"
        (click)="morph.close()"
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d="M4 4l8 8M12 4l-8 8"
            fill="none"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
      </button>
      <app-trip-detail-view [tripId]="tripId()" [embedded]="true" (leaving)="closed.emit()" />
    </app-ui-morph>
  `,
  styles: `
    .trip-morph__close {
      position: absolute;
      z-index: 2;
      top: 20px;
      right: 20px;
      display: grid;
      width: 36px;
      height: 36px;
      place-items: center;
      border: 0;
      border-radius: 50%;
      background: var(--arc-surface);
      color: var(--arc-ink);
      cursor: pointer;
    }

    app-trip-detail-view {
      padding-top: 24px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailMorph {
  readonly tripId = input.required<string>();
  readonly origin = input<HTMLElement | null>(null);
  readonly closed = output<void>();
}
