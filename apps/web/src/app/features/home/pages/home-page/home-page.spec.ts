import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { TripSummary } from '../../models/home.models';
import { isoDay } from '../../state/home.store';
import { HomePage } from './home-page';

const BASE = `${environment.apiBaseUrl}/api/v1`;
const TRIPS_URL = `${BASE}/trips`;
const METRICS_RESPONSE = {
  period: { from: '2026-11-01', to: '2026-11-13' },
  totalTrips: 0,
  scheduledTrips: 0,
  assignedTrips: 0,
  inRouteTrips: 0,
  finishedTrips: 0,
  settledTrips: 0,
  totalExpenses: 0,
  approvedExpenses: 0,
  pendingExpenses: 0,
  observedExpenses: 0,
  approvedExpenseTotals: {},
  pendingSettlements: 0,
  incidents: { openCount: 0, source: 'AVAILABLE' },
  partial: false,
};

interface Extras {
  readonly metrics?: Partial<typeof METRICS_RESPONSE>;
  readonly locations?: unknown[];
  readonly alerts?: unknown[];
  readonly incidents?: unknown[];
}

function trip(code: string, status: TripSummary['status'], offset: number): TripSummary {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return {
    id: code,
    code,
    origin: 'Lima',
    destination: code === 'TRP-000003' ? 'Chimbote' : 'Arequipa',
    departureDate: isoDay(date),
    vehicleId: status === 'SCHEDULED' ? null : 'vehicle',
    driverId: status === 'SCHEDULED' ? null : 'driver',
    status,
  };
}

