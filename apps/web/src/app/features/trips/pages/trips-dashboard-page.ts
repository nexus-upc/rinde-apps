import { ArcMorph } from '@shared/ui/arc-morph/arc-morph';
import { TripPeekService } from '@core/navigation/trip-peek.service';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { CreateTripPayload, TripStatus } from '../models/trip.models';
import { TripsDashboardStore } from '../state/trips-dashboard.store';
import { TripForm } from '../ui/trip-form/trip-form';
import { TripList } from '../ui/trip-list/trip-list';

type StatusGroup = 'all' | 'route' | 'scheduled' | 'done';

const GROUPS: Record<Exclude<StatusGroup, 'all'>, readonly TripStatus[]> = {
  route: ['IN_ROUTE'],
  scheduled: ['SCHEDULED', 'ASSIGNED'],
  done: ['FINISHED', 'SETTLED'],
};

const monthFormat = new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' });
const monthOnly = new Intl.DateTimeFormat('es-PE', { month: 'long' });

/** Viajes como el lienzo (US14, US16): buscador, estados, mes y la lista con conductor y unidad. */
@Component({
  selector: 'app-trips-dashboard-page',
  providers: [TripsDashboardStore],
  imports: [ArcMorph, StatePanel, TripList, TripForm],
  templateUrl: './trips-dashboard-page.html',
  styleUrl: './trips-dashboard-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripsDashboardPage {
  protected readonly store = inject(TripsDashboardStore);
  protected readonly tripPeek = inject(TripPeekService);

  protected readonly showForm = signal(false);
  protected readonly query = signal('');
  protected readonly group = signal<StatusGroup>('all');
  /** AAAA-MM o "all". Se fija al mes actual cuando hay viajes en él. */
  protected readonly month = signal<string>('all');
  private monthChosen = false;

  protected readonly months = computed(() =>
    [...new Set(this.store.trips().map((trip) => trip.departureDate.slice(0, 7)))]
      .sort()
      .reverse()
      .map((value) => ({ value, label: capitalize(monthFormat.format(toDate(value))) })),
  );

  /** Viajes del mes elegido; sobre ellos se cuentan los estados. */
  private readonly inMonth = computed(() => {
    const month = this.month();
    const trips = this.store.trips();
    return month === 'all' ? trips : trips.filter((trip) => trip.departureDate.startsWith(month));
  });

  protected readonly counts = computed(() => {
    const trips = this.inMonth();
    return {
      route: trips.filter((trip) => GROUPS.route.includes(trip.status)).length,
      scheduled: trips.filter((trip) => GROUPS.scheduled.includes(trip.status)).length,
    };
  });

  protected readonly visible = computed(() => {
    const group = this.group();
    const text = normalize(this.query());
    const plates = this.store.plates();
    const drivers = this.store.drivers();
    return [...this.inMonth()]
      .filter((trip) => group === 'all' || GROUPS[group].includes(trip.status))
      .filter((trip) => {
        if (!text) return true;
        const haystack = [
          trip.code,
          trip.origin,
          trip.destination,
          trip.vehicleId ? plates.get(trip.vehicleId) : '',
          trip.driverId ? drivers.get(trip.driverId) : '',
        ];
        return haystack.some((value) => value && normalize(value).includes(text));
      })
      .sort(
        (a, b) => b.departureDate.localeCompare(a.departureDate) || b.code.localeCompare(a.code),
      );
  });

  protected readonly summary = computed(() => {
    const total = this.inMonth().length;
    const shown = this.visible().length;
    const month = this.month();
    const where =
      month === 'all' ? 'en total' : `en ${monthOnly.format(toDate(month)).toLowerCase()}`;
    return shown === total ? `${total} ${where}` : `${shown} de ${total} ${where}`;
  });

  constructor() {
    this.store.load();
    effect(() => {
      const months = this.months();
      if (this.monthChosen || !months.length) return;
      const now = new Date();
      const current = `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}`;
      this.month.set(months.some((item) => item.value === current) ? current : 'all');
    });
  }

  protected setGroup(group: StatusGroup): void {
    this.group.set(group);
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onMonth(event: Event): void {
    this.monthChosen = true;
    this.month.set((event.target as HTMLSelectElement).value);
  }

  protected createTrip(payload: CreateTripPayload): void {
    this.store.create(payload, () => this.showForm.set(false));
  }
}

function toDate(month: string): Date {
  const [year, value] = month.split('-').map(Number);
  return new Date(year ?? 0, (value ?? 1) - 1, 1);
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
