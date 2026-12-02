import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { AttentionRow, MonthlyCollection, PlatformOverview } from '../models/platform.models';

const CURRENCY = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const PLAIN = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 });
const MONTH_LONG = new Intl.DateTimeFormat('es-PE', { month: 'long' });
const MONTH_SHORT = new Intl.DateTimeFormat('es-PE', { month: 'short' });
const DAY = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit' });
const DAY_MS = 86_400_000;

/** Nombre del mes en minúscula, como exige el español ("noviembre", no "Noviembre"). */
function longMonth(month: string): string {
  return MONTH_LONG.format(monthDate(month)).toLocaleLowerCase('es-PE');
}

/** Convierte "AAAA-MM" en la fecha del primer día de ese mes. */
function monthDate(month: string): Date {
  const [year = 1970, number = 1] = month.split('-').map(Number);
  return new Date(year, number - 1, 1);
}

/** Panel del dueño: resumen, cobros por mes y empresas que piden atención. */
@Component({
  selector: 'app-platform-overview',
  imports: [UiButton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './platform-overview.html',
  styleUrl: './platform-overview.scss',
})
export class PlatformOverviewPanel {
  readonly overview = input<PlatformOverview | null>(null);
  readonly monthly = input<readonly MonthlyCollection[]>([]);
  readonly monthlyPending = input(false);
  readonly monthlyError = input<string | null>(null);
  readonly attention = input<readonly AttentionRow[]>([]);
  readonly attentionPending = input(false);
  readonly attentionError = input<string | null>(null);
  readonly retryMonthly = output<void>();
  readonly retryAttention = output<void>();

  /** Último mes de la serie, es decir, el mes en curso según el servidor. */
  protected readonly current = computed(() => this.monthly().at(-1) ?? null);
  protected readonly maxAmount = computed(() =>
    Math.max(1, ...this.monthly().map((month) => month.confirmedAmount)),
  );

  protected activeCompanies(data: PlatformOverview): number {
    return data.identity.companies - data.identity.suspendedCompanies;
  }

  protected collectedLabel(): string {
    const current = this.current();
    return current
      ? `Cobrado en ${longMonth(current.month)}`
      : 'Cobrado este mes';
  }

  protected currency(value: number): string {
    return CURRENCY.format(value);
  }

  protected collectedValue(): string {
    const current = this.current();
    if (current) return CURRENCY.format(current.confirmedAmount);
    return this.monthlyError() ? 'No disponible' : 'Sin datos';
  }

  protected collectedNote(): string {
    const current = this.current();
    return current ? `${current.confirmedPayments} pagos confirmados` : '';
  }

  protected shortMonth(month: string): string {
    return MONTH_SHORT.format(monthDate(month)).replace('.', '').toLocaleLowerCase('es-PE');
  }

  protected plain(value: number): string {
    return PLAIN.format(value);
  }

  protected heightOf(amount: number): number {
    return Math.max(4, Math.round((amount / this.maxAmount()) * 100));
  }

  protected chartLabel(): string {
    const values = this.monthly().map(
      (month) => `${this.shortMonth(month.month)} ${PLAIN.format(month.confirmedAmount)}`,
    );
    return values.join(', ') + ' soles';
  }

  protected isGrace(row: AttentionRow): boolean {
    return row.reason === 'GRACE_PERIOD';
  }

  protected attentionText(row: AttentionRow): string {
    switch (row.reason) {
      case 'GRACE_PERIOD':
        return row.expiresAt
          ? `Venció el ${DAY.format(new Date(row.expiresAt))}, en gracia`
          : 'Vencida, en periodo de gracia';
      case 'EXPIRING': {
        if (!row.expiresAt) return 'Por vencer';
        const days = Math.ceil((Date.parse(row.expiresAt) - Date.now()) / DAY_MS);
        if (days <= 0) return 'Vence hoy';
        return days === 1 ? 'Vence en 1 día' : `Vence en ${days} días`;
      }
      case 'PENDING_PAYMENT':
        return 'Pago pendiente';
    }
  }
}
