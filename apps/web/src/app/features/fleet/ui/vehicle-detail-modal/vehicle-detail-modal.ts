import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { formatDate, formatDateTime } from '@shared/formatters/formatters';
import { FilterBar } from '@shared/ui/filter-bar/filter-bar';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { StatusBadge } from '@shared/ui/status-badge/status-badge';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import {
  HistoryBadgeTone,
  MAINTENANCE_STATE_LABELS,
  VEHICLE_STATUS_LABELS,
  Vehicle,
  VehicleHealthStatus,
  VehicleHistory,
  VehicleHistoryFilters,
  VehicleHistoryItem,
  VehicleHistoryUnavailableSource,
  formatHistoryStatus,
  formatHistoryTitle,
  formatUnavailableSourcesNotice,
  historyStatusTone,
} from '../../models/fleet.models';

const ISO_DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

interface NextMaintenance {
  readonly date: string;
  readonly text: string;
  readonly overdue: boolean;
}

/** Ficha de la unidad en el panel derecho: encabezado, tres tarjetas de mantenimiento e historial. */
@Component({
  selector: 'app-vehicle-detail-modal',
  imports: [DecimalPipe, RouterLink, FilterBar, StatePanel, StatusBadge, UiButton],
  templateUrl: './vehicle-detail-modal.html',
  styleUrl: './vehicle-detail-modal.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehicleDetailModal {
  readonly vehicle = input<Vehicle | null>(null);
  readonly health = input<VehicleHealthStatus | null>(null);
  readonly healthLoading = input(false);
  readonly healthError = input<string | null>(null);

  readonly history = input<VehicleHistory | null>(null);
  readonly historyState = input<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly historyError = input<string | null>(null);
  readonly historyFrom = input('');
  readonly historyTo = input('');

  readonly closeModal = output<void>();
  readonly recordMaintenanceRequested = output<string>();
  readonly historyFiltered = output<VehicleHistoryFilters>();
  readonly historyRangeReset = output<void>();
  readonly historyRetryRequested = output<void>();

  protected readonly statusLabels = VEHICLE_STATUS_LABELS;
  protected readonly maintenanceLabels = MAINTENANCE_STATE_LABELS;

  protected onDateFilterChange(from: string, to: string): void {
    this.historyFiltered.emit({ from, to });
  }

  protected formatItemDate(item: VehicleHistoryItem): string {
    if (item.type === 'MAINTENANCE') {
      // Mantenimiento usa solo el día sin hora para evitar corrimiento en UTC-5.
      return formatDate(item.date.slice(0, 10));
    }
    return formatDateTime(item.date);
  }

  /** Próxima fecha de mantenimiento en formato corto y su distancia en días desde hoy. */
  protected nextMaintenance(): NextMaintenance | null {
    const raw = this.history()?.nextMaintenanceDate ?? this.health()?.nextMaintenanceDate;
    const match = raw ? ISO_DATE_ONLY.exec(raw) : null;
    if (!match) return null;

    const [, year, month, day] = match;
    const target = new Date(Number(year), Number(month) - 1, Number(day));
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.round((target.getTime() - today.getTime()) / 86_400_000);
    const date = `${day}/${month}`;

    if (days < 0) {
      const late = -days;
      return { date, text: `vencido hace ${late} ${late === 1 ? 'día' : 'días'}`, overdue: true };
    }
    if (days === 0) return { date, text: 'hoy', overdue: false };
    return { date, text: `en ${days} ${days === 1 ? 'día' : 'días'}`, overdue: false };
  }

  protected formatTitle(item: VehicleHistoryItem): string {
    return formatHistoryTitle(item);
  }

  protected formatStatus(status: string | null): string | null {
    return formatHistoryStatus(status);
  }

  protected statusTone(status: string | null): HistoryBadgeTone {
    return historyStatusTone(status);
  }

  protected unavailableNotice(sources: readonly VehicleHistoryUnavailableSource[]): string {
    return formatUnavailableSourcesNotice(sources);
  }
}
