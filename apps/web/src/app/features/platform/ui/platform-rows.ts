import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

export type RowTone = 'default' | 'muted' | 'subtle' | 'success' | 'wait' | 'danger';

export interface RowCell {
  readonly value: string;
  readonly tone?: RowTone;
}

export interface DisplayRow {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly cells: readonly RowCell[];
  readonly action?: string;
  readonly alert?: boolean;
}

export interface RowChoice {
  readonly id: string;
  readonly trigger: HTMLButtonElement;
}

/** Filas grises de una tabla; cada sección define sus columnas y encabezados. */
@Component({
  selector: 'app-platform-rows',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div class="grid grid--head" [style.grid-template-columns]="columns()" aria-hidden="true">
      @for (heading of headers(); track $index) {
        <span>{{ heading }}</span>
      }
    </div>
    <ul class="rows">
      @for (row of rows(); track row.id) {
        <li class="row" [class.row--alert]="row.alert" [style.grid-template-columns]="columns()">
          <div class="row__title">
            <span class="row__name">{{ row.title }}</span>
            @if (row.subtitle) {
              <span class="row__sub">{{ row.subtitle }}</span>
            }
          </div>
          @for (cell of row.cells; track $index) {
            <span [class]="cellClass(cell)">{{ cell.value }}</span>
          }
          @if (row.action) {
            <button
              #trigger
              type="button"
              class="row__action"
              (click)="choose.emit({ id: row.id, trigger })"
              [disabled]="disabled()"
            >
              {{ row.action }}
            </button>
          }
        </li>
      }
    </ul>`,
  styleUrl: './platform-rows.scss',
})
export class PlatformRows {
  readonly headers = input.required<readonly string[]>();
  readonly columns = input.required<string>();
  readonly rows = input.required<readonly DisplayRow[]>();
  readonly disabled = input(false);
  readonly choose = output<RowChoice>();

  protected cellClass(cell: RowCell): string {
    return 'row__cell row__cell--' + (cell.tone ?? 'default');
  }
}
