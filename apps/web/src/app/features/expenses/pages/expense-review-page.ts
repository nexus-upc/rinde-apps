import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { formatPen } from '@shared/formatters/formatters';
import { ConfirmDialog } from '@shared/ui/confirm-dialog/confirm-dialog';
import { Pagination } from '@shared/ui/pagination/pagination';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import {
  EXPENSE_CATEGORY_LABELS,
  Expense,
  ExpenseStatusFilterValue,
} from '../models/expense.models';
import { ExpenseReviewStore } from '../state/expense-review.store';
import { ExpenseDetailPanel } from '../ui/expense-detail-panel/expense-detail-panel';
import { ExpenseTable } from '../ui/expense-table/expense-table';
import { ExpenseTripSummary } from '../ui/expense-trip-summary/expense-trip-summary';

const PERIODS = [
  { value: 'all', label: 'Todas las fechas' },
  { value: '7', label: 'Últimos 7 días' },
  { value: '30', label: 'Últimos 30 días' },
  { value: 'month', label: 'Este mes' },
] as const;

/** Fechas AAAA-MM-DD de cada período; "all" deja el rango vacío. */
function periodRange(value: string): { from: string; to: string } | null {
  const today = new Date();
  const day = (date: Date) =>
    `${date.getFullYear()}-${`${date.getMonth() + 1}`.padStart(2, '0')}-${`${date.getDate()}`.padStart(2, '0')}`;
  switch (value) {
    case 'all':
      return { from: '', to: '' };
    case '7':
    case '30': {
      const start = new Date(today);
      start.setDate(today.getDate() - Number(value) + 1);
      return { from: day(start), to: day(today) };
    }
    case 'month':
      return { from: day(new Date(today.getFullYear(), today.getMonth(), 1)), to: day(today) };
    default:
      return null;
  }
}

/** Bandeja global de gastos de la empresa con filtros, paginación y revisión (S4-12). */
@Component({
  selector: 'app-expense-review-page',
  providers: [ExpenseReviewStore],
  imports: [
    Pagination,
    StatePanel,
    ConfirmDialog,
    ExpenseTripSummary,
    ExpenseTable,
    ExpenseDetailPanel,
  ],
  templateUrl: './expense-review-page.html',
  styleUrl: './expense-review-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseReviewPage implements OnInit {
  protected readonly store = inject(ExpenseReviewStore);
  private readonly route = inject(ActivatedRoute);

  /** Estados del control segmentado del lienzo; los demás valores siguen válidos por URL. */
  protected readonly quickStatuses: ReadonlyArray<{
    readonly value: ExpenseStatusFilterValue;
    readonly label: string;
  }> = [
    { value: 'REGISTERED,PENDING_SUPPORT', label: 'Por revisar' },
    { value: 'OBSERVED', label: 'Observados' },
    { value: 'APPROVED', label: 'Aprobados' },
    { value: '', label: 'Todos' },
  ];
  protected readonly periods = PERIODS;
  /** Período que corresponde a las fechas del filtro; otras fechas se muestran como elegidas. */
  protected readonly period = computed(() => {
    const from = this.store.fromFilter();
    const to = this.store.toFilter();
    const match = PERIODS.find((option) => {
      const range = periodRange(option.value);
      return range && range.from === from && range.to === to;
    });
    return match?.value ?? 'custom';
  });
  protected readonly pendingApproval = signal<Expense | null>(null);

  protected readonly selectedTripCode = computed(() => {
    const selected = this.store.selectedExpense();
    if (!selected) return 'Viaje asignado';
    return this.store.tripCodesById()[selected.tripId] ?? 'Viaje asignado';
  });

  protected readonly selectedDriverName = computed(() => {
    const selected = this.store.selectedExpense();
    if (!selected) return 'Conductor registrado';
    return this.store.driverNamesByUserId()[selected.driverId] ?? 'Conductor registrado';
  });

  protected readonly approveDialogMessage = computed(() => {
    const item = this.pendingApproval();
    if (!item) return '';
    const category = (EXPENSE_CATEGORY_LABELS[item.category] ?? 'otros').toLowerCase();
    const amount =
      (item.currency || 'PEN') === 'PEN'
        ? formatPen(item.amount)
        : new Intl.NumberFormat('es-PE', {
            style: 'currency',
            currency: item.currency,
          }).format(item.amount);
    const tripCode = this.store.tripCodesById()[item.tripId] ?? 'asignado';
    return `Se aprobará el gasto de ${category} por ${amount} del viaje ${tripCode} y se sumará al total de la liquidación.`;
  });

  ngOnInit(): void {
    const tripIdFromRoute =
      this.route.snapshot?.paramMap?.get('tripId') ??
      this.route.snapshot?.queryParamMap?.get('tripId') ??
      null;
    this.store.initialize(tripIdFromRoute);
  }

  protected onStatusValue(value: ExpenseStatusFilterValue): void {
    this.store.setStatusFilter(value);
  }

  protected onTripChange(event: Event): void {
    this.store.setTripFilter((event.target as HTMLSelectElement).value);
  }

  protected onDriverChange(event: Event): void {
    this.store.setDriverFilter((event.target as HTMLSelectElement).value);
  }

  protected onPeriodChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const range = periodRange(value);
    if (range) this.store.setDateRange(range.from, range.to);
  }

  onClearFilters(): void {
    this.store.clearFilters();
  }

  retry(): void {
    this.store.retry();
  }

  onSelectExpense(expense: Expense): void {
    this.store.selectExpense(expense);
  }

  onPageChange(targetPage: number): void {
    this.store.goToPage(targetPage);
  }

  onRequestApprove(expense: Expense): void {
    this.pendingApproval.set(expense);
  }

  onCancelApprove(): void {
    this.pendingApproval.set(null);
  }

  onConfirmApprove(): void {
    const target = this.pendingApproval();
    if (!target) return;
    this.store.approve(target.id, () => {
      this.pendingApproval.set(null);
    });
  }

  onApprove(expenseId: string): void {
    this.store.approve(expenseId, () => {
      this.pendingApproval.set(null);
    });
  }

  onObserve(payload: { readonly id: string; readonly reason: string }): void {
    this.store.observe(payload.id, payload.reason);
  }
}
