import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { BrandIcon } from '../../brand/brand-mark/brand-icon';

const MESSAGES = {
  screens: 'Descargando tus pantallas',
  fonts: 'Cargando las fuentes',
  opening: 'Abriendo tu espacio',
} as const;

export type WorkspaceLoadingStep = keyof typeof MESSAGES;

/** Carga de entrada del lienzo: símbolo de Rinde, anillo y el paso que está ocurriendo. */
@Component({
  selector: 'app-workspace-loading',
  imports: [BrandIcon],
  template: `
    <div class="workspace-loading" [class.is-leaving]="leaving()" role="status" aria-live="polite">
      <app-brand-icon [size]="40" />
      <span class="workspace-loading__line">
        <span class="workspace-loading__ring" aria-hidden="true"></span>
        <span>{{ message() }}</span>
      </span>
    </div>
  `,
  styleUrl: './workspace-loading.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceLoading {
  /** Al terminar, la pantalla se desvanece antes de retirarse. */
  readonly leaving = input(false);
  readonly step = input<WorkspaceLoadingStep>('screens');
  protected readonly message = computed(() => MESSAGES[this.step()]);
}
