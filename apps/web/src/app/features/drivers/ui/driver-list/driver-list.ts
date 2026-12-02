import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { DRIVER_STATUS_LABELS, Driver } from '../../models/driver.models';

/** Componente de presentación para listar los conductores registrados. */
@Component({
  selector: 'app-driver-list',
  imports: [DatePipe, UiButton],
  templateUrl: './driver-list.html',
  styleUrl: './driver-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriverList {
  readonly drivers = input<readonly Driver[]>([]);
  readonly loading = input(false);
  /** Indica que hay un texto de búsqueda activo, para explicar una lista vacía. */
  readonly searching = input(false);
  readonly driverSelected = output<Driver>();

  protected readonly statusLabels = DRIVER_STATUS_LABELS;

  /** Primera letra del nombre y del primer apellido, por ejemplo "LQ". */
  protected initials(fullName: string): string {
    return fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join('');
  }

  /** Muestra la categoría como en el lienzo: "AIIIC" pasa a "A-IIIc". */
  protected formatCategory(raw: string): string {
    const match = raw
      .replace(/-/g, '')
      .toUpperCase()
      .match(/^A([IV]+)([ABC])?$/);
    if (!match) {
      return raw;
    }
    return `A-${match[1]}${match[2] ? match[2].toLowerCase() : ''}`;
  }
}
