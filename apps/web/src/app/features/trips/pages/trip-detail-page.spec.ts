import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { TripConsolidatedSummary, TripExpense } from '../models/trip.models';
import { TripDetailStore } from '../state/trip-detail.store';
import { TripDetailView } from './trip-detail-view/trip-detail-view';
import { TripDetailPage } from './trip-detail-page';

const BASE = `${environment.apiBaseUrl}/api/v1`;

const MOCK_SUMMARY: TripConsolidatedSummary = {
  tripId: 'trip-1',
  code: 'TRP-000001',
  status: 'FINISHED',
  origin: 'Lima',
  destination: 'Arequipa',
  cargoDescription: 'Repuestos industriales',
  cargoWeightKg: 1200,
  departureDate: '2026-11-01',
  vehicleId: 'veh-1',
  driverId: 'drv-1',
  startedAt: '2026-11-01T07:00:00Z',
  finishedAt: '2026-11-01T18:00:00Z',
  expenseCount: 3,
  expenseTotal: 310,
  expenseCurrency: 'PEN',
  settlementStatus: 'OPEN',
  advanceAmount: 500,
  advanceBalance: 190,
  vehiclePlate: 'ABC-123',
  driverName: 'Luis Quispe',
  expenseCountsByStatus: { REGISTERED: 1, PENDING_SUPPORT: 0, APPROVED: 2, OBSERVED: 0 },
  approvedTotal: 310,
  pendingReviewCount: 1,
  advanceDeliveryMethod: 'TRANSFER',
  settlementId: 'sett-1',
  settlementClosedAt: null,
  openIncidents: [],
  partial: false,
  unavailableSources: [],
};

const EXPENSES: TripExpense[] = [
  {
    id: 'exp-1',
    category: 'FUEL',
    amount: 180.5,
    currency: 'PEN',
    expenseDate: '2026-11-01',
    status: 'APPROVED',
    evidence: { id: 'ev-1' },
    createdAt: '2026-11-01T09:40:00Z',
  },
  {
    id: 'exp-2',
    category: 'FOOD',
    amount: 35,
    currency: 'PEN',
    expenseDate: '2026-11-01',
    status: 'REGISTERED',
    evidence: null,
    createdAt: '2026-11-01T13:20:00Z',
  },
];

