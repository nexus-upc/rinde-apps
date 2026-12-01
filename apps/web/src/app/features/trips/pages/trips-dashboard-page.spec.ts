import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { TripStatus, TripSummary } from '../models/trip.models';
import { TripsDashboardPage } from './trips-dashboard-page';

const BASE = `${environment.apiBaseUrl}/api/v1`;

function localDay(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function trip(code: string, status: TripStatus, destination: string, driverId: string | null) {
  return {
    id: code,
    code,
    origin: 'Lima',
    destination,
    departureDate: localDay(0),
    vehicleId: driverId ? 'vehicle-1' : null,
    driverId,
    status,
  } satisfies TripSummary;
}

describe('TripsDashboardPage', () => {
  let fixture: ComponentFixture<TripsDashboardPage>;
  let http: HttpTestingController;
  const root = () => fixture.nativeElement as HTMLElement;
  const codes = () =>
    Array.from(root().querySelectorAll('.trip-list__row')).map((row) =>
      row.querySelector('span')?.textContent?.trim(),
    );

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TripsDashboardPage],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(TripsDashboardPage);
    fixture.detectChanges();
    http
      .expectOne(`${BASE}/trips`)
      .flush([
        trip('TRP-000001', 'IN_ROUTE', 'Trujillo', 'driver-1'),
        trip('TRP-000002', 'SCHEDULED', 'Arequipa', null),
        trip('TRP-000003', 'FINISHED', 'Ica', 'driver-2'),
      ]);
    http.expectOne(`${BASE}/vehicles`).flush([{ id: 'vehicle-1', plateNumber: 'BXR-842' }]);
    http.expectOne(`${BASE}/drivers`).flush([
      { id: 'driver-1', fullName: 'Luis Quispe' },
      { id: 'driver-2', fullName: 'Rosa Huamán' },
    ]);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('lists the trips with driver, plate and status like the design', () => {
    expect(codes()).toHaveLength(3);
    expect(root().textContent).toContain('Luis Quispe');
    expect(root().textContent).toContain('BXR-842');
    expect(root().textContent).toContain('Sin conductor');
    expect(root().textContent).toContain('En ruta');
    expect(root().querySelector('.trips__title span')?.textContent).toContain('3 en');
  });

  it('filters by status group and by text without accents', () => {
    const inRoute = Array.from(root().querySelectorAll<HTMLButtonElement>('.segmented__item')).find(
      (button) => button.textContent?.includes('En ruta'),
    )!;
    inRoute.click();
    fixture.detectChanges();
    expect(codes()).toEqual(['TRP-000001']);
    expect(root().querySelector('.trips__title span')?.textContent).toContain('1 de 3');

    Array.from(root().querySelectorAll<HTMLButtonElement>('.segmented__item'))
      .find((button) => button.textContent?.trim() === 'Todos')!
      .click();
    const search = root().querySelector<HTMLInputElement>('.trips__search input')!;
    search.value = 'huaman';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(codes()).toEqual(['TRP-000003']);

    search.value = 'zzz';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(root().textContent).toContain('Ningún viaje coincide');
  });
});
