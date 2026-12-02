import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { formatPen } from '@shared/formatters/formatters';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import {
  SETTLEMENT_STATUS_LABELS,
  Settlement,
  SettlementStatus,
} from '../../models/settlement.models';

/** Detalle de la liquidación del viaje y sus acciones de recálculo, cierre y exportación (US26, US27 y US35). */
@Component({
  selector: 'app-settlement-summary',
  imports: [DatePipe, UiButton],
  templateUrl: './settlement-summary.html',
  styleUrl: './settlement-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettlementSummary {
  readonly settlement = input.required<Settlement>();
  readonly busy = input(false);
  readonly recalculating = input(false);
  readonly exporting = input(false);
  readonly actionError = input<string | null>(null);

  readonly recalculate = output<void>();
  readonly requestClose = output<void>();
  readonly exportCsv = output<void>();

  protected statusLabel(status: SettlementStatus): string {
    return SETTLEMENT_STATUS_LABELS[status] ?? status;
  }

  /** Soles con el formato de la web (S/ 1 234.50); otras monedas con su código. */
  protected money(value: number, currency: string | null): string {
    const code = currency || 'PEN';
    return code === 'PEN'
      ? formatPen(value)
      : new Intl.NumberFormat('es-PE', { style: 'currency', currency: code }).format(value);
  }
}
