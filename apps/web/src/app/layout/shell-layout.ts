import { TripPeekService } from '@core/navigation/trip-peek.service';
import { TripDetailMorph } from '@features/trips/pages/trip-detail-morph/trip-detail-morph';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterOutlet } from '@angular/router';
import { OPERATION_ROLES } from '@core/auth/auth.models';
import { AuthService } from '@core/auth/auth.service';
import { ToastService } from '@core/feedback/toast.service';
import { SessionProfileStore } from '@features/iam/state/session-profile.store';
import { NotificationCenterStore } from '@features/notifications/state/notification-center.store';
import { AccountSettings } from './account-settings/account-settings';
import { ShellCountersStore } from './shell-counters.store';
import { initialsOf } from './shell-icons';
import {
  SideNav,
  SideNavAction,
  SideNavActionEvent,
  SideNavCard,
  SideNavGroup,
} from './side-nav/side-nav';

const ACCOUNT_ACTIONS: readonly SideNavAction[] = [
  { id: 'settings', label: 'Ajustes', icon: 'settings', kbd: 'Ctrl ,' },
  { id: 'help', label: 'Ayuda', icon: 'help', soon: true },
  { id: 'sign-out', label: 'Cerrar sesión', icon: 'signOut', danger: true },
];

/** Composición del espacio de trabajo: menú lateral, cuenta y pantallas de cada funcionalidad. */
@Component({
  selector: 'app-shell-layout',
  imports: [RouterOutlet, SideNav, AccountSettings, TripDetailMorph],
  providers: [ShellCountersStore],
  templateUrl: './shell-layout.html',
  styleUrl: './shell-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class ShellLayout {
  protected readonly tripPeek = inject(TripPeekService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toasts = inject(ToastService);
  private readonly notifications = inject(NotificationCenterStore);
  private readonly counters = inject(ShellCountersStore);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sideNav = viewChild(SideNav);
  protected readonly actions = ACCOUNT_ACTIONS;
  protected readonly user = this.auth.user;
  protected readonly roleLabel = this.auth.roleLabel;
  protected readonly profile = inject(SessionProfileStore).profile;
  // Nombre y razón social guardados en Ajustes; se muestran sin volver a pedir el perfil.
  private readonly savedFullName = signal<string | null>(null);
  private readonly savedCompanyName = signal<string | null>(null);
  protected readonly displayFullName = computed(
    () => this.savedFullName() ?? this.profile()?.fullName,
  );
  protected readonly isOperation = computed(() =>
    OPERATION_ROLES.includes(this.user()?.role ?? ''),
  );
  protected readonly showNotifications = this.isOperation;
  protected readonly unreadCount = this.notifications.unreadCount;
  protected readonly isAdmin = computed(() => this.user()?.role === 'ADMINISTRATOR');
  protected readonly settingsOpen = signal(false);
  /** Ajustes crece desde la opción pulsada y vuelve al botón de cuenta al cerrar. */
  protected readonly settingsFrom = signal<DOMRect | null>(null);
  protected readonly accountElement = () => this.sideNav()?.accountElement() ?? null;
  protected readonly initials = computed(() =>
    initialsOf(this.displayFullName(), this.user()?.email),
  );
  protected readonly companyCard = computed<SideNavCard>(() => {
    const name = this.savedCompanyName() ?? this.profile()?.tenant?.tradeName ?? 'Tu empresa';
    return {
      name,
      detail: this.roleLabel(),
      initials: initialsOf(name, undefined),
      path: this.isAdmin() ? '/subscription' : undefined,
    };
  });
  protected readonly groups = computed<readonly SideNavGroup[]>(() => {
    if (!this.isOperation()) {
      return [
        {
          label: 'Hoy',
          items: [
            { label: 'Panel', icon: 'chart', path: '/home', exact: true },
            { label: 'Viajes', icon: 'trips', path: '/trips' },
            { label: 'Gastos', icon: 'expenses', path: '/expenses' },
          ],
        },
      ];
    }
    return [
      {
        label: 'Hoy',
        items: [
          { label: 'Panel', icon: 'chart', path: '/home', exact: true },
          {
            label: 'Por revisar',
            icon: 'inbox',
            path: '/expenses',
            count: this.counters.pendingExpenses(),
          },
          {
            label: 'Por cerrar',
            icon: 'circleCheck',
            path: '/settlements',
            count: this.counters.pendingSettlements(),
          },
        ],
      },
      {
        label: 'Empresa',
        items: [
          { label: 'Viajes', icon: 'trips', path: '/trips' },
          { label: 'Gastos', icon: 'expenses', path: '/expenses' },
          { label: 'Liquidaciones', icon: 'settlements', path: '/settlements' },
          { label: 'Incidencias', icon: 'incidents', path: '/incidents' },
          { label: 'Vehículos', icon: 'fleet', path: '/fleet' },
          { label: 'Conductores', icon: 'drivers', path: '/drivers' },
          ...(this.isAdmin()
            ? [{ label: 'Usuarios', icon: 'users' as const, path: '/users' }]
            : []),
        ],
      },
    ];
  });

  constructor() {
    // Campana y contadores solo se consultan a los roles que los ven.
    if (this.isOperation()) {
      this.notifications.watchUnreadCount(this.destroyRef);
      this.counters.watch(this.destroyRef);
    }
  }

  protected onAction({ id, event }: SideNavActionEvent): void {
    if (id === 'settings') this.openSettings(event);
    else if (id === 'sign-out') this.signOut();
  }

  protected openSettings(event?: Event): void {
    const pressed = event?.currentTarget as HTMLElement | undefined;
    this.settingsFrom.set(
      pressed?.getBoundingClientRect() ?? this.sideNav()?.accountRect() ?? null,
    );
    this.settingsOpen.set(true);
  }

  protected closeSettings(): void {
    this.settingsOpen.set(false);
    this.sideNav()?.focusAccount();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === ',' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      this.openSettings();
    }
  }

  protected onFullNameUpdated(fullName: string): void {
    this.savedFullName.set(fullName);
  }

  protected onCompanyTradeNameUpdated(tradeName: string): void {
    this.savedCompanyName.set(tradeName);
  }

  protected signOut(): void {
    this.settingsOpen.set(false);
    this.savedFullName.set(null);
    this.savedCompanyName.set(null);
    this.auth.signOut();
    this.toasts.clear();
    void this.router.navigateByUrl('/sign-in');
  }
}