describe('HomePage', () => {
  let fixture: ComponentFixture<HomePage>;
  let http: HttpTestingController;
  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HomePage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(HomePage);
    fixture.detectChanges();
  });
  afterEach(() => http.verify());

  /** Responde los viajes, Fleet, las ubicaciones, las alertas y las incidencias abiertas.
   *  Maneja la request de métricas si está pendiente (no se re-emite al reintentar viajes). */
  function respond(trips: TripSummary[] | null, status = 200, extras: Extras = {}) {
    fixture.detectChanges();
    http
      .match((req) => req.url.includes('/dashboard/metrics'))
      .forEach((req) => req.flush({ ...METRICS_RESPONSE, ...extras.metrics }));
    http.expectOne(`${BASE}/vehicles`).flush([{ id: 'vehicle', plateNumber: 'ABC-123' }]);
    http.expectOne(`${BASE}/drivers`).flush([{ id: 'driver', fullName: 'Luis Quispe' }]);
    http.expectOne(`${BASE}/trips/locations/latest`).flush(extras.locations ?? []);
    http.expectOne(`${BASE}/maintenances/alerts`).flush(extras.alerts ?? []);
    http
      .expectOne((req) => req.url === `${BASE}/incidents` && req.params.get('status') === 'OPEN')
      .flush(extras.incidents ?? []);
    if (status === 200) http.expectOne(TRIPS_URL).flush(trips);
    else http.expectOne(TRIPS_URL).flush(null, { status, statusText: 'Error' });
    fixture.detectChanges();
  }

  it('shows the trip in route, the pending tiles and the trips of today', () => {
    expect(text()).toContain('Cargando el inicio');
    respond(
      [
        trip('TRP-000001', 'IN_ROUTE', 0),
        trip('TRP-000003', 'SCHEDULED', 0),
        trip('TRP-000004', 'FINISHED', -30),
      ],
      200,
      {
        metrics: { pendingExpenses: 7, pendingSettlements: 2 },
        locations: [
          {
            tripId: 'TRP-000001',
            code: 'TRP-000001',
            vehicleId: 'vehicle',
            latitude: -12.05,
            longitude: -77.04,
            accuracyMeters: 10,
            recordedAt: new Date(Date.now() - 4 * 60000).toISOString(),
          },
        ],
        alerts: [
          {
            vehicleId: 'vehicle',
            plateNumber: 'ABC-123',
            state: 'OVERDUE',
            nextMaintenanceDate: '2026-11-20',
            message: 'Vencido',
          },
        ],
      },
    );

    expect(text()).toContain('Panel');
    expect(text()).toContain('1 camión');
    expect(text()).toContain('Lima a Arequipa');
    expect(text()).toContain('Luis Quispe · ABC-123 · hace 4 min');
    expect(text()).toContain('7 gastos');
    expect(text()).toContain('2 por cerrar');
    expect(text()).toContain('Vencido el 20 nov');
    expect(text()).toContain('Viajes de hoy');
    expect(text()).toContain('TRP-000003 · sin conductor');
    expect(text()).not.toContain('TRP-000004');
  });

  it('says when no truck is in route and shows the upcoming departures', () => {
    respond([trip('TRP-000005', 'ASSIGNED', 3)]);

    expect(text()).toContain('Ningún camión en ruta');
    expect(text()).toContain('Próximas salidas');
    expect(text()).toContain('Al día');
    expect(text()).toContain('0 abiertas');
  });

  it('offers a retry when the trips cannot be loaded', () => {
    respond(null, 500);
    expect(text()).toContain('No pudimos cargar el inicio');

    const retry = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((button) => button.textContent?.trim() === 'Reintentar');
    retry!.click();
    respond([]);
    expect(text()).toContain('Aún no hay viajes programados');
  });

  it('shows guided onboarding checklist for a new company when all 3 steps are pending', () => {
    fixture.detectChanges();
    http.match((req) => req.url.includes('/dashboard/metrics')).forEach((req) => req.flush(METRICS_RESPONSE));
    http.expectOne(`${BASE}/vehicles`).flush([]);
    http.expectOne(`${BASE}/drivers`).flush([]);
    http.expectOne(`${BASE}/trips/locations/latest`).flush([]);
    http.expectOne(`${BASE}/maintenances/alerts`).flush([]);
    http.expectOne((req) => req.url === `${BASE}/incidents` && req.params.get('status') === 'OPEN').flush([]);
    http.expectOne(TRIPS_URL).flush([]);
    fixture.detectChanges();

    expect(text()).toContain('Primeros pasos de tu flota');
    expect(text()).toContain('0 de 3 listos');
    expect(text()).toContain('Ir a flota');
    expect(text()).toContain('Ir a conductores');
    expect(text()).toContain('Ir a viajes');
  });

  it('hides onboarding checklist when vehicles, drivers and trips all have records', () => {
    respond([trip('TRP-000001', 'IN_ROUTE', 0)]);

    expect(text()).not.toContain('Primeros pasos de tu flota');
  });

  it('shows partial completion count when only some onboarding steps are completed', () => {
    fixture.detectChanges();
    http.match((req) => req.url.includes('/dashboard/metrics')).forEach((req) => req.flush(METRICS_RESPONSE));
    http.expectOne(`${BASE}/vehicles`).flush([{ id: 'veh-1', plateNumber: 'ABC-123' }]);
    http.expectOne(`${BASE}/drivers`).flush([{ id: 'drv-1', fullName: 'Luis Quispe' }]);
    http.expectOne(`${BASE}/trips/locations/latest`).flush([]);
    http.expectOne(`${BASE}/maintenances/alerts`).flush([]);
    http.expectOne((req) => req.url === `${BASE}/incidents` && req.params.get('status') === 'OPEN').flush([]);
    http.expectOne(TRIPS_URL).flush([]);
    fixture.detectChanges();

    expect(text()).toContain('Primeros pasos de tu flota');
    expect(text()).toContain('2 de 3 listos');
    expect(text()).toContain('Unidad ABC-123 activa en la flota.');
    expect(text()).toContain('Luis Quispe registrado en tu flota.');
    expect(text()).toContain('Ir a viajes');
  });
});
