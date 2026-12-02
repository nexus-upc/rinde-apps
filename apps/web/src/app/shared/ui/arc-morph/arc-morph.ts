import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  booleanAttribute,
  computed,
  effect,
  inject,
  input,
  model,
  numberAttribute,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { createMorph, type MorphAnchor, type MorphOptions } from '../../motion/morph/morph';
import { UiButton } from '../ui-button/ui-button';
import { hasModalSurface, isolateModal } from './modalIsolation';
import {
  createOriginAppearance,
  originFocus,
  originPaint,
  prepareOriginReveal,
  snapshotElement,
  snapshotRow,
} from './morphOrigin';
import { closeTopCard, enterStack, nextLayer } from './morphStack';
import { lockPageScroll, watchFormScroll } from './overlayScroll';

export type ArcMorphPlace = 'anchor' | 'centre' | 'sheet' | 'right' | 'full';

let nextId = 0;
const FILL = 'var(--arc-fill)';
const BAND = 'var(--arc-band)';
const SETTLE_MS = 320;

/**
 * Superficie que en reposo es un botón (o una fila prestada) y crece hasta ser su tarjeta con el
 * motor de Arcadia; al cerrar vuelve a ser ese mismo botón o fila, en su sitio.
 */
@Component({
  selector: 'app-arc-morph',
  imports: [NgTemplateOutlet, UiButton],
  templateUrl: './arc-morph.html',
  styleUrls: ['./arc-morph.css', './arc-morph-items.css'],
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class ArcMorph {
  /** Texto del botón y nombre accesible de la tarjeta. */
  readonly label = input.required<string>();
  /** primary: tinta. secondary: gris. quiet: sin superficie hasta abrir. */
  readonly tone = input<'primary' | 'secondary' | 'quiet'>('secondary');
  readonly shape = input<'button' | 'icon' | 'round' | 'item'>('button');
  /** Ícono del botón; "more" dibuja los tres puntos. */
  readonly icon = input<'more' | null>(null);
  readonly danger = input(false, { transform: booleanAttribute });
  readonly place = input<ArcMorphPlace>('anchor');
  readonly anchor = input<MorphAnchor>('top-right');
  readonly surface = input<'paper' | 'ink'>('paper');
  readonly title = input('');
  readonly caption = input('');
  readonly menu = input(false, { transform: booleanAttribute });
  readonly dim = input(false, { transform: booleanAttribute });
  readonly panel = input(false, { transform: booleanAttribute });
  readonly modal = input(false, { transform: booleanAttribute });
  readonly readingMotion = input(false, { transform: booleanAttribute });
  readonly form = input(false, { transform: booleanAttribute });
  readonly submitLabel = input('Guardar');
  readonly busy = input(false, { transform: booleanAttribute });
  readonly canSubmit = input(true, { transform: booleanAttribute });
  readonly hint = input('');
  readonly maxWidth = input(560, { transform: numberAttribute });
  readonly cardRadius = input<number | undefined>(undefined);
  readonly scrim = input<number | undefined>(undefined);
  /** Elemento ajeno desde el que crece (una fila); se oculta mientras la tarjeta está fuera. */
  readonly origin = input<HTMLElement | null | undefined>(undefined);
  readonly detached = input(false, { transform: booleanAttribute });
  readonly focusFirst = input(false, { transform: booleanAttribute });
  readonly open = model(false);
  readonly closed = output<void>();
  readonly submitted = output<void>();

  private readonly cdr = inject(ChangeDetectorRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly id = `arc-morph-${nextId++}`;
  private readonly triggerRef = viewChild<ElementRef<HTMLButtonElement>>('trigger');
  private readonly seedRef = viewChild<ElementRef<HTMLElement>>('seed');
  private readonly layerRef = viewChild<ElementRef<HTMLElement>>('layer');
  private readonly cardRef = viewChild<ElementRef<HTMLElement>>('card');
  private readonly bodyRef = viewChild<ElementRef<HTMLElement>>('body');
  private readonly labelRef = viewChild<ElementRef<HTMLElement>>('labelEl');
  private readonly scrimRef = viewChild<ElementRef<HTMLElement>>('scrimEl');
  private readonly shadowRef = viewChild<ElementRef<HTMLElement>>('shadowEl');

  protected readonly rendered = signal(false);
  protected readonly revealed = signal(false);
  protected readonly isolated = signal(false);
  protected readonly still = signal(false);
  private readonly phone = signal(matches('(max-width: 640px)'));
  protected readonly external = computed(() => this.origin() !== undefined);
  protected readonly effectivePlace = computed<ArcMorphPlace>(() =>
    this.form() && this.phone() ? 'sheet' : this.place(),
  );
  protected readonly sheet = computed(() => this.effectivePlace() === 'sheet');
  protected readonly floating = computed(
    () => this.effectivePlace() !== 'anchor' || this.form() || this.detached() || this.external(),
  );

  private borrowed: HTMLElement | null = null;
  private layerHome: HTMLElement | null = null;
  private releaseModal: (() => void) | null = null;
  private leaveStack: (() => void) | null = null;
  private unlockPage: (() => void) | null = null;
  private stopFormScroll: (() => void) | null = null;
  private insets: ResizeObserver | null = null;
  private openedAt = 0;
  private alive = true;
  private readonly appearance = createOriginAppearance();
  private readonly options: MorphOptions;
  private readonly morph: ReturnType<typeof createMorph>;

  constructor() {
    this.options = {
      readingMotion: false,
      anchor: 'top-right',
      place: 'anchor',
      floating: false,
      maxWidth: 560,
      cardRadius: undefined,
      bounds: () => {
        const area = (this.borrowed ?? this.triggerRef()?.nativeElement)
          ?.closest('[data-morph-bounds]')
          ?.getBoundingClientRect();
        return area ? { left: area.left, right: area.right } : null;
      },
      fill: { closed: 'var(--arc-surface)', open: 'var(--arc-card)' },
      border: { closed: 'transparent', open: 'var(--arc-card-border)' },
      scrim: 0.32,
      draggable: true,
      focusFirst: false,
      toTitle: false,
      onDismiss: () => this.open.set(false),
      onHome: () => undefined,
      onReveal: () => {
        this.revealed.set(true);
        if (this.borrowed) this.borrowed.style.visibility = '';
      },
      onClosed: () => this.onMorphClosed(),
    } as MorphOptions;
    this.syncOptions();
    this.morph = createMorph(this.options);

    const query =
      typeof window.matchMedia === 'function' ? window.matchMedia('(max-width: 640px)') : null;
    const onPhone = (event: MediaQueryListEvent) => this.phone.set(event.matches);
    query?.addEventListener('change', onPhone);

    // Cambios de lugar o tamaño con la tarjeta abierta se reacomodan sin cerrarla.
    let previousPlace = this.effectivePlace();
    effect(() => {
      const place = this.effectivePlace();
      this.maxWidth();
      this.cardRadius();
      untracked(() => {
        this.syncOptions();
        if (!this.open() || !this.rendered()) return;
        this.morph.reflow(place === 'full' || previousPlace === 'full');
        previousPlace = place;
      });
    });

    effect(() => {
      const value = this.open();
      untracked(() => this.onOpenChange(value));
    });

    inject(DestroyRef).onDestroy(() => {
      this.alive = false;
      query?.removeEventListener('change', onPhone);
      this.insets?.disconnect();
      this.unlockPage?.();
      this.releaseModal?.();
      this.stopFormScroll?.();
      this.leaveStack?.();
      if (this.borrowed) this.borrowed.style.visibility = '';
      this.morph.destroy();
      this.layerRef()?.nativeElement.remove();
    });
  }

  /** Cierra la tarjeta; vuelve a su botón o fila. */
  close(): void {
    this.open.set(false);
  }

  /** Termina un cierre en curso de inmediato. */
  settle(): void {
    this.morph.settle();
  }

  protected openFromTrigger(): void {
    this.open.set(true);
  }

  protected dismiss(event: Event): void {
    event.stopPropagation();
    if (this.effectivePlace() === 'right' || performance.now() - this.openedAt >= SETTLE_MS) {
      this.close();
    }
  }

  protected reopen(): void {
    if (!this.open()) this.open.set(true);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (this.form() && !this.busy() && this.canSubmit()) this.submitted.emit();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (closeTopCard(event)) return;
    if (!this.menu() || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const entries = Array.from(
      this.cardRef()?.nativeElement.querySelectorAll<HTMLElement>(
        '[role^=menuitem]:not([disabled])',
      ) ?? [],
    );
    if (!entries.length) return;
    event.preventDefault();
    const index = entries.indexOf(document.activeElement as HTMLElement);
    entries[
      event.key === 'ArrowDown'
        ? (index + 1) % entries.length
        : (index - 1 + entries.length) % entries.length
    ]?.focus();
  }

  /** Elegir una opción de un menú lo cierra; la opción hace su trabajo primero. */
  protected onBodyClick(event: MouseEvent): void {
    const item = (event.target as HTMLElement | null)?.closest('[role^=menuitem]');
    if (this.menu() && item && !item.hasAttribute('data-morph-keep')) this.close();
  }

  protected readonly wake = () => this.still.set(false);

  private source(): HTMLElement | null {
    if (!this.external()) return this.triggerRef()?.nativeElement ?? null;
    const el = this.origin() ?? null;
    return el && el.isConnected && !isHidden(el) ? el : (this.seedRef()?.nativeElement ?? null);
  }

  private syncOptions(): void {
    const place = this.effectivePlace();
    const sheet = place === 'sheet';
    const floating = this.floating();
    const tone = this.tone();
    Object.assign(this.options, {
      readingMotion: this.readingMotion(),
      place,
      anchor: place !== 'anchor' ? 'top-left' : this.anchor(),
      floating,
      maxWidth: this.maxWidth(),
      cardRadius: this.cardRadius(),
      focusFirst: this.focusFirst(),
      toTitle: !!this.title(),
      draggable: !this.modal() && place !== 'full' && (!this.menu() || sheet),
      scrim:
        this.scrim() ??
        (this.menu()
          ? this.dim()
            ? 0.12
            : 0
          : this.panel()
            ? 0.12
            : sheet
              ? 0.24
              : floating
                ? 0.32
                : 0.1),
    });
    this.options.fill.open =
      place === 'right' ? 'var(--arc-bg)' : this.surface() === 'ink' ? BAND : 'var(--arc-card)';
    this.options.border.open =
      place === 'right'
        ? 'transparent'
        : this.surface() === 'ink'
          ? BAND
          : 'var(--arc-card-border)';
    if (!this.external()) {
      this.options.fill.closed =
        tone === 'primary' ? FILL : tone === 'secondary' ? 'var(--arc-surface)' : 'transparent';
      this.options.border.closed = tone === 'primary' ? FILL : 'transparent';
    }
  }

  private onOpenChange(value: boolean): void {
    if (value || this.effectivePlace() !== 'right') {
      this.leaveStack?.();
      this.leaveStack = null;
    }
    if (!value) {
      if (!this.rendered()) return;
      const label = this.labelRef()?.nativeElement;
      if (this.external() && this.borrowed && label) {
        this.readOriginSurface(this.borrowed, true);
        if (this.borrowed.isConnected) this.paintLabel(this.borrowed, label);
      }
      const missing =
        this.external() &&
        this.borrowed &&
        (!this.borrowed.isConnected || !this.borrowed.getClientRects().length);
      this.morph.close();
      if (missing) this.morph.settle();
      return;
    }
    this.leaveStack = enterStack(() => this.close());
    this.show();
  }

  private show(): void {
    this.openedAt = performance.now();
    this.syncOptions();
    this.rendered.set(true);
    this.revealed.set(false);
    this.still.set(true);
    window.addEventListener('pointermove', this.wake, { once: true });
    // La tarjeta se dibuja ya, para medirla antes del primer cuadro.
    this.cdr.detectChanges();
    const layer = this.layerRef()?.nativeElement;
    const card = this.cardRef()?.nativeElement;
    const body = this.bodyRef()?.nativeElement;
    const label = this.labelRef()?.nativeElement ?? null;
    const from = this.source();
    if (!this.open() || !from || !card || !body || !layer) return;
    if (this.floating() && layer.parentElement !== document.body) {
      this.layerHome = layer.parentElement;
      document.body.append(layer);
    }
    if (isHidden(from)) {
      this.rendered.set(false);
      this.leaveStack?.();
      this.leaveStack = null;
      return;
    }
    const place = this.effectivePlace();
    this.isolated.set(this.modal() || place === 'right' || place === 'full' || hasModalSurface());
    if ((this.form() || this.sheet() || this.isolated()) && !this.unlockPage) {
      this.unlockPage = lockPageScroll();
    }
    this.stopFormScroll?.();
    if (this.form()) {
      this.stopFormScroll = watchFormScroll(
        body,
        () =>
          (window.visualViewport?.height ?? window.innerHeight) -
          32 * (Number.parseFloat(getComputedStyle(from).getPropertyValue('--arc-density')) || 1),
      );
    }
    card.style.zIndex = String(nextLayer(this.floating() ? 61 : 30));
    const scrim = this.scrimRef()?.nativeElement;
    const shadow = this.shadowRef()?.nativeElement;
    if (scrim) scrim.style.zIndex = card.style.zIndex;
    if (shadow) shadow.style.zIndex = card.style.zIndex;
    if (this.external() && label) {
      // La etiqueta es el contenido de la fila tal como se veía al salir la tarjeta.
      this.paintLabel(from, label);
      if (from !== this.seedRef()?.nativeElement) {
        if (this.borrowed && this.borrowed !== from) this.borrowed.style.visibility = '';
        this.borrowed = from;
        this.readOriginSurface(from);
        from.style.visibility = 'hidden';
      }
    } else if (!this.external()) {
      const trigger = this.triggerRef()?.nativeElement;
      if (trigger && !trigger.matches(':hover')) {
        const resting = getComputedStyle(trigger).backgroundColor;
        if (resting && resting !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(resting)) {
          this.options.fill.closed = resting;
        }
      }
    }
    if (label) this.appearance.matchSizes(from, label);
    if (this.isolated() && !this.releaseModal && card.parentElement) {
      this.releaseModal = isolateModal(card.parentElement, card);
      card.focus({ preventScroll: true });
    }
    this.cdr.detectChanges();
    this.morph.open({
      trigger: from,
      card,
      body,
      label,
      scrim: scrim ?? null,
      shadow: shadow ?? null,
    });
    this.watchInsets(card);
  }

  private paintLabel(from: HTMLElement, label: HTMLElement): void {
    if (this.effectivePlace() === 'right' || from.hasAttribute('data-morph-snapshot')) {
      snapshotElement(from, label);
    } else if (from instanceof HTMLTableRowElement) {
      this.appearance.copyLook(from, label);
      snapshotRow(from, label);
    } else {
      this.appearance.copyLook(from, label);
      label.replaceChildren(...Array.from(from.childNodes, (node) => node.cloneNode(true)));
      this.appearance.wear(from, label);
    }
  }

  /** Una fila puede ser transparente: su color real está en ella o en sus celdas. */
  private readOriginSurface(from: HTMLElement, resting = false): void {
    const look = originPaint(from, resting);
    const clear = (color: string) =>
      color === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(color) ? 'transparent' : color;
    this.options.fill.closed = clear(look.backgroundColor);
    this.options.border.closed =
      Number.parseFloat(look.borderTopWidth) > 0 && look.borderTopStyle !== 'none'
        ? clear(look.borderTopColor)
        : 'transparent';
  }

  private onMorphClosed(): void {
    this.releaseModal?.();
    this.releaseModal = null;
    this.isolated.set(false);
    this.leaveStack?.();
    this.leaveStack = null;
    this.unlockPage?.();
    this.unlockPage = null;
    this.stopFormScroll?.();
    this.stopFormScroll = null;
    const card = this.cardRef()?.nativeElement;
    const active = document.activeElement;
    const hadFocus = !active || active === document.body || (card?.contains(active) ?? false);
    const home = this.borrowed ?? this.triggerRef()?.nativeElement ?? null;
    const restore = home ? prepareOriginReveal(home) : null;
    // La capa vuelve a su sitio antes de desaparecer, para que Angular la retire de forma ordenada.
    const layer = this.layerRef()?.nativeElement;
    if (layer && layer.parentElement === document.body) (this.layerHome ?? this.host).append(layer);
    this.rendered.set(false);
    if (this.borrowed) this.borrowed.style.visibility = '';
    this.borrowed = null;
    if (this.alive) this.cdr.detectChanges();
    this.closed.emit();
    queueMicrotask(() => {
      restore?.();
      if (hadFocus && home?.isConnected) originFocus(home)?.focus({ preventScroll: true });
    });
  }

  private watchInsets(card: HTMLElement): void {
    this.insets?.disconnect();
    if (typeof ResizeObserver === 'undefined') return;
    const head = card.querySelector<HTMLElement>('.ui-morph__head');
    const foot = card.querySelector<HTMLElement>('.ui-morph__foot');
    const measure = () => {
      card.style.setProperty('--ui-morph-head', `${head?.offsetHeight ?? 0}px`);
      card.style.setProperty('--ui-morph-foot', `${foot?.offsetHeight ?? 0}px`);
    };
    this.insets = new ResizeObserver(measure);
    for (const el of [head, foot]) if (el) this.insets.observe(el, { box: 'border-box' });
    card.addEventListener('scroll', measure, { passive: true, once: true });
    measure();
  }
}

/** Un origen oculto (display none) no puede prestar su lugar; sin motor de diseño no se mide. */
function isHidden(el: HTMLElement): boolean {
  return typeof el.checkVisibility === 'function'
    ? !el.checkVisibility()
    : getComputedStyle(el).display === 'none';
}

function matches(query: string): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}
