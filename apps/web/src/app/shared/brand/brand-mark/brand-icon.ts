import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RINDE_ICON } from './rinde-icon';

/** Símbolo de Rinde en el color del texto, para el registro y la pantalla de carga. */
@Component({
  selector: 'app-brand-icon',
  template: `<svg
    [attr.viewBox]="icon.viewBox"
    [attr.width]="width()"
    [attr.height]="size()"
    aria-hidden="true"
    focusable="false"
  >
    <path fill="currentColor" fill-rule="evenodd" [attr.d]="icon.path" />
  </svg>`,
  styles: `
    :host {
      display: inline-flex;
      color: inherit;
    }

    svg {
      display: block;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandIcon {
  /** Alto en píxeles; el ancho sigue la proporción del símbolo. */
  readonly size = input(40);
  protected readonly icon = RINDE_ICON;
  protected readonly width = computed(() => Math.round(this.size() * RINDE_ICON.ratio));
}
