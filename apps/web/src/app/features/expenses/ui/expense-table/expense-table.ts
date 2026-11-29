import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { formatDate, formatPen } from '@shared/formatters/formatters';
import { StatusBadgeTone } from '@shared/ui/status-badge/status-badge';
import {
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_STATUS_LABELS,
  Expense,
  ExpenseCategory,
  ExpenseStatus,
} from '../../models/expense.models';

/** Ícono de Lucide para cada categoría; las que no tienen uno propio usan el recibo. */
const CATEGORY_ICONS: Partial<Record<ExpenseCategory, string>> = {
  FUEL: 'M3 22h12M4 9h10M14 22V4a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v18M14 13h2a2 2 0 0 1 2 2v2a2 2 0 0 0 2 2 2 2 0 0 0 2-2V9.83a2 2 0 0 0-.59-1.42L18 5',
  TOLL: 'M3 3v18h18M7 16V8M12 16v-5M17 16v-8',
  FOOD: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7',
  LODGING: 'M2 4v16M2 8h18a2 2 0 0 1 2 2v10M2 17h20M6 8v9',
  MAINTENANCE:
    'M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z',
};
const RECEIPT_ICON =
  'M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1ZM16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8M12 17.5v-11';

/** Lista de la bandeja como el lienzo: filas de 64 px seleccionables con teclado. */
@Component({
  selector: 'app-expense-table',
  templateUrl: './expense-table.html',
  styleUrl: './expense-table.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseTable {
  readonly expenses = input.required<readonly Expense[]>();
  readonly selectedExpenseId = input<string | null>(null);
  readonly tripCodes = input<Readonly<Record<string, string>>>({});
  readonly driverNames = input<Readonly<Record<string, string>>>({});

  readonly expenseSelected = output<Expense>();

  protected categoryIcon(category: ExpenseCategory): string {
    return CATEGORY_ICONS[category] ?? RECEIPT_ICON;
  }

  protected selectRow(expense: Expense): void {
    this.expenseSelected.emit(expense);
  }

  protected onRowKeydown(event: KeyboardEvent, expense: Expense): void {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      this.expenseSelected.emit(expense);
    }
  }

  protected formatExpenseDate(value: string): string {
    return formatDate(value);
  }

  protected formatExpenseAmount(amount: number, currency: string): string {
    const code = currency || 'PEN';
    if (code === 'PEN') {
      return formatPen(amount);
    }
    return new Intl.NumberFormat('es-PE', { style: 'currency', currency: code }).format(amount);
  }

  protected resolveTripCode(tripId: string): string {
    return this.tripCodes()[tripId] ?? 'Viaje asignado';
  }

  protected resolveDriverName(driverUserId: string): string {
    return this.driverNames()[driverUserId] ?? 'Conductor registrado';
  }

  protected getCategoryLabel(category: ExpenseCategory): string {
    return EXPENSE_CATEGORY_LABELS[category] ?? 'Otros';
  }

  protected getStatusLabel(expense: Expense): string {
    if (expense.isLocked) {
      return EXPENSE_STATUS_LABELS.LOCKED;
    }
    const status: ExpenseStatus = expense.status;
    return EXPENSE_STATUS_LABELS[status] ?? 'Registrado';
  }

  protected getStatusTone(expense: Expense): StatusBadgeTone {
    if (expense.isLocked || expense.status === 'LOCKED') return 'neutral';
    switch (expense.status) {
      case 'APPROVED':
        return 'success';
      case 'OBSERVED':
        return 'danger';
      case 'REGISTERED':
      case 'PENDING_SUPPORT':
      default:
        return 'wait';
    }
  }
}
