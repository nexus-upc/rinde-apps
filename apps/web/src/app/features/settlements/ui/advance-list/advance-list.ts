import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { formatPen } from '@shared/formatters/formatters';
import {
  DELIVERY_METHOD_LABELS,
  DeliveryMethod,
  TripAdvance,
} from '../../models/settlement.models';

/** Tabla de anticipos registrados para un viaje (US25). */
@Component({
  selector: 'app-advance-list',
  imports: [DatePipe],
  templateUrl: './advance-list.html',
  styleUrl: './advance-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdvanceList {
  readonly advances = input.required<readonly TripAdvance[]>();

  protected methodLabel(method: DeliveryMethod): string {
    return DELIVERY_METHOD_LABELS[method] ?? method;
  }

  /** Soles con el formato de la web (S/ 1 234.50); otras monedas con su código. */
  protected money(value: number, currency: string | null): string {
    const code = currency || 'PEN';
    return code === 'PEN'
      ? formatPen(value)
      : new Intl.NumberFormat('es-PE', { style: 'currency', currency: code }).format(value);
  }
}
