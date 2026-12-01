import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { TripConsolidatedSummary } from '../models/trip.models';
import { TripDetailStore } from '../state/trip-detail.store';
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

describe('TripDetailPage', () => {
  let fixture: ComponentFixture<TripDetailPage>;
  let http: HttpTestingController;

  const root = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TripDetailPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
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

  function flush(summary: TripConsolidatedSummary = MOCK_SUMMARY): void {
    http.expectOne(`${BASE}/dashboard/trips/trip-1/summary`).flush(summary);
    fixture.detectChanges();
  }

  it('shows loading state before data arrives', () => {
    expect(root().textContent).toContain('Cargando resumen consolidado');
    flush();
  });

  it('renders trip header with code, status and description', () => {
    flush();
    expect(root().textContent).toContain('TRP-000001');
    expect(root().textContent).toContain('Finalizado');
    expect(root().textContent).toContain('Lima a Arequipa');
    expect(root().textContent).toContain('Repuestos industriales');
  });

  it('shows vehicle plate and driver name', () => {
    flush();
    expect(root().textContent).toContain('ABC-123');
    expect(root().textContent).toContain('Luis Quispe');
  });

  it('shows advance amount and delivery method', () => {
    flush();
    expect(root().textContent).toContain('500');
    expect(root().textContent).toContain('Transferencia bancaria');
  });

  it('shows expense counts by status', () => {
    flush();
    expect(root().textContent).toContain('3 registrados');
    expect(root().textContent).toContain('1 por revisar');
  });

  it('shows primary action "Revisar gastos" when there are pending reviews', () => {
    flush();
    const links = Array.from(root().querySelectorAll('a'));
    const primary = links.find((a) => a.className.includes('primary'));
    expect(primary?.textContent?.trim()).toBe('Revisar gastos');
  });

  it('shows primary action "Ver liquidación" when no pending reviews', () => {
    flush({ ...MOCK_SUMMARY, pendingReviewCount: 0, settlementId: 'sett-1' });
    const links = Array.from(root().querySelectorAll('a'));
    const primary = links.find((a) => a.className.includes('primary'));
    expect(primary?.textContent?.trim()).toBe('Ver liquidación');
  });

  it('shows empty state when no expenses or incidents', () => {
    flush({
      ...MOCK_SUMMARY,
      expenseCount: 0,
      openIncidents: [],
      expenseCountsByStatus: { REGISTERED: 0, PENDING_SUPPORT: 0, APPROVED: 0, OBSERVED: 0 },
    });
    expect(root().textContent).toContain('aún no registra gastos ni incidencias');
  });

  it('shows partial warning when partial flag is true', () => {
    flush({ ...MOCK_SUMMARY, partial: true, unavailableSources: ['INCIDENT'] });
    expect(root().textContent).toContain('Información parcial');
    expect(root().textContent).toContain('incidencias');
  });

  it('shows open incidents when present', () => {
    flush({
      ...MOCK_SUMMARY,
      openIncidents: [
        { id: 'inc-1', type: 'DELAY', status: 'OPEN', reportedAt: '2026-11-01T13:00:00Z' },
      ],
    });
    expect(root().textContent).toContain('Incidencias abiertas (1)');
    expect(root().textContent).toContain('Demora');
  });

  it('shows error state and retry button on API failure', () => {
    http.expectOne(`${BASE}/dashboard/trips/trip-1/summary`).error(new ProgressEvent('error'));
    fixture.detectChanges();
    expect(root().textContent).toContain('No se pudo cargar el viaje');
  });

  it('shows "Registrar adelanto" button enabled', () => {
    flush();
    const buttons = Array.from(root().querySelectorAll<HTMLButtonElement>('button'));
    const advBtn = buttons.find((b) => b.textContent?.trim() === 'Registrar adelanto');
    expect(advBtn).not.toBeUndefined();
    expect(advBtn?.disabled).toBeFalsy();
  });

  it('shows advance form when "Registrar adelanto" is clicked', () => {
    flush();
    const buttons = Array.from(root().querySelectorAll<HTMLButtonElement>('button'));
    const advBtn = buttons.find((b) => b.textContent?.trim() === 'Registrar adelanto')!;
    advBtn.click();
    fixture.detectChanges();
    expect(root().querySelector('app-trip-advance-form')).not.toBeNull();
  });

  it('calls POST on advance register and refreshes summary on success', () => {
    flush();
    const store = fixture.debugElement.injector.get(TripDetailStore);
    store.openAdvanceForm();
    fixture.detectChanges();

    store.registerAdvance({ amount: 350, currency: 'PEN', deliveryMethod: 'TRANSFER' });
    fixture.detectChanges();

    const postReq = http.expectOne(`${BASE}/trips/trip-1/advances`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ amount: 350, currency: 'PEN', deliveryMethod: 'TRANSFER' });
    postReq.flush({
      id: 'adv-1',
      tripId: 'trip-1',
      amount: 350,
      currency: 'PEN',
      deliveryMethod: 'TRANSFER',
      registeredBy: 'usr-1',
      registeredAt: '2026-11-30T12:00:00Z',
    });

    http.expectOne(`${BASE}/dashboard/trips/trip-1/summary`).flush(MOCK_SUMMARY);
    fixture.detectChanges();

    expect(root().querySelector('app-trip-advance-form')).toBeNull();
  });
});
