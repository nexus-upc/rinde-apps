import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import {
  SettlementTripOption,
  SettlementTripStatus,
  TRIP_STATUS_LABELS,
} from '../../models/settlement.models';
import { SettlementStore } from '../../state/settlement.store';
import { AdvanceForm } from '../../ui/advance-form/advance-form';
import { AdvanceList } from '../../ui/advance-list/advance-list';
import { SettlementCloseModal } from '../../ui/settlement-close-modal/settlement-close-modal';
import { SettlementSummary } from '../../ui/settlement-summary/settlement-summary';

type SettlementGroup = 'pending' | 'closed' | 'all';

const dayFormat = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' });

/** Liquidaciones como el lienzo (US25, US26, US27 y US35): viajes por cerrar a la izquierda y su liquidación y anticipos a la derecha. */
@Component({
  selector: 'app-settlements-page',
  providers: [SettlementStore],
  imports: [
    RouterLink,
    StatePanel,
    UiButton,
    AdvanceForm,
    AdvanceList,
    SettlementSummary,
    SettlementCloseModal,
  ],
  templateUrl: './settlements-page.html',
  styleUrl: './settlements-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettlementsPage implements OnInit {
  protected readonly store = inject(SettlementStore);
  private readonly route = inject(ActivatedRoute);
  protected readonly group = signal<SettlementGroup>('pending');
  private fromRoute = false;

  protected readonly pendingCount = computed(
    () => this.store.trips().filter((trip) => trip.status === 'FINISHED').length,
  );

  protected readonly visible = computed(() => {
    const group = this.group();
    const trips = [...this.store.trips()].sort((a, b) =>
      b.departureDate.localeCompare(a.departureDate),
    );
    if (group === 'pending') return trips.filter((trip) => trip.status === 'FINISHED');
    if (group === 'closed') return trips.filter((trip) => trip.status === 'SETTLED');
    return trips;
  });

  constructor() {
    // Sin viaje en la URL, se abre el primero de la lista como en el lienzo.
    effect(() => {
      const first = this.visible()[0];
      if (!this.fromRoute && !this.store.tripId() && first) this.store.loadTrip(first.id);
    });
  }

  ngOnInit(): void {
    this.store.loadTrips();
    const routeTripId =
      this.route.snapshot.paramMap?.get('tripId') ??
      this.route.snapshot.queryParamMap?.get('tripId');
    if (routeTripId) {
      this.fromRoute = true;
      this.store.loadTrip(routeTripId);
    }
  }

  protected setGroup(group: SettlementGroup): void {
    this.group.set(group);
  }

  protected select(trip: SettlementTripOption): void {
    if (trip.id !== this.store.tripId()) this.store.loadTrip(trip.id);
  }

  protected retryTrip(): void {
    if (this.store.tripId()) {
      this.store.loadTrip(this.store.tripId());
    }
  }

  protected route_(trip: SettlementTripOption): string {
    return `${trip.origin} a ${trip.destination}`;
  }

  protected day(trip: SettlementTripOption): string {
    const [year, month, day] = trip.departureDate.split('-').map(Number);
    return dayFormat.format(new Date(year ?? 0, (month ?? 1) - 1, day ?? 1)).replace('.', '');
  }

  protected rowEnd(trip: SettlementTripOption): string {
    if (trip.status === 'FINISHED') return 'Por cerrar';
    if (trip.status === 'SETTLED') return 'Cerrada';
    return TRIP_STATUS_LABELS[trip.status];
  }

  protected tripStatusLabel(status: SettlementTripStatus): string {
    return TRIP_STATUS_LABELS[status] ?? status;
  }
}
