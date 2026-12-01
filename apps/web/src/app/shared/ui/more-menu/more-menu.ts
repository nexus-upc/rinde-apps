import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ViewEncapsulation,
  booleanAttribute,
  input,
  signal,
} from '@angular/core';
import { ArcMorph } from '../arc-morph/arc-morph';

/** Opción de un menú "⋯": al elegirla, el menú vuelve a su botón. */
@Directive({
  selector: 'button[menuItem], a[menuItem]',
  host: {
    class: 'ui-morph-item',
    role: 'menuitem',
    'data-morph-item': '',
    '[class.is-danger]': 'danger()',
  },
})
export class MenuItem {
  readonly danger = input(false, { transform: booleanAttribute });
}

/**
 * Botón "⋯" que presta su lugar a la tarjeta de sus opciones: la tarjeta nace de él, en su
 * esquina, y al cerrar vuelve a ser el botón (como los menús de Kardia y Arcadia).
 */
@Component({
  selector: 'app-more-menu',
  imports: [ArcMorph],
  template: `
    <button
      #button
      type="button"
      class="more-menu__trigger arc-tap"
      aria-haspopup="menu"
      [attr.aria-expanded]="open()"
      [attr.aria-label]="label()"
      (click)="open.set(true)"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path
          d="M5 12h.01M12 12h.01M19 12h.01"
          fill="none"
          stroke="currentColor"
          stroke-width="2.6"
          stroke-linecap="round"
        />
      </svg>
    </button>
    <app-arc-morph
      [label]="label()"
      [origin]="button"
      place="anchor"
      anchor="top-right"
      tone="quiet"
      [maxWidth]="256"
      [cardRadius]="20"
      detached
      menu
      dim
      [(open)]="open"
    >
      <div class="more-menu__items"><ng-content /></div>
    </app-arc-morph>
  `,
  styles: `
    .more-menu__trigger {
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

    .more-menu__trigger:hover {
      background: var(--arc-fill-hover);
    }

    .more-menu__items {
      display: flex;
      flex-direction: column;
    }
  `,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: inline-flex' },
})
export class MoreMenu {
  readonly label = input('Más acciones');
  protected readonly open = signal(false);
}
