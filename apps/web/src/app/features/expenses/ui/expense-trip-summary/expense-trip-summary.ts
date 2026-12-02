import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { formatPen } from '@shared/formatters/formatters';
import { ExpenseTripSummaryData } from '../../models/expense.models';

/** Resumen numérico por estado y monto total aprobado de los gastos de un viaje (US23). */
@Component({
  selector: 'app-expense-trip-summary',
  templateUrl: './expense-trip-summary.html',
  styleUrl: './expense-trip-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseTripSummary {
  readonly summary = input.required<ExpenseTripSummaryData>();

  protected formatTotal(amount: number, currency: string): string {
    const code = currency || 'PEN';
    if (code === 'PEN') {
      return formatPen(amount);
    }
    return new Intl.NumberFormat('es-PE', { style: 'currency', currency: code }).format(amount);
  }
}
