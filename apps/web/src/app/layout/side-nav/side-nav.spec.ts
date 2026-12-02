import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SideNav, SideNavGroup } from './side-nav';

const GROUPS: readonly SideNavGroup[] = [
  {
    label: 'Hoy',
    items: [
      { label: 'Panel', icon: 'chart', path: '/home', exact: true },
      { label: 'Por revisar', icon: 'inbox', path: '/expenses', count: 9 },
      { label: 'Por cerrar', icon: 'circleCheck', path: '/settlements', count: 0 },
    ],
  },
  {
    label: 'Empresa',
    items: [
      { label: 'Viajes', icon: 'trips', path: '/trips' },
      { label: 'Vehículos', icon: 'fleet', path: '/fleet' },
    ],
  },
];

describe('SideNav', () => {
  let fixture: ComponentFixture<SideNav>;
  const root = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    TestBed.configureTestingModule({ imports: [SideNav], providers: [provideRouter([])] });
    fixture = TestBed.createComponent(SideNav);
    fixture.componentRef.setInput('groups', GROUPS);
    fixture.componentRef.setInput('accountName', 'Ana Rojas');
    fixture.componentRef.setInput('accountInitials', 'AR');
    fixture.componentRef.setInput('showBell', true);
    fixture.componentRef.setInput('unreadCount', 3);
    fixture.componentRef.setInput('card', {
      name: 'Transportes Andes',
      detail: 'Administrador',
      initials: 'TA',
      path: '/subscription',
    });
    fixture.detectChanges();
  });

  it('shows the groups, the pending counts and the company card', () => {
    expect(root().textContent).toContain('Hoy');
    expect(root().textContent).toContain('Empresa');
    expect(root().querySelector('a[href="/expenses"] .nav__count')?.textContent).toBe('9');
    expect(root().querySelector('a[href="/settlements"] .nav__count')).toBeNull();
    expect(root().querySelector('a[href="/subscription"]')?.textContent).toContain('TA');
    expect(root().querySelector('.nav__bell')?.getAttribute('aria-label')).toBe('Avisos, 3 nuevos');
    expect(root().querySelector('.nav__dot')).not.toBeNull();
  });

  it('opens the search with Ctrl K, filters without accents and goes with Enter', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
    fixture.detectChanges();

    const input = root().querySelector<HTMLInputElement>('dialog input')!;
    expect(input).not.toBeNull();
    input.value = 'vehiculos';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const options = root().querySelectorAll('[role="option"]');
    expect(options.length).toBe(1);
    expect(options[0]?.textContent).toContain('Vehículos');

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(navigate).toHaveBeenCalledWith('/fleet');
  });

  it('emits the account action and skips the ones that are not ready', () => {
    fixture.componentRef.setInput('actions', [
      { id: 'help', label: 'Ayuda', icon: 'help', soon: true },
      { id: 'sign-out', label: 'Cerrar sesión', icon: 'signOut', danger: true },
    ]);
    const emitted: string[] = [];
    fixture.componentInstance.action.subscribe(({ id }) => emitted.push(id));
    root().querySelector<HTMLButtonElement>('.nav__user')!.click();
    fixture.detectChanges();

    const options = Array.from(root().querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    options.find((item) => item.textContent?.includes('Ayuda'))!.click();
    options.find((item) => item.textContent?.includes('Cerrar sesión'))!.click();

    expect(emitted).toEqual(['sign-out']);
  });
});
