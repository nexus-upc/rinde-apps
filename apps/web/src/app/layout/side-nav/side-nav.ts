import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { BrandMark } from '@shared/brand/brand-mark/brand-mark';
import { SHELL_ICONS, ShellIcon } from '../shell-icons';

export interface SideNavItem {
  readonly label: string;
  readonly icon: ShellIcon;
  readonly path: string;
  /** Pendientes de la sección; con cero o sin dato no se muestra. */
  readonly count?: number | null;
  /** Activa solo con la ruta exacta (por ejemplo, el panel). */
  readonly exact?: boolean;
}

export interface SideNavGroup {
  readonly label: string;
  readonly items: readonly SideNavItem[];
}

export interface SideNavCard {
  readonly name: string;
  readonly detail: string;
  readonly initials: string;
  /** Con ruta, la tarjeta de la empresa lleva a su suscripción. */
  readonly path?: string;
}

export interface SideNavAction {
  readonly id: string;
  readonly label: string;
  readonly icon: ShellIcon;
  readonly kbd?: string;
  readonly soon?: boolean;
  readonly danger?: boolean;
}

export interface SideNavActionEvent {
  readonly id: string;
  readonly event: Event;
}

/** Menú lateral compartido por la empresa y la plataforma, igual al lienzo de diseño. */
@Component({
  selector: 'app-side-nav',
  imports: [RouterLink, RouterLinkActive, BrandMark],
  templateUrl: './side-nav.html',
  styleUrl: './side-nav.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown)': 'onKeydown($event)' },
})
export class SideNav {
  private readonly router = inject(Router);
  private readonly accountButton = viewChild<ElementRef<HTMLButtonElement>>('accountButton');
  private readonly searchDialog = viewChild<ElementRef<HTMLDialogElement>>('searchDialog');
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  readonly label = input('Menú principal');
  readonly homePath = input('/');
  readonly groups = input.required<readonly SideNavGroup[]>();
  readonly showBell = input(false);
  readonly unreadCount = input(0);
  readonly card = input<SideNavCard | null>(null);
  readonly accountName = input.required<string>();
  readonly accountDetail = input('');
  readonly accountInitials = input.required<string>();
  readonly actions = input<readonly SideNavAction[]>([]);
  readonly action = output<SideNavActionEvent>();

  protected readonly icons = SHELL_ICONS;
  protected readonly menuOpen = signal(false);
  protected readonly searchOpen = signal(false);
  protected readonly query = signal('');
  protected readonly highlighted = signal(0);
  protected readonly bellLabel = computed(() => {
    const count = this.unreadCount();
    if (count <= 0) return 'Avisos';
    return count === 1 ? 'Avisos, 1 nuevo' : `Avisos, ${count} nuevos`;
  });
  /** Secciones sin repetir para el buscador; "Por revisar" y "Gastos" comparten ruta. */
  protected readonly results = computed(() => {
    const seen = new Set<string>();
    const text = normalize(this.query());
    return this.groups()
      .flatMap((group) => group.items)
      .filter((item) => !seen.has(item.label) && (seen.add(item.label), true))
      .filter((item) => !text || normalize(item.label).includes(text));
  });

  /** Para que el marco devuelva el foco al botón de cuenta al cerrar Ajustes. */
  focusAccount(): void {
    this.accountButton()?.nativeElement.focus();
  }

  accountElement(): HTMLButtonElement | null {
    return this.accountButton()?.nativeElement ?? null;
  }

  accountRect(): DOMRect | null {
    return this.accountElement()?.getBoundingClientRect() ?? null;
  }

  protected toggleMenu(): void {
    this.menuOpen.update((open) => !open);
  }

  protected closeMenu(returnFocus = false): void {
    this.menuOpen.set(false);
    if (returnFocus) this.focusAccount();
  }

  protected choose(item: SideNavAction, event: Event): void {
    if (item.soon) return;
    this.menuOpen.set(false);
    this.action.emit({ id: item.id, event });
  }

  protected openSearch(): void {
    this.menuOpen.set(false);
    this.query.set('');
    this.highlighted.set(0);
    this.searchOpen.set(true);
    const dialog = this.searchDialog()?.nativeElement;
    if (dialog && !dialog.open) dialog.showModal();
    setTimeout(() => this.searchInput()?.nativeElement.focus());
  }

  protected closeSearch(): void {
    this.searchOpen.set(false);
    const dialog = this.searchDialog()?.nativeElement;
    if (dialog?.open) dialog.close();
  }

  protected onQuery(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
    this.highlighted.set(0);
  }

  protected onSearchKeydown(event: KeyboardEvent): void {
    const total = this.results().length;
    if (event.key === 'ArrowDown' && total) {
      event.preventDefault();
      this.highlighted.update((index) => (index + 1) % total);
    } else if (event.key === 'ArrowUp' && total) {
      event.preventDefault();
      this.highlighted.update((index) => (index - 1 + total) % total);
    } else if (event.key === 'Enter') {
      const item = this.results()[this.highlighted()];
      if (item) {
        event.preventDefault();
        this.go(item);
      }
    }
  }

  protected go(item: SideNavItem): void {
    this.closeSearch();
    void this.router.navigateByUrl(item.path);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.menuOpen()) {
      this.closeMenu(true);
    } else if (event.key.toLowerCase() === 'k' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      if (this.searchOpen()) this.closeSearch();
      else this.openSearch();
    }
  }
}

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}
