import { TripPeekService } from '@core/navigation/trip-peek.service';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { DriversStore } from '../../state/drivers.store';
import { DriverDetailModal } from '../../ui/driver-detail-modal/driver-detail-modal';
import { DriverForm } from '../../ui/driver-form/driver-form';
import { DriverList } from '../../ui/driver-list/driver-list';

/** Página principal del módulo de Conductores: listado, alta y selector de cuentas DRIVER (US13). */
@Component({
  selector: 'app-drivers-page',
  providers: [DriversStore],
  imports: [PageHeader, StatePanel, UiButton, DriverForm, DriverList, DriverDetailModal],
  templateUrl: './drivers-page.html',
  styleUrl: './drivers-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DriversPage {
  /** Fila desde la que se abrió la ficha; la tarjeta crece desde ella. */
  protected readonly detailOrigin = signal<HTMLElement | null>(null);

  protected rememberOrigin(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    const row = target?.closest<HTMLElement>('li') ?? target?.closest<HTMLElement>('button');
    if (row) this.detailOrigin.set(row);
  }

  protected readonly store = inject(DriversStore);
  protected readonly tripPeek = inject(TripPeekService);
  private readonly injector = inject(Injector);

  /** Texto de búsqueda por nombre o número de licencia; filtra solo la vista. */
  protected readonly query = signal('');
  protected readonly searching = computed(() => this.query().trim() !== '');
  protected readonly visibleDrivers = computed(() => {
    const term = this.query().trim().toLowerCase();
    if (!term) {
      return this.store.drivers();
    }
    return this.store.drivers().filter(
      (driver) =>
        driver.fullName.toLowerCase().includes(term) ||
        driver.licenseNumber.toLowerCase().includes(term),
    );
  });

  private readonly trigger = viewChild<UiButton, ElementRef<HTMLButtonElement>>('createTrigger', {
    read: ElementRef,
  });

  constructor() {
    this.store.load();
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected closeCreate(): void {
    this.store.closeCreate();
    afterNextRender(() => this.trigger()?.nativeElement.focus(), { injector: this.injector });
  }
}
