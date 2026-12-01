import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { TripDetailView } from './trip-detail-view/trip-detail-view';

/** Detalle del viaje como página propia, para enlaces directos y avisos (contrato C1). */
@Component({
  selector: 'app-trip-detail-page',
  imports: [TripDetailView],
  template: `<app-trip-detail-view class="arc-entrance-stage" [tripId]="tripId" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripDetailPage {
  protected readonly tripId = inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '';
}
