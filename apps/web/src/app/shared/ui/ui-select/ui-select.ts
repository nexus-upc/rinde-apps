import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  booleanAttribute,
  computed,
  forwardRef,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

export interface UiSelectOption {
  readonly value: string;
  readonly label: string;
  /** Dato breve al lado de la opción, en gris, sin impedir elegirla. */
  readonly note?: string;
}

const OPEN_MS = 500;
const EASE = 'cubic-bezier(0.38, 0.49, 0, 1)';
const LIST_MAX = 280;
let nextId = 0;

/**
 * Elección de una lista. La lista se despliega desde el propio campo, con la opción elegida
 * donde estaba el campo, y vuelve a él al cerrar. En el teléfono es una hoja desde abajo.
 * Funciona con formularios reactivos y con `[(value)]`.
 */
@Component({
  selector: 'app-ui-select',
  templateUrl: './ui-select.html',
  styleUrl: './ui-select.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => UiSelect), multi: true }],
  host: {
    class: 'ui-select',
    '[class.is-open]': 'open() && !closing()',
  },
})
export class UiSelect implements ControlValueAccessor {
  readonly options = input<readonly UiSelectOption[]>([]);
  readonly placeholder = input('Elige');
  /** Nombre accesible de la lista; el del campo viene de su etiqueta. */
  readonly label = input.required<string>();
  /** En el campo, para que un `<label for>` externo lo nombre. */
  readonly fieldId = input<string | undefined>(undefined);
  readonly invalid = input(false, { transform: booleanAttribute });
  readonly disabledInput = input(false, { alias: 'disabled', transform: booleanAttribute });
  readonly value = model<string>('');

  private readonly field = viewChild.required<ElementRef<HTMLButtonElement>>('field');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly formDisabled = signal(false);
  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;
  private animation: Animation | null = null;

  protected readonly listId = `ui-select-${nextId++}`;
  protected readonly open = signal(false);
  protected readonly closing = signal(false);
  protected readonly sheet = signal(false);
  protected readonly place = signal({ left: 0, top: 0, width: 0, up: false });
  protected readonly disabled = computed(() => this.disabledInput() || this.formDisabled());
  protected readonly chosen = computed(
    () => this.options().find((option) => option.value === this.value()) ?? null,
  );

  constructor() {
    const onScroll = (event: Event) => this.onScroll(event);
    window.addEventListener('scroll', onScroll, true);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('scroll', onScroll, true);
      this.animation?.cancel();
    });
  }

  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(disabled: boolean): void {
    this.formDisabled.set(disabled);
  }

  protected toggle(): void {
    if (this.open()) this.close();
    else this.show();
  }

  protected show(): void {
    if (this.open() || this.disabled() || this.options().length === 0) return;
    const rect = this.field().nativeElement.getBoundingClientRect();
    const need = Math.min(LIST_MAX, this.options().length * 40 + 8) + 8;
    const below = window.innerHeight - rect.bottom;
    const up = below < need && rect.top > below;
    this.sheet.set(matches('(max-width: 640px)'));
    this.place.set({ left: rect.left, top: up ? rect.bottom : rect.top, width: rect.width, up });
    this.closing.set(false);
    this.open.set(true);
    requestAnimationFrame(() => {
      const panel = this.panel()?.nativeElement;
      if (!panel) return;
      this.play(panel, rect, false);
      const index = Math.max(
        0,
        this.options().findIndex((option) => option.value === this.value()),
      );
      this.focusOption(index);
    });
  }

  protected close(refocus = true): void {
    if (!this.open() || this.closing()) return;
    this.closing.set(true);
    const panel = this.panel()?.nativeElement;
    const finish = () => {
      this.open.set(false);
      this.closing.set(false);
      this.onTouched();
      if (refocus) this.field().nativeElement.focus({ preventScroll: true });
    };
    const animation = panel
      ? this.play(panel, this.field().nativeElement.getBoundingClientRect(), true)
      : null;
    if (animation) animation.finished.then(finish, finish);
    else finish();
  }

  protected choose(option: UiSelectOption): void {
    this.value.set(option.value);
    this.onChange(option.value);
    this.close();
  }

  protected onFieldKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    this.show();
  }

  protected onListKeydown(event: KeyboardEvent): void {
    const items = this.optionElements();
    const at = items.indexOf(document.activeElement as HTMLElement);
    const keys: Record<string, () => void> = {
      ArrowDown: () => this.focusOption(at + 1),
      ArrowUp: () => this.focusOption(at - 1),
      Home: () => this.focusOption(0),
      End: () => this.focusOption(items.length - 1),
      // Solo cierra la lista: la tarjeta que contiene el formulario sigue abierta.
      Escape: () => {
        event.stopPropagation();
        this.close();
      },
      Tab: () => this.close(false),
    };
    const run = keys[event.key];
    if (!run) return;
    if (event.key !== 'Tab') event.preventDefault();
    run();
  }

  /** Desde la caja del campo hasta la de la lista; la esquina desde la que se abre no se mueve. */
  private play(panel: HTMLElement, field: DOMRect, reverse: boolean): Animation | null {
    if (matches('(prefers-reduced-motion: reduce)') || typeof panel.animate !== 'function') {
      return null;
    }
    this.animation?.cancel();
    let frames: Keyframe[];
    if (this.sheet()) {
      frames = [
        { transform: 'translateY(100%)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ];
    } else {
      const box = panel.getBoundingClientRect();
      const right = Math.max(0, box.width - field.width);
      const rest = Math.max(0, box.height - field.height);
      const start = this.place().up
        ? `inset(${rest}px ${right}px 0 0 round 12px)`
        : `inset(0 ${right}px ${rest}px 0 round 12px)`;
      frames = [
        { clipPath: start, opacity: reverse ? 0 : 0.4, filter: 'blur(3px)' },
        { clipPath: 'inset(0 0 0 0 round 12px)', opacity: 1, filter: 'blur(0)' },
      ];
    }
    this.animation = panel.animate(reverse ? frames.reverse() : frames, {
      duration: reverse ? OPEN_MS * 0.6 : OPEN_MS,
      easing: EASE,
      fill: reverse ? 'forwards' : 'none',
    });
    return this.animation;
  }

  /** Una lista anclada sigue a su campo: si la página se mueve, se cierra. */
  private onScroll(event: Event): void {
    if (!this.open() || this.sheet()) return;
    if (this.panel()?.nativeElement.contains(event.target as Node)) return;
    const rect = this.field().nativeElement.getBoundingClientRect();
    const place = this.place();
    if (rect.left === place.left && (place.up ? rect.bottom : rect.top) === place.top) return;
    this.close(false);
  }

  private optionElements(): HTMLElement[] {
    return Array.from(
      this.panel()?.nativeElement.querySelectorAll<HTMLElement>('[role=option]') ?? [],
    );
  }

  private focusOption(index: number): void {
    const items = this.optionElements();
    if (items.length === 0) return;
    const item = items[(index + items.length) % items.length];
    item?.focus({ preventScroll: true });
    item?.scrollIntoView({ block: 'nearest' });
  }
}

function matches(query: string): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}