describe('TripDetailPage', () => {
  let fixture: ComponentFixture<TripDetailPage>;
  let http: HttpTestingController;

  const root = () => fixture.nativeElement as HTMLElement;
  const text = () => root().textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TripDetailPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'trip-1' }) } },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TripDetailPage);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function flush(
    summary: TripConsolidatedSummary = MOCK_SUMMARY,
    expenses: TripExpense[] | null = EXPENSES,
  ): void {
    const expenseReq = http.expectOne(`${BASE}/trips/trip-1/expenses`);
    if (expenses) expenseReq.flush(expenses);
    else expenseReq.error(new ProgressEvent('error'));
    http.expectOne(`${BASE}/trips/locations/latest`).flush([]);
    http.expectOne(`${BASE}/trips/trip-1/advances`).flush([]);
    http.expectOne(`${BASE}/dashboard/trips/trip-1/summary`).flush(summary);
    fixture.detectChanges();
  }

  it('shows loading state before data arrives', () => {
    expect(text()).toContain('Abriendo el viaje');
    flush();
  });

  it('renders route title, code and status like the design', () => {
    flush();
    expect(root().querySelector('h1')?.textContent).toContain('Lima a Arequipa');
    expect(text()).toContain('TRP-000001');
    expect(text()).toContain('Finalizado');
    expect(text()).toContain('Repuestos industriales');
  });

  it('shows driver and vehicle in the route card', () => {
    flush();
    expect(text()).toContain('Luis Quispe');
    expect(text()).toContain('ABC-123');
  });

  it('lists trip expenses with status and totals', () => {
    flush();
    expect(root().querySelectorAll('.trip__row').length).toBe(2);
    expect(text()).toContain('Combustible');
    expect(text()).toContain('Ver los 2');
    expect(text()).toContain('por revisar');
    expect(text()).toContain('180.50');
  });

  it('keeps the summary when the expense list fails', () => {
    flush(MOCK_SUMMARY, null);
    expect(text()).toContain('3 gastos registrados. No pudimos traer el detalle.');
  });

  it('shows the money card with advance, approved expenses and balance', () => {
    flush();
    expect(text()).toContain('Adelanto por transferencia');
    expect(text()).toContain('500.00');
    expect(text()).toContain('Saldo a devolver');
    expect(text()).toContain('190.00');
    expect(text()).toContain('Liquidación abierta');
  });

  it('uses "Revisar gastos" with the pending count as the main action', () => {
    flush();
    const primary = root().querySelector<HTMLAnchorElement>('.trip__actions a.ui-button--primary');
    expect(primary?.textContent).toContain('Revisar gastos');
    expect(primary?.textContent).toContain('1');
  });

  it('uses "Ver liquidación" when nothing is pending review', () => {
    flush({ ...MOCK_SUMMARY, pendingReviewCount: 0 });
    const primary = root().querySelector<HTMLAnchorElement>('.trip__actions a.ui-button--primary');
    expect(primary?.textContent?.trim()).toBe('Ver liquidación');
  });

  it('shows a plain partial notice without technical names', () => {
    flush({ ...MOCK_SUMMARY, partial: true, unavailableSources: ['INCIDENT'] });
    expect(text()).toContain('No pudimos consultar las incidencias.');
    expect(text()).not.toContain('INCIDENT');
  });

  it('shows open incidents of the trip', () => {
    flush({
      ...MOCK_SUMMARY,
      openIncidents: [
        { id: 'inc-1', type: 'DELAY', status: 'OPEN', reportedAt: '2026-11-01T13:00:00Z' },
      ],
    });
    expect(text()).toContain('Demora');
    expect(text()).toContain('abierta');
  });

  it('shows error state on API failure', () => {
    http.expectOne(`${BASE}/trips/trip-1/expenses`).flush([]);
    http.expectOne(`${BASE}/trips/locations/latest`).flush([]);
    http.expectOne(`${BASE}/trips/trip-1/advances`).flush([]);
    http.expectOne(`${BASE}/dashboard/trips/trip-1/summary`).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(text()).toContain('No se pudo abrir el viaje');
  });

  it('shows the registered advance before the settlement exists', () => {
    http.expectOne(`${BASE}/trips/trip-1/expenses`).flush([]);
    http.expectOne(`${BASE}/trips/locations/latest`).flush([]);
    http.expectOne(`${BASE}/trips/trip-1/advances`).flush([
      {
        id: 'adv-1',
        tripId: 'trip-1',
        amount: 350,
        currency: 'PEN',
        deliveryMethod: 'CASH',
        registeredBy: 'usr-1',
        registeredAt: '2026-11-30T12:00:00Z',
      },
    ]);
    http.expectOne(`${BASE}/dashboard/trips/trip-1/summary`).flush({
      ...MOCK_SUMMARY,
      status: 'ASSIGNED',
      advanceAmount: null,
      advanceBalance: null,
      advanceDeliveryMethod: null,
      settlementId: null,
      approvedTotal: 0,
    });
    fixture.detectChanges();
    expect(text()).toContain('Adelanto en efectivo');
    expect(text()).toContain('350.00');
  });

  it('hides "Registrar adelanto" once the trip has left', () => {
    flush();
    expect(text()).not.toContain('Registrar adelanto');
  });

  it('opens the advance card from its button on an assigned trip', () => {
    flush({
      ...MOCK_SUMMARY,
      status: 'ASSIGNED',
      startedAt: null,
      finishedAt: null,
      pendingReviewCount: 0,
      settlementId: null,
    });
    const button = Array.from(root().querySelectorAll<HTMLButtonElement>('button')).find(
      (b) => b.textContent?.trim() === 'Registrar adelanto',
    );
    button?.click();
    fixture.detectChanges();
    expect(document.querySelector('.ui-morph__card app-trip-advance-form')).not.toBeNull();
  });

  it('posts the advance and reloads the trip', () => {
    flush({ ...MOCK_SUMMARY, status: 'ASSIGNED' });
    const store = fixture.debugElement
      .query(By.directive(TripDetailView))
      .injector.get(TripDetailStore);
    store.openAdvanceForm();
    store.registerAdvance({ amount: 350, currency: 'PEN', deliveryMethod: 'TRANSFER' });

    const postReq = http.expectOne(`${BASE}/trips/trip-1/advances`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      amount: 350,
      currency: 'PEN',
      deliveryMethod: 'TRANSFER',
    });
    postReq.flush({
      id: 'adv-1',
      tripId: 'trip-1',
      amount: 350,
      currency: 'PEN',
      deliveryMethod: 'TRANSFER',
      registeredBy: 'usr-1',
      registeredAt: '2026-11-30T12:00:00Z',
    });

    flush();
    expect(store.showAdvanceForm()).toBe(false);
  });
});
