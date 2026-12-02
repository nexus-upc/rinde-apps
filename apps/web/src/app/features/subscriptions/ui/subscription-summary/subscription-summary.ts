import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Subscription, SUBSCRIPTION_STATUS_LABELS } from '../../models/subscription.models';
import { formatDate, formatMoney } from '../subscription-formatters';

const DAY_MS = 86_400_000;
const PAYMENT_LABELS = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmado',
  REJECTED: 'Rechazado',
} as const;

@Component({
  selector: 'app-subscription-summary',
  templateUrl: './subscription-summary.html',
  styleUrl: './subscription-summary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SubscriptionSummary {
  readonly subscription = input.required<Subscription>();
  protected readonly labels = SUBSCRIPTION_STATUS_LABELS;
  protected readonly paymentLabels = PAYMENT_LABELS;
  protected readonly money = formatMoney;
  protected readonly date = formatDate;

  /** Días que faltan para el vencimiento y porcentaje de la vigencia que queda, si la API los trae. */
  protected readonly validity = computed(() => {
    const { startsAt, expiresAt } = this.subscription();
    if (!startsAt || !expiresAt) return null;
    const start = Date.parse(startsAt);
    const end = Date.parse(expiresAt);
    if (!(end > start)) return null;
    const left = Math.max(0, end - Date.now());
    return {
      days: Math.ceil(left / DAY_MS),
      percent: Math.round(Math.min(100, (left / (end - start)) * 100)),
    };
  });
}
