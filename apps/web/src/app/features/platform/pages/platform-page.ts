import {
  ChangeDetectionStrategy,
  afterNextRender,
  ElementRef,
  Injector,
  viewChild,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import {
  AuditEntry,
  Company,
  CreatePlan,
  Plan,
  PlatformSection,
} from '../models/platform.models';
import { PlatformStore } from '../state/platform.store';
import { DisplayRow, PlatformRows, RowChoice, RowTone } from '../ui/platform-rows';
import { PlatformReason } from '../ui/platform-reason';
import { PlatformPlanForm } from '../ui/platform-plan-form';
import { PlatformOverviewPanel } from '../ui/platform-overview';

const LABELS: Readonly<Record<string, string>> = {
  ACTIVE: 'Activa',
  RESTRICTED: 'Restringida por suscripción',
  PENDING_VERIFICATION: 'Sin verificar',
  PENDING_PAYMENT: 'Pendiente de pago',
  EXPIRING: 'Por vencer',
  EXPIRED: 'Vencida',
  SUSPENDED: 'Suspendida',
  CONFIRMED: 'Confirmado',
  REJECTED: 'Rechazado',
  PENDING: 'Pendiente',
  COMPANY_ACCESS_SUSPENDED: 'Acceso suspendido',
  COMPANY_ACCESS_RESTORED: 'Acceso restablecido',
  PLAN_CREATED: 'Plan creado',
  PLAN_PUBLISHED: 'Plan publicado',
  PLAN_WITHDRAWN: 'Plan retirado',
};

const TITLES: Record<PlatformSection, string> = {
  overview: 'Panel',
  companies: 'Empresas',
  plans: 'Planes',
  subscriptions: 'Suscripciones',
  payments: 'Pagos',
  audit: 'Auditoría',
};

const DESCRIPTIONS: Partial<Record<PlatformSection, string>> = {
  overview: 'Empresas, catálogo y facturación de la plataforma.',
  audit: 'Lo que hizo cada persona en la plataforma.',
};

/** Columnas de cada tabla. La primera columna es el título de la fila. */
const TABLES: Partial<
  Record<PlatformSection, { readonly headers: readonly string[]; readonly columns: string }>
> = {
  companies: {
    headers: ['Empresa', 'Estado comercial', 'Acceso', ''],
    columns: 'minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) 128px',
  },
  subscriptions: {
    headers: ['Empresa', 'Plan', 'Precio', 'Inicio', 'Vence', 'Estado'],
    columns: 'minmax(0,1.6fr) minmax(0,1fr) 104px 96px 96px minmax(0,1fr)',
  },
  payments: {
    headers: ['Empresa', 'Plan', 'Fecha', 'Monto', 'Referencia', 'Estado'],
    columns: 'minmax(0,1.5fr) minmax(0,1fr) 128px 104px minmax(0,1.2fr) 112px',
  },
  audit: {
    headers: ['Acción', 'Motivo', 'Cambio', 'Fecha'],
    columns: 'minmax(0,1.3fr) minmax(0,1.2fr) minmax(0,1.2fr) 150px',
  },
};

@Component({
  selector: 'app-platform-page',
  imports: [
    FormsModule,
    RouterLink,
    PageHeader,
    StatePanel,
    UiButton,
    PlatformRows,
    PlatformReason,
    PlatformPlanForm,
    PlatformOverviewPanel,
  ],
  providers: [PlatformStore],
  templateUrl: './platform-page.html',
  styleUrl: './platform-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlatformPage {
  protected readonly store = inject(PlatformStore);
  protected readonly section = inject(ActivatedRoute).snapshot.data['section'] as PlatformSection;
  protected readonly title = TITLES[this.section];
  protected readonly description = DESCRIPTIONS[this.section] ?? '';
  protected readonly table = TABLES[this.section] ?? null;
  protected readonly searchText = signal('');
  protected readonly selectedCompany = signal<Company | null>(null);
  protected readonly selectedPlan = signal<Plan | null>(null);
  protected readonly creating = signal(false);
  protected readonly auditSource = signal<'identity' | 'billing'>('identity');
  private trigger: HTMLButtonElement | null = null;
  private readonly injector = inject(Injector);
  private readonly createButton = viewChild<UiButton, ElementRef<HTMLButtonElement>>(
    'createTrigger',
    {
      read: ElementRef,
    },
  );

  /** Mientras hay una decisión abierta o una mutación, las acciones de la lista se bloquean. */
  protected readonly locked = computed(
    () =>
      this.store.mutation.pending() ||
      !!this.selectedCompany() ||
      !!this.selectedPlan() ||
      this.creating(),
  );

  protected readonly summary = computed(() => {
    if (!this.store.ready()) return '';
    const total = this.store.pagination().total;
    switch (this.section) {
      case 'companies':
        return `${total} registradas`;
      case 'plans':
        return `${this.store.plans().filter((plan) => plan.active).length} publicados`;
      case 'subscriptions':
        return `${total} en total`;
      case 'payments':
        return `${total} registrados`;
      default:
        return '';
    }
  });

  protected readonly pageCount = computed(() =>
    this.section === 'plans' ? this.store.plans().length : this.rows().length,
  );

  protected readonly hasItems = computed(() => this.pageCount() > 0);

  protected readonly money = (value: number) =>
    new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(value);

  private readonly dayFormat = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  private readonly dateTimeFormat = new Intl.DateTimeFormat('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  protected day(value: string | null): string {
    return value ? this.dayFormat.format(new Date(value)) : 'Sin fecha';
  }

  protected dateTime(value: string | null): string {
    return value ? this.dateTimeFormat.format(new Date(value)) : 'Sin fecha';
  }

  protected readonly rows = computed<readonly DisplayRow[]>(() => {
    switch (this.section) {
      case 'companies':
        return this.store.companies().map((c) => ({
          id: c.id,
          title: c.tradeName,
          subtitle: 'RUC ' + c.ruc,
          alert: c.accessSuspended,
          cells: [
            { value: LABELS[c.status] ?? c.status, tone: this.tone(c.status) },
            c.accessSuspended
              ? { value: 'Suspendido por Rinde', tone: 'danger' as RowTone }
              : { value: 'Habilitado', tone: 'success' as RowTone },
          ],
          action: c.accessSuspended ? 'Reactivar' : 'Suspender',
        }));
      case 'subscriptions':
        return this.store.subscriptions().map((s) => ({
          id: s.id,
          title: s.companyName,
          cells: [
            { value: s.planName, tone: 'muted' as RowTone },
            { value: this.money(s.monthlyPrice) },
            { value: this.day(s.startsAt), tone: 'muted' as RowTone },
            {
              value: s.status === 'PENDING_PAYMENT' ? 'Sin pago' : this.day(s.expiresAt),
              tone: 'muted' as RowTone,
            },
            { value: LABELS[s.status] ?? s.status, tone: this.tone(s.status) },
          ],
        }));
      case 'payments':
        return this.store.payments().map((payment) => ({
          id: payment.id,
          title: payment.companyName,
          cells: [
            { value: payment.planName, tone: 'muted' as RowTone },
            { value: this.dateTime(payment.createdAt), tone: 'muted' as RowTone },
            { value: this.money(payment.amount) },
            { value: payment.reference, tone: 'subtle' as RowTone },
            { value: LABELS[payment.status] ?? payment.status, tone: this.tone(payment.status) },
          ],
        }));
      case 'audit':
        return this.store.audit().map((entry) => ({
          id: entry.id,
          title: LABELS[entry.action] ?? entry.action,
          subtitle: entry.actorEmail,
          cells: [
            { value: entry.reason, tone: 'muted' as RowTone },
            { value: this.change(entry), tone: 'subtle' as RowTone },
            { value: this.dateTime(entry.occurredAt), tone: 'muted' as RowTone },
          ],
        }));
      default:
        return [];
    }
  });

  constructor() {
    this.store.init(this.section);
  }

  /** Tono de una fila según su estado; los estados que piden atención van en ámbar o rojo. */
  private tone(status: string): RowTone {
    switch (status) {
      case 'ACTIVE':
      case 'CONFIRMED':
        return 'success';
      case 'EXPIRED':
      case 'SUSPENDED':
      case 'REJECTED':
        return 'danger';
      case 'EXPIRING':
      case 'PENDING_PAYMENT':
      case 'PENDING':
        return 'wait';
      default:
        return 'default';
    }
  }

  private change(entry: AuditEntry): string {
    const state = (value: string) => {
      if (entry.targetType === 'COMPANY') {
        return value === 'true' ? 'Acceso suspendido' : 'Acceso habilitado';
      }
      return value === 'absent' ? 'Sin registro' : value;
    };
    return `De ${state(entry.beforeState)} a ${state(entry.afterState)}`;
  }

  protected choose(choice: RowChoice) {
    this.trigger = choice.trigger;
    this.store.mutation.clearError();
    this.selectedCompany.set(this.store.companies().find((c) => c.id === choice.id) ?? null);
    this.selectedPlan.set(this.store.plans().find((plan) => plan.planId === choice.id) ?? null);
  }

  protected choosePlan(id: string, event: Event) {
    this.choose({ id, trigger: event.currentTarget as HTMLButtonElement });
  }

  protected beginCreate(event: Event) {
    this.trigger = event.currentTarget as HTMLButtonElement;
    this.store.mutation.clearError();
    this.creating.set(true);
  }

  protected close() {
    if (this.store.mutation.pending()) return;
    this.clearSelection();
  }

  private clearSelection() {
    this.creating.set(false);
    this.selectedCompany.set(null);
    this.selectedPlan.set(null);
    afterNextRender(
      () =>
        (this.trigger?.isConnected ? this.trigger : this.createButton()?.nativeElement)?.focus(),
      { injector: this.injector },
    );
  }

  protected createPlan(body: CreatePlan) {
    this.store.createPlan(body, () => this.clearSelection());
  }

  protected decide(reason: string) {
    const company = this.selectedCompany();
    const plan = this.selectedPlan();
    if (company) this.store.changeAccess(company, reason, () => this.clearSelection());
    else if (plan) this.store.changeAvailability(plan, reason, () => this.clearSelection());
  }

  protected changeAudit(source: 'identity' | 'billing') {
    this.auditSource.set(source);
    this.store.changeAuditSource(source);
  }

  protected search() {
    this.store.search(this.searchText());
  }
}
