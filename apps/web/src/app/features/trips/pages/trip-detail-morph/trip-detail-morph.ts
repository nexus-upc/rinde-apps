import {
  ChangeDetectionStrategy,
  Component,
  ViewEncapsulation,
  input,
  output,
  signal,
} from '@angular/core';
import { ArcMorph } from '@shared/ui/arc-morph/arc-morph';
import { TripDetailView } from '../trip-detail-view/trip-detail-view';

/**
 * Ficha del viaje como la ficha de empresa de Kardia: crece desde la fila pulsada, se puede
 * ampliar a toda la app sin recargar y al cerrar vuelve a la fila.
 */
@Component({
  selector: 'app-trip-detail-morph',
  imports: [ArcMorph, TripDetailView],
  template: `
    <app-arc-morph
      label="Ficha del viaje"
      [origin]="origin()"
      [place]="expanded() ? 'full' : 'centre'"
      [maxWidth]="1040"
      [cardRadius]="expanded() ? 0 : 28"
      [scrim]="0.28"
      tone="quiet"
      detached
      modal
      readingMotion
      panel
      dim
      [(open)]="open"
      (closed)="closed.emit()"
    >
      <section data-morph-reader class="trip-record" [class.is-full]="expanded()">
        <div class="trip-record__controls">
          <button
            type="button"
            class="trip-record__control arc-tap"
            [attr.aria-label]="expanded() ? 'Reducir ficha' : 'Ampliar ficha a pantalla completa'"
            [attr.aria-pressed]="expanded()"
            (click)="expanded.set(!expanded())"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
              @if (expanded()) {
                <path d="M8 3v5H3M16 3v5h5M21 16h-5v5M3 16h5v5" />
              } @else {
                <path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5" />
              }
            </svg>
          </button>
          <span></span>
          <button
            type="button"
            class="trip-record__control arc-tap"
            aria-label="Cerrar ficha"
            (click)="open.set(false)"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <app-trip-detail-view [tripId]="tripId()" [embedded]="true" (leaving)="open.set(false)" />
      </section>
    </app-arc-morph>
  `,
  styles: `
    .trip-record {
      display: flex;
      box-sizing: border-box;
      flex-direction: column;
      gap: 16px;
      padding: 24px 32px 32px;
    }

    .trip-record.is-full {
      min-height: 100dvh;
    }

    .trip-record__controls {
      display: flex;
      min-height: 44px;
      flex: none;
      align-items: center;
      gap: 8px;
    }

    .trip-record__controls > span {
      flex: 1;
    }

    .trip-record__control {
      display: grid;
      width: 44px;
      height: 44px;
      place-items: center;
      border: 0;
      border-radius: 50%;
      background: var(--arc-surface);
      color: var(--arc-ink);
      cursor: pointer;
    }

    .trip-record__control:hover {
      background: var(--arc-fill-hover);
    }

    .trip-record__control svg {
      fill: none;
      stroke: currentColor;
      stroke-linecap: round;
      stroke-linejoin: round;
      stroke-width: 1.75;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailMorph {
  readonly tripId = input.required<string>();
  readonly origin = input<HTMLElement | null>(null);
  readonly closed = output<void>();
  protected readonly open = signal(true);
  protected readonly expanded = signal(false);
}
