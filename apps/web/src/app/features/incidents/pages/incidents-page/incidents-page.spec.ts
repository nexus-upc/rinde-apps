import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { environment } from '../../../../../environments/environment';
import { Incident } from '../../models/incident.models';
import { IncidentsPage } from './incidents-page';

const BASE = `${environment.apiBaseUrl}/api/v1`;

const MOCK_INCIDENTS: Incident[] = [
  {
    id: 'inc-1',
    tripId: 'trip-1',
    vehicleId: 'veh-1',
    reportedBy: 'conductor@example.test',
    type: 'BREAKDOWN',
    description: 'Falla en neumático posterior derecho en Panamericana Sur',
    evidenceUrl: 'https://cdn.example.com/evidencias/inc-1.jpg',
    status: 'OPEN',
    reportedAt: '2026-11-11T10:00:00Z',
    resolution: null,
    updatedAt: '2026-11-11T10:00:00Z',
  },
  {
    id: 'inc-2',
    tripId: 'trip-2',
    vehicleId: 'veh-2',
    reportedBy: 'conductor2@example.test',
    type: 'DELAY',
    description: 'Desvío por mantenimiento vial en la sierra central',
    evidenceUrl: null,
    status: 'CLOSED',
    reportedAt: '2026-11-10T15:30:00Z',
    resolution: {
      action: 'Se coordinó nueva ventana de entrega con almacén destino.',
      closedBy: 'ops@example.test',
      closedAt: '2026-11-10T18:00:00Z',
    },
    updatedAt: '2026-11-10T18:00:00Z',
  },
];

const MOCK_TRIPS = [{ id: 'trip-1', code: 'TRP-000101', origin: 'Lima', destination: 'Ica' }];
const MOCK_VEHICLES = [{ id: 'veh-1', plateNumber: 'ABC-123', brand: 'Volvo', model: 'FH' }];
const MOCK_DRIVERS = [{ userId: 'conductor@example.test', fullName: 'Rosa Huamán' }];

