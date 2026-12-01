import { TestBed } from '@angular/core/testing';
import { COMPANY_PROFILE_FIXTURE } from '../fixtures/account.fixtures';
import { AccountProfileSection } from './account-profile-section/account-profile-section';
import { AccountSecuritySection } from './account-security-section/account-security-section';
import { CompanyProfileSection } from './company-profile-section/company-profile-section';

describe('Account section components', () => {
  it('validates and emits profile fullName update after interaction', () => {
    const profile = TestBed.createComponent(AccountProfileSection);
    profile.componentRef.setInput('fullName', 'Ana Torres');
    profile.componentRef.setInput('email', 'ana@andes.pe');
    profile.detectChanges();

    const host = profile.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Editar perfil');

    const nameInput = host.querySelector('#account-full-name') as HTMLInputElement;
    const emailInput = host.querySelector('#account-email') as HTMLInputElement;
    expect(nameInput.value).toBe('Ana Torres');
    expect(emailInput.disabled).toBe(true);
    expect(nameInput.getAttribute('aria-invalid')).toBe('false');

    const emitted: string[] = [];
    profile.componentInstance.saveRequested.subscribe((v) => emitted.push(v));

    nameInput.value = '   ';
    nameInput.dispatchEvent(new Event('input'));
    nameInput.dispatchEvent(new Event('blur'));
    profile.detectChanges();

    expect(nameInput.getAttribute('aria-invalid')).toBe('true');
    expect(host.textContent).toContain('Ingresa tu nombre completo.');

    nameInput.value = 'Ana Torres Vega';
    nameInput.dispatchEvent(new Event('input'));
    profile.detectChanges();
    expect(nameInput.getAttribute('aria-invalid')).toBe('false');

    host.querySelector('form')!.dispatchEvent(new Event('submit'));
    expect(emitted).toEqual(['Ana Torres Vega']);
  });

  it('validates password constraints, rejects identical password and emits valid change', () => {
    const security = TestBed.createComponent(AccountSecuritySection);
    security.detectChanges();

    const host = security.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Cambio de contraseña');

    const currentInput = host.querySelector('#account-current-password') as HTMLInputElement;
    const newInput = host.querySelector('#account-new-password') as HTMLInputElement;

    currentInput.value = 'Clave-Actual-2026';
    currentInput.dispatchEvent(new Event('input'));
    newInput.value = 'Clave-Actual-2026';
    newInput.dispatchEvent(new Event('input'));
    newInput.dispatchEvent(new Event('blur'));
    security.detectChanges();

    expect(host.textContent).toContain('La nueva contraseña debe ser distinta de la actual.');

    const emitted: unknown[] = [];
    security.componentInstance.passwordChangeRequested.subscribe((v) => emitted.push(v));

    newInput.value = 'Clave-Nueva-2026';
    newInput.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));

    expect(emitted).toEqual([
      { currentPassword: 'Clave-Actual-2026', newPassword: 'Clave-Nueva-2026' },
    ]);
  });

  it('renders company profile as editable for administrator and read-only for other roles', () => {
    const company = TestBed.createComponent(CompanyProfileSection);
    company.componentRef.setInput('canEdit', false);
    company.componentRef.setInput('loadState', 'ready');
    company.componentRef.setInput('company', {
      ...COMPANY_PROFILE_FIXTURE,
      phone: null,
      address: null,
    });
    company.detectChanges();

    const host = company.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Datos de la empresa');
    expect(host.textContent).toContain('Activa');
    expect(host.textContent).toContain('Sin datos de contacto');
    expect((host.querySelector('#company-trade-name') as HTMLInputElement).disabled).toBe(true);
    expect((host.querySelector('#company-ruc') as HTMLInputElement).disabled).toBe(true);
    expect(host.querySelector('button[type="submit"]')).toBeNull();

    company.componentRef.setInput('canEdit', true);
    company.detectChanges();

    const tradeNameInput = host.querySelector('#company-trade-name') as HTMLInputElement;
    expect(tradeNameInput.disabled).toBe(false);

    const emitted: unknown[] = [];
    company.componentInstance.saveRequested.subscribe((v) => emitted.push(v));

    tradeNameInput.value = 'Transportes Andes del Perú SAC';
    tradeNameInput.dispatchEvent(new Event('input'));
    host.querySelector('form')!.dispatchEvent(new Event('submit'));

    expect(emitted).toEqual([
      { tradeName: 'Transportes Andes del Perú SAC', phone: '', address: '' },
    ]);
  });
});
