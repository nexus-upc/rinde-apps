import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { SessionProfileStore } from '@features/iam/state/session-profile.store';
import { CurrentUser } from '@features/iam/models/iam.models';
import { ShellLayout } from './shell-layout';

const PROFILE: CurrentUser = {
  id: 'user-a',
  fullName: 'Ana Rojas',
  email: 'ana.rojas@example.test',
  role: 'ADMINISTRATOR',
  status: 'ACTIVE',
  tenant: { id: 'tenant-a', tradeName: 'Transportes Andes', ruc: '20123456789', status: 'ACTIVE' },
};

describe('ShellLayout', () => {
  let fixture: ComponentFixture<ShellLayout>;
  const signOut = vi.fn();
  const session = signal({ scope: 'TENANT', email: PROFILE.email, role: 'ADMINISTRATOR' });
  const root = () => fixture.nativeElement as HTMLElement;
  const button = (label: string) =>
    Array.from(root().querySelectorAll('button')).find((item) => item.textContent?.includes(label));
  const link = (path: string) => root().querySelector(`a[href="${path}"]`);

  beforeEach(() => {
    signOut.mockReset();
    session.set({ scope: 'TENANT', email: PROFILE.email, role: 'ADMINISTRATOR' });
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    TestBed.configureTestingModule({
      imports: [ShellLayout],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            user: session,
            roleLabel: signal('Administrador'),
            signOut,
          },
        },
        { provide: SessionProfileStore, useValue: { profile: signal(PROFILE) } },
      ],
    });
    fixture = TestBed.createComponent(ShellLayout);
    fixture.detectChanges();
  });

  it('shows the company, the sections and the account of the session', () => {
    expect(root().textContent).toContain('Transportes Andes');
    expect(root().textContent).toContain('Usuarios');
    expect(root().textContent).toContain('Ana Rojas');
    expect(root().querySelector('.shell__avatar')?.textContent).toBe('AR');
    expect(root().querySelector('[role="menu"]')).toBeNull();
  });

  it('links the operation sections for administrators and operations managers', () => {
    for (const path of ['/fleet', '/drivers', '/settlements', '/incidents', '/notifications']) {
      expect(link(path), path).not.toBeNull();
    }
    expect(link('/fleet')?.textContent).toContain('Vehículos');
    expect(root().textContent).toContain('Por revisar');

    session.set({ scope: 'TENANT', email: PROFILE.email, role: 'OPERATIONS_MANAGER' });
    fixture.detectChanges();

    expect(root().textContent).toContain('Por cerrar');
    expect(link('/incidents')).not.toBeNull();
    expect(link('/notifications')).not.toBeNull();
    expect(link('/users')).toBeNull();
  });

  it('hides the operation sections from drivers', () => {
    session.set({ scope: 'TENANT', email: PROFILE.email, role: 'DRIVER' });
    fixture.detectChanges();

    expect(root().textContent).not.toContain('Por revisar');
    expect(link('/fleet')).toBeNull();
    expect(link('/notifications')).toBeNull();
    expect(link('/trips')).not.toBeNull();
  });

  it('opens the account menu and closes it with Escape', () => {
    button('Ana Rojas')!.click();
    fixture.detectChanges();
    expect(root().querySelector('[role="menu"]')).not.toBeNull();
    expect(button('Ana Rojas')!.getAttribute('aria-expanded')).toBe('true');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(root().querySelector('[role="menu"]')).toBeNull();
  });

  it('opens the settings with the real profile and signs out from the menu', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    button('Ana Rojas')!.click();
    fixture.detectChanges();
    button('Ajustes')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog = root().querySelector('app-account-settings dialog');
    expect(dialog?.querySelector('.settings__facts')).toBeNull();
    expect(dialog?.textContent).toContain('Editar perfil');
    expect(dialog?.textContent).toContain('ana.rojas@example.test');

    button('Seguridad')!.click();
    fixture.detectChanges();
    expect(dialog?.textContent).toContain('Cambio de contraseña');

    button('Empresa')!.click();
    fixture.detectChanges();
    expect(dialog?.textContent).toContain('Datos de la empresa');

    Array.from(dialog!.querySelectorAll('button'))
      .find((item) => item.textContent?.includes('Avisos'))!
      .click();
    fixture.detectChanges();
    expect(dialog?.textContent).toContain('Avisos llegará pronto');

    Array.from(dialog!.querySelectorAll('button'))
      .find((item) => item.textContent?.includes('Cerrar sesión'))!
      .click();
    expect(signOut).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/sign-in');
  });
});