describe('IncidentsPage', () => {
  let fixture: ComponentFixture<IncidentsPage>;
  let http: HttpTestingController;

  const root = () => fixture.nativeElement as HTMLElement;

  const buttonByText = (text: string, scope: ParentNode = root()) =>
    Array.from(scope.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);

  const panel = () => root().querySelector('app-incident-detail-panel') as HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IncidentsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({}),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IncidentsPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function flushInitial(
    incidents: Incident[] = MOCK_INCIDENTS,
    drivers: { userId: string | null; fullName: string }[] = MOCK_DRIVERS,
  ): void {
    http.expectOne(`${BASE}/trips`).flush(MOCK_TRIPS);
    http.expectOne(`${BASE}/vehicles`).flush(MOCK_VEHICLES);
    http.expectOne(`${BASE}/drivers`).flush(drivers);
    http.expectOne(`${BASE}/incidents`).flush(incidents);
    fixture.detectChanges();
  }

  it('loads the list in the "Sin cerrar" mode and selects the first incident automatically', () => {
    fixture.detectChanges();
    flushInitial();

    const text = root().textContent ?? '';
    expect(text).toContain('Incidencias');
    expect(text).toContain('1 abierta · 0 en atención');
    expect(text).toContain('Falla mecánica');
    expect(text).toContain('TRP-000101');
    expect(text).toContain('ABC-123');
    expect(text).not.toContain('Desvío por mantenimiento');

    // Sin clic previo, el panel muestra la primera incidencia abierta.
    expect(panel().textContent).toContain('Falla en neumático posterior derecho');
    expect(panel().querySelector('a[href="https://cdn.example.com/evidencias/inc-1.jpg"]')).not.toBeNull();
  });

  it('resolves the reporter userId into the driver name in the row and the panel', () => {
    fixture.detectChanges();
    flushInitial();

    expect(root().querySelector('.incident-row')?.textContent).toContain('Rosa Huamán');
    expect(root().querySelector('.incident-row')?.textContent).not.toContain('conductor@example.test');
    expect(panel().textContent).toContain('Rosa Huamán');
  });

  it('shows "Conductor no registrado" when the reporter is not in the driver list or the call fails', () => {
    fixture.detectChanges();
    flushInitial(MOCK_INCIDENTS, []);

    expect(panel().textContent).toContain('Conductor no registrado');
    expect(panel().textContent).not.toContain('conductor@example.test');
  });

  it('filters by mode and keeps the summary in sync', () => {
    fixture.detectChanges();
    flushInitial();

    buttonByText('Cerradas', root().querySelector('.segmented') as HTMLElement)?.click();
    fixture.detectChanges();

    const reqClosed = http.expectOne(`${BASE}/incidents?status=CLOSED`);
    expect(reqClosed.request.method).toBe('GET');
    reqClosed.flush([MOCK_INCIDENTS[1]!]);
    fixture.detectChanges();

    expect(root().textContent).toContain('1 cerrada');

    buttonByText('Todas', root().querySelector('.segmented') as HTMLElement)?.click();
    fixture.detectChanges();

    http.expectOne(`${BASE}/incidents`).flush(MOCK_INCIDENTS);
    fixture.detectChanges();

    expect(root().textContent).toContain('1 sin cerrar · 1 cerrada');
  });

  it('opens an incident from the list, transitions OPEN incident to IN_PROGRESS, and displays 409 API errors', () => {
    fixture.detectChanges();
    flushInitial();

    const row = Array.from(root().querySelectorAll('.incident-row')).find((r) =>
      r.textContent?.includes('Falla mecánica'),
    ) as HTMLButtonElement;
    row.click();
    fixture.detectChanges();

    const reqDetail = http.expectOne(`${BASE}/incidents/inc-1`);
    expect(reqDetail.request.method).toBe('GET');
    reqDetail.flush(MOCK_INCIDENTS[0]!);
    fixture.detectChanges();

    const progressBtn = buttonByText('Iniciar atención', panel());
    progressBtn?.click();
    fixture.detectChanges();

    const reqPatch = http.expectOne(`${BASE}/incidents/inc-1/status`);
    expect(reqPatch.request.method).toBe('PATCH');
    expect(reqPatch.request.body).toEqual({ status: 'IN_PROGRESS' });
    reqPatch.flush(
      { detail: 'Solo una incidencia abierta puede pasar a atención.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(root().textContent).toContain(
      'Solo una incidencia abierta puede pasar a atención.',
    );

    progressBtn?.click();
    fixture.detectChanges();

    http.expectOne(`${BASE}/incidents/inc-1/status`).flush({
      ...MOCK_INCIDENTS[0]!,
      status: 'IN_PROGRESS',
    });
    fixture.detectChanges();

    expect(panel().textContent).toContain('En atención');
  });

  it('closes incident with action, displays closedAt and closedBy, and handles 409 on already closed incident', () => {
    fixture.detectChanges();
    flushInitial();

    const row = Array.from(root().querySelectorAll('.incident-row')).find((r) =>
      r.textContent?.includes('Falla mecánica'),
    ) as HTMLButtonElement;
    row.click();
    fixture.detectChanges();
    http.expectOne(`${BASE}/incidents/inc-1`).flush(MOCK_INCIDENTS[0]!);
    fixture.detectChanges();

    buttonByText('Cerrar incidencia', panel())?.click();
    fixture.detectChanges();

    const closeForm = root().querySelector(
      'form[aria-labelledby="incident-close-title"]',
    ) as HTMLFormElement;
    const actionTextarea = root().querySelector('#incident-close-action') as HTMLTextAreaElement;
    actionTextarea.value = 'Se reemplazó el neumático dañado y continuó la ruta.';
    actionTextarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    closeForm.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const reqConflict = http.expectOne(`${BASE}/incidents/inc-1/close`);
    expect(reqConflict.request.method).toBe('POST');
    expect(reqConflict.request.body).toEqual({
      action: 'Se reemplazó el neumático dañado y continuó la ruta.',
    });
    reqConflict.flush(
      { detail: 'La incidencia ya está cerrada.' },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(root().textContent).toContain('La incidencia ya está cerrada.');

    closeForm.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    http.expectOne(`${BASE}/incidents/inc-1/close`).flush({
      ...MOCK_INCIDENTS[0]!,
      status: 'CLOSED',
      resolution: {
        action: 'Se reemplazó el neumático dañado y continuó la ruta.',
        closedBy: 'admin@example.test',
        closedAt: '2026-11-11T14:30:00Z',
      },
      updatedAt: '2026-11-11T14:30:00Z',
    });
    fixture.detectChanges();

    expect(panel().textContent).toContain('Resolución y cierre');
    expect(panel().textContent).toContain('admin@example.test');
    expect(panel().textContent).toContain(
      'Se reemplazó el neumático dañado y continuó la ruta.',
    );
  });
});

describe('IncidentsPage con filtro recibido por query params', () => {
  let fixture: ComponentFixture<IncidentsPage>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IncidentsPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              queryParamMap: convertToParamMap({ tripId: 'trip-1' }),
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(IncidentsPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('shows the trip filter chip and removes it with "Quitar filtro", reloading the list', () => {
    fixture.detectChanges();
    http.expectOne(`${BASE}/trips`).flush(MOCK_TRIPS);
    http.expectOne(`${BASE}/vehicles`).flush(MOCK_VEHICLES);
    http.expectOne(`${BASE}/drivers`).flush(MOCK_DRIVERS);
    http.expectOne(`${BASE}/incidents?tripId=trip-1`).flush(MOCK_INCIDENTS);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Filtrado por viaje');

    const removeBtn = Array.from(root.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Quitar filtro',
    );
    removeBtn?.click();
    fixture.detectChanges();

    http.expectOne(`${BASE}/incidents`).flush(MOCK_INCIDENTS);
    fixture.detectChanges();

    expect(root.textContent).not.toContain('Filtrado por viaje');
  });
});
