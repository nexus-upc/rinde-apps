import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ChartDatum } from '@shared/ui/charts/chart.models';
import { DonutChart } from '@shared/ui/charts/donut-chart';
import { HorizontalBarChart } from '@shared/ui/charts/horizontal-bar-chart';
import {
  DashboardChartUnavailableSource,
  DashboardCharts,
  DashboardExpenseCategory,
  TripStatus,
} from '../../models/home.models';

export type ChartsPeriod = 'month' | 'previous' | 'quarter';

const CATEGORY_LABELS: Record<DashboardExpenseCategory, string> = {
  FUEL: 'Combustible',
  TOLL: 'Peajes',
  FOOD: 'Alimentación',
  LODGING: 'Hospedaje',
  MAINTENANCE: 'Mantenimiento',
  OTHER: 'Otros',
};

const STATUS_LABELS: Record<TripStatus, string> = {
  SCHEDULED: 'Sin asignar',
  ASSIGNED: 'Programados',
  IN_ROUTE: 'En ruta',
  FINISHED: 'Por cerrar',
  SETTLED: 'Liquidados',
};

const SOURCE_LABELS: Record<DashboardChartUnavailableSource, string> = {
  EXPENSE: 'los gastos',
  TRIP: 'los viajes',
  FLEET: 'las placas',
};

const money = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });

/** Gráficos del panel (US37, contrato C9): gasto por categoría, viajes por estado y por vehículo. */
@Component({
  selector: 'app-dashboard-charts',
  imports: [DonutChart, HorizontalBarChart],
  templateUrl: './dashboard-charts.html',
  styleUrl: './dashboard-charts.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardChartsView {
  readonly charts = input<DashboardCharts | null>(null);
  readonly state = input<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly period = input<ChartsPeriod>('month');
  readonly periodChange = output<ChartsPeriod>();
  readonly retry = output<void>();

  protected readonly periods: readonly { value: ChartsPeriod; label: string }[] = [
    { value: 'month', label: 'Este mes' },
    { value: 'previous', label: 'Mes anterior' },
    { value: 'quarter', label: 'Últimos 3 meses' },
  ];

  protected readonly byCategory = computed<readonly ChartDatum[]>(() =>
    (this.charts()?.expensesByCategory ?? [])
      .filter((item) => item.total > 0)
      .map((item) => ({
        label: CATEGORY_LABELS[item.category] ?? item.category,
        value: item.total,
        formattedValue: money.format(item.total),
      })),
  );

  protected readonly total = computed(() =>
    money.format(
      (this.charts()?.expensesByCategory ?? []).reduce((sum, item) => sum + item.total, 0),
    ),
  );

  protected readonly byStatus = computed<readonly ChartDatum[]>(() =>
    (this.charts()?.tripsByStatus ?? []).map((item) => ({
      label: STATUS_LABELS[item.status] ?? item.status,
      value: item.count,
      formattedValue: String(item.count),
      tone:
        item.status === 'IN_ROUTE'
          ? 'success'
          : item.status === 'FINISHED'
            ? 'wait'
            : item.status === 'SETTLED'
              ? 'primary'
              : 'muted',
    })),
  );

  protected readonly byVehicle = computed<readonly ChartDatum[]>(() =>
    (this.charts()?.expensesByVehicle ?? []).map((item) => ({
      label: item.plateNumber ?? 'Unidad sin placa',
      value: item.total,
      formattedValue: money.format(item.total),
    })),
  );

  protected readonly partialLabel = computed(() => {
    const sources = this.charts()?.unavailableSources ?? [];
    return sources.map((source) => SOURCE_LABELS[source] ?? 'una fuente').join(' y ');
  });
}
