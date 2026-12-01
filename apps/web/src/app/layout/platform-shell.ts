import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { DemoModeService } from '@core/config/demo-mode.service';
import { AuthService } from '@core/auth/auth.service';
import { PlatformProfileStore } from '../features/platform/state/platform-profile.store';
import { initialsOf } from './shell-icons';
import { SideNav, SideNavAction, SideNavActionEvent, SideNavGroup } from './side-nav/side-nav';

const ACCOUNT_ACTIONS: readonly SideNavAction[] = [
  { id: 'sign-out', label: 'Cerrar sesión', icon: 'signOut', danger: true },
];

/** Marco del dueño de Rinde: el mismo menú lateral de la empresa con las secciones de la plataforma. */
@Component({
  selector: 'app-platform-shell',
  imports: [RouterOutlet, SideNav],
  providers: [PlatformProfileStore],
  template: `<div class="shell">
    <a class="shell__skip" href="#platform-content">Saltar al contenido</a>
    <app-side-nav
      label="Administración de Rinde"
      homePath="/platform"
      [groups]="groups()"
      [accountName]="accountName()"
      accountDetail="NEXUS"
      [accountInitials]="initials()"
      [actions]="actions"
      (action)="onAction($event)"
    />
    <main id="platform-content" class="shell__content" tabindex="-1"><router-outlet /></main>
  </div>`,
  styleUrl: './platform-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformShell {
  protected readonly auth = inject(AuthService);
  protected readonly router = inject(Router);
  protected readonly profile = inject(PlatformProfileStore);
  protected readonly mode = inject(DemoModeService);
  protected readonly actions = ACCOUNT_ACTIONS;
  protected readonly accountName = computed(
    () => this.profile.profile()?.fullName ?? this.auth.user()?.email ?? 'Dueño de Rinde',
  );
  protected readonly initials = computed(() =>
    initialsOf(this.profile.profile()?.fullName, this.auth.user()?.email),
  );
  protected readonly groups = computed<readonly SideNavGroup[]>(() => [
    {
      label: 'Hoy',
      items: [{ label: 'Panel', icon: 'chart', path: '/platform', exact: true }],
    },
    {
      label: 'Plataforma',
      items: [
        { label: 'Empresas', icon: 'companies', path: '/platform/companies' },
        { label: 'Suscripciones', icon: 'renewals', path: '/platform/subscriptions' },
        { label: 'Pagos', icon: 'payments', path: '/platform/payments' },
        { label: 'Planes', icon: 'plans', path: '/platform/plans' },
        { label: 'Auditoría', icon: 'audit', path: '/platform/audit' },
        ...(this.mode.mailboxEnabled()
          ? [{ label: 'Buzón', icon: 'mailbox' as const, path: '/platform/mailbox' }]
          : []),
      ],
    },
  ]);

  constructor() {
    this.profile.load();
  }

  protected onAction({ id }: SideNavActionEvent): void {
    if (id === 'sign-out') this.signOut();
  }

  protected signOut(): void {
    this.auth.signOut();
    void this.router.navigateByUrl('/platform/sign-in');
  }
}
