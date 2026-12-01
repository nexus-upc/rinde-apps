import { ChangeDetectionStrategy, Component, OnInit, computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Pagination } from '@shared/ui/pagination/pagination';
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import {
  NOTIFICATION_ACTION_LABELS,
  NOTIFICATION_TYPE_LABELS,
  NOTIFICATION_TYPES,
  NotificationItem,
  NotificationType,
} from '../../models/notification.models';
import { NotificationCenterStore } from '../../state/notification-center.store';

interface TypeOption {
  readonly value: NotificationType | null;
  readonly label: string;
}

/** Solo se navega a rutas internas de la web; un enlace externo no se sigue desde el aviso. */
function isInternalLink(link: string): boolean {
  return link.startsWith('/') && !link.startsWith('//');
}

/** Monto en soles que trae el mensaje, si lo tiene (p. ej. "PEN 180.50"). */
function amountOf(message: string): string | null {
  const match = /(?:PEN|S\/)\s?\d[\d.,]*/.exec(message);
  return match ? match[0] : null;
}

const DAY_MS = 86_400_000;

/** Fecha corta de la fila: "hoy 21:43", "ayer 21:43" o "27/11". */
function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const startOfDay = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / DAY_MS);
  if (days === 0 || days === 1) {
    const time = new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' }).format(date);
    return `${days === 0 ? 'hoy' : 'ayer'} ${time}`;
  }
  return new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: '2-digit' }).format(date);
}

/** Centro de avisos de la empresa: lista, filtros, paginación y marcado de avisos (C6). */
@Component({
  selector: 'app-notifications-page',
  imports: [StatePanel, UiButton, Pagination],
  templateUrl: './notifications-page.html',
  styleUrl: './notifications-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationsPage implements OnInit {
  protected readonly store = inject(NotificationCenterStore);
  private readonly router = inject(Router);

  protected readonly typeLabels = NOTIFICATION_TYPE_LABELS;
  protected readonly actionLabels = NOTIFICATION_ACTION_LABELS;
  protected readonly shortDate = shortDate;
  protected readonly typeOptions: readonly TypeOption[] = [
    { value: null, label: 'Todos' },
    ...NOTIFICATION_TYPES.map((type) => ({ value: type, label: NOTIFICATION_TYPE_LABELS[type] })),
  ];
  protected readonly unreadLabel = computed(() => {
    const count = this.store.unreadCount();
    const scope = 'el estado leído es solo para tu usuario';
    return count > 0 ? `${count} sin leer · ${scope}` : `Ningún aviso sin leer · ${scope}`;
  });
  protected readonly emptyTitle = computed(() =>
    this.store.unreadOnly() ? 'No tienes avisos sin leer' : 'Sin notificaciones',
  );
  protected readonly emptyMessage = computed(() =>
    this.store.unreadOnly()
      ? 'Estás al día con gastos, incidencias y mantenimientos de tu flota. Puedes ver el historial completo cambiando el filtro.'
      : 'Cuando existan avisos operativos aparecerán en esta bandeja.',
  );

  /** Título de la fila con el monto del mensaje cuando lo trae. */
  protected headline(item: NotificationItem): string {
    const amount = amountOf(item.message);
    return amount ? `${item.title} · ${amount}` : item.title;
  }

  ngOnInit(): void {
    this.store.load();
  }

  protected onUnreadToggle(event: Event): void {
    this.store.setUnreadOnly((event.target as HTMLInputElement).checked);
  }

  /** Marca el aviso como leído y lleva a su enlace interno. */
  protected open(item: NotificationItem): void {
    this.store.markAsRead(item);
    if (isInternalLink(item.link)) {
      void this.router.navigateByUrl(item.link);
    }
  }
}
