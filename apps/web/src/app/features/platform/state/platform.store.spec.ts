import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PlatformStore } from './platform.store';

const company = {
  id: 'company',
  tradeName: 'Transportes de prueba',
  ruc: '20123456789',
  status: 'ACTIVE',
  accessSuspended: false,
};

const identity = { companies: 24, suspendedCompanies: 2, companyUsers: 186 };
const billing = {
  plans: 4,
  activePlans: 3,
  subscriptions: 27,
  pendingSubscriptions: 3,
  confirmedPayments: 38,
  confirmedAmount: 4320,
  currency: 'PEN',
  paymentMode: 'SIMULATED',
};
const monthly = [
  { month: '2026-10', confirmedPayments: 30, confirmedAmount: 3760 },
  { month: '2026-11', confirmedPayments: 38, confirmedAmount: 4320 },
];
const attention = [
  {
    tenantId: 'tenant-1',
    companyName: 'Carga Norte EIRL',
    planName: 'Plan Básico',
    reason: 'EXPIRING',
    expiresAt: '2026-12-03T12:00:00Z',
  },
];

describe('PlatformStore', () => {
  let store: PlatformStore;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PlatformStore, provideHttpClient(), provideHttpClientTesting()],
    });
    store = TestBed.inject(PlatformStore);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const page = { items: [company], page: 0, size: 20, total: 1 };

  function flushOverview() {
    http.expectOne((r) => r.url.endsWith('/platform/overview')).flush(identity);
    http.expectOne((r) => r.url.endsWith('/billing/overview')).flush(billing);
  }

  it('uses server pagination and the submitted company search', () => {
    store.init('companies');
    http.expectOne((r) => r.url.endsWith('/companies')).flush(page);

    store.search('  Transportes  ');
    const request = http.expectOne(
      (r) => r.url.endsWith('/companies') && r.params.get('search') === 'Transportes',
    );
    expect(request.request.params.get('page')).toBe('0');
    request.flush(page);

    expect(store.companies()).toEqual([company]);
    expect(store.pagination().total).toBe(1);
  });

  it('recovers after an unavailable API without inventing overview values', () => {
    store.init('companies');
    http
      .expectOne((r) => r.url.endsWith('/companies'))
      .flush({ detail: 'Servicio no disponible' }, { status: 503, statusText: 'Unavailable' });

    expect(store.request.error()).toBe('Servicio no disponible');
    expect(store.ready()).toBe(false);

    store.load();
    http.expectOne((r) => r.url.endsWith('/companies')).flush(page);

    expect(store.ready()).toBe(true);
    expect(store.request.error()).toBeNull();
  });

  it('submits one reasoned access change and reloads the confirmed state', () => {
    store.init('companies');
    http.expectOne((r) => r.url.endsWith('/companies')).flush(page);

    let done = 0;
    store.changeAccess(company, 'Solicitud de soporte', () => done++);
    store.changeAccess(company, 'Otra solicitud', () => done++);

    const request = http.expectOne((r) => r.url.endsWith('/companies/company/access'));
    expect(request.request.body).toEqual({ suspended: true, reason: 'Solicitud de soporte' });
    request.flush({ ...company, accessSuspended: true });
    http
      .expectOne((r) => r.url.endsWith('/companies'))
      .flush({ ...page, items: [{ ...company, accessSuspended: true }] });

    expect(done).toBe(1);
    expect(store.companies()[0]?.accessSuspended).toBe(true);
  });

  it('loads the monthly collections and attention rows with the overview', () => {
    store.init('overview');
    flushOverview();
    http
      .expectOne((r) => r.url.endsWith('/billing/monthly') && r.params.get('months') === '6')
      .flush(monthly);
    http.expectOne((r) => r.url.endsWith('/billing/attention')).flush(attention);

    expect(store.overview()?.billing.confirmedAmount).toBe(4320);
    expect(store.monthly()).toEqual(monthly);
    expect(store.attention()).toEqual(attention);
    expect(store.monthlyRequest.error()).toBeNull();
    expect(store.attentionRequest.error()).toBeNull();
  });

  it('keeps the rest of the overview when the monthly collections fail, then retries them', () => {
    store.init('overview');
    flushOverview();
    http
      .expectOne((r) => r.url.endsWith('/billing/monthly'))
      .flush({ detail: 'Servicio no disponible' }, { status: 503, statusText: 'Unavailable' });
    http.expectOne((r) => r.url.endsWith('/billing/attention')).flush(attention);

    expect(store.monthlyRequest.error()).toBe('Servicio no disponible');
    expect(store.monthly()).toEqual([]);
    expect(store.request.error()).toBeNull();
    expect(store.overview()).not.toBeNull();
    expect(store.attention()).toEqual(attention);

    store.loadMonthly();
    http.expectOne((r) => r.url.endsWith('/billing/monthly')).flush(monthly);

    expect(store.monthlyRequest.error()).toBeNull();
    expect(store.monthly()).toEqual(monthly);
  });

  it('keeps the rest of the overview when the attention list fails, then retries it', () => {
    store.init('overview');
    flushOverview();
    http.expectOne((r) => r.url.endsWith('/billing/monthly')).flush(monthly);
    http
      .expectOne((r) => r.url.endsWith('/billing/attention'))
      .flush({ detail: 'Servicio no disponible' }, { status: 503, statusText: 'Unavailable' });

    expect(store.attentionRequest.error()).toBe('Servicio no disponible');
    expect(store.attention()).toEqual([]);
    expect(store.monthly()).toEqual(monthly);
    expect(store.request.error()).toBeNull();

    store.loadAttention();
    http.expectOne((r) => r.url.endsWith('/billing/attention')).flush(attention);

    expect(store.attentionRequest.error()).toBeNull();
    expect(store.attention()).toEqual(attention);
  });
});
