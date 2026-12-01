import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  ACCOUNT_USER_PROFILE_FIXTURE,
  COMPANY_PROFILE_FIXTURE,
  UPDATED_COMPANY_PROFILE_FIXTURE,
} from '@features/account/fixtures/account.fixtures';
import { CurrentUser } from '@features/iam/models/iam.models';
import { environment } from '../../../environments/environment';
import { AccountSettings } from './account-settings';

const BASE = `${environment.apiBaseUrl}/api/v1`;

const USER: CurrentUser = {
  id: '9db235a4-3e8a-4c1b-8c65-a687c73b6a18',
  fullName: 'Ana Rojas',
  email: 'ana@andes.pe',
  role: 'ADMINISTRATOR',
  status: 'ACTIVE',
  tenant: {
    id: '3f6c1b9e-8a2d-4c57-9a43-0d2f6b1e7a10',
    tradeName: 'Transportes Andes SAC',
    ruc: '20123456789',
    status: 'ACTIVE',
  },
};

describe('AccountSettings (S4-28)', () => {
  let fixture: ComponentFixture<AccountSettings>;
  let http: HttpTestingController;

  beforeEach(async () => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    await TestBed.configureTestingModule({
      imports: [AccountSettings],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(AccountSettings);
    fixture.componentRef.setInput('profile', USER);
    fixture.componentRef.setInput('email', USER.email);
    fixture.componentRef.setInput('roleLabel', 'Administrador');
    fixture.componentRef.setInput('canEditCompany', true);
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    http.verify();
  });

  it('replaces .settings__facts with editable profile form and emits updated fullName', () => {
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('.settings__facts')).toBeNull();

    const updatedNames: string[] = [];
    fixture.componentInstance.fullNameUpdated.subscribe((name) => updatedNames.push(name));

    const nameInput = host.querySelector('#account-full-name') as HTMLInputElement;
    nameInput.value = 'Ana Torres Vega';
    nameInput.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));

    const req = http.expectOne(`${BASE}/users/me`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ fullName: 'Ana Torres Vega' });
    req.flush(ACCOUNT_USER_PROFILE_FIXTURE);
    fixture.detectChanges();

    expect(updatedNames).toEqual(['Ana Torres Vega']);
    expect(host.textContent).toContain('Tu nombre visible se actualizó correctamente.');
  });

  it('handles password change 400 error and resets fields after 204 success', () => {
    const host = fixture.nativeElement as HTMLElement;
    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Seguridad'))!
      .click();
    fixture.detectChanges();

    const currentInput = host.querySelector('#account-current-password') as HTMLInputElement;
    const newInput = host.querySelector('#account-new-password') as HTMLInputElement;

    currentInput.value = 'Clave-Errada-2026';
    currentInput.dispatchEvent(new Event('input'));
    newInput.value = 'Clave-Nueva-2026';
    newInput.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));

    http
      .expectOne(`${BASE}/users/me/password`)
      .flush(
        { detail: 'La contraseña actual no es correcta.' },
        { status: 400, statusText: 'Bad Request' },
      );
    fixture.detectChanges();
    expect(host.textContent).toContain('La contraseña actual no es correcta.');

    currentInput.value = 'Clave-Actual-2026';
    currentInput.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));

    const okReq = http.expectOne(`${BASE}/users/me/password`);
    expect(okReq.request.method).toBe('POST');
    okReq.flush(null, { status: 204, statusText: 'No Content' });
    fixture.detectChanges();

    expect(host.textContent).toContain('Tu contraseña se actualizó correctamente.');
    expect(currentInput.value).toBe('');
    expect(newInput.value).toBe('');
  });

  it('loads and updates company profile in Empresa tab keeping RUC disabled', () => {
    const host = fixture.nativeElement as HTMLElement;
    const updatedCompanies: string[] = [];
    fixture.componentInstance.companyTradeNameUpdated.subscribe((name) =>
      updatedCompanies.push(name),
    );

    Array.from(host.querySelectorAll('button'))
      .find((b) => b.textContent?.includes('Empresa'))!
      .click();
    fixture.detectChanges();

    http.expectOne(`${BASE}/tenants/current`).flush(COMPANY_PROFILE_FIXTURE);
    fixture.detectChanges();

    const rucInput = host.querySelector('#company-ruc') as HTMLInputElement;
    expect(rucInput.value).toBe('20123456789');
    expect(rucInput.disabled).toBe(true);

    const tradeNameInput = host.querySelector('#company-trade-name') as HTMLInputElement;
    tradeNameInput.value = UPDATED_COMPANY_PROFILE_FIXTURE.tradeName;
    tradeNameInput.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));

    const patchReq = http.expectOne(`${BASE}/tenants/current`);
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush(UPDATED_COMPANY_PROFILE_FIXTURE);
    fixture.detectChanges();

    expect(updatedCompanies).toEqual([UPDATED_COMPANY_PROFILE_FIXTURE.tradeName]);
    expect(host.textContent).toContain('Los datos de la empresa se guardaron correctamente.');
  });
});
