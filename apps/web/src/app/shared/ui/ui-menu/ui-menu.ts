import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  ViewEncapsulation,
  booleanAttribute,
  input,
  signal,
  viewChild,
} from '@angular/core';

const OPEN_MS = 360;
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';

/** Opción de un `app-ui-menu`; al elegirla, el menú vuelve a su botón. */
@Directive({
  selector: 'button[uiMenuItem], a[uiMenuItem]',
  host: {
    class: 'ui-menu__item',
    role: 'menuitem',
    '[class.is-danger]': 'danger()',
  },
})
export class UiMenuItem {
  readonly danger = input(false, { transform: booleanAttribute });
}

/**
 * Botón "⋯" que crece hasta ser la tarjeta de sus opciones, anclada a su esquina superior derecha,
 * y vuelve a ser botón al cerrar (como los menús de Arcadia).
 */
@Component({
  selector: 'app-ui-menu',
  templateUrl: './ui-menu.html',
  styleUrl: './ui-menu.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ui-menu' },
})
export class UiMenu {
  /** Nombre accesible del botón y de la lista. */
  readonly label = input('Más acciones');

  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  protected readonly open = signal(false);
  protected readonly place = signal({ top: 0, right: 0 });
  private closing = false;

  protected toggle(): void {
    if (this.open()) this.close();
    else this.show();
  }

  protected show(): void {
    const rect = this.trigger().nativeElement.getBoundingClientRect();
    this.place.set({ top: rect.top, right: window.innerWidth - rect.right });
    this.closing = false;
    this.open.set(true);
    requestAnimationFrame(() => {
      const panel = this.panel()?.nativeElement;
      if (!panel) return;
      this.play(panel, rect, false);
      panel.querySelector<HTMLElement>('.ui-menu__item')?.focus({ preventScroll: true });
    });
  }

  close(): void {
    if (!this.open() || this.closing) return;
    this.closing = true;
    const panel = this.panel()?.nativeElement;
    const finish = () => {
      this.open.set(false);
      this.closing = false;
      this.trigger().nativeElement.focus({ preventScroll: true });
    };
    const animation = panel
      ? this.play(panel, this.trigger().nativeElement.getBoundingClientRect(), true)
      : null;
    if (animation) animation.finished.then(finish, finish);
    else finish();
  }

  /** Elegir una opción cierra el menú; la opción hace su propio trabajo. */
  protected onPanelClick(event: MouseEvent): void {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('.ui-menu__item')) this.close();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const items = Array.from(
      this.panel()?.nativeElement.querySelectorAll<HTMLElement>('.ui-menu__item') ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    const move = (index: number) => items[(index + items.length) % items.length]?.focus();
    if (event.key === 'Escape') {
      // Solo el menú: la tarjeta que lo contiene sigue abierta.
      event.preventDefault();
      event.stopPropagation();
      this.close();
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      move(at + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      move(at - 1);
    } else if (event.key === 'Tab') {
      this.close();
    }
  }

  /** Recorta desde la caja del botón hasta la del menú; la esquina derecha superior no se mueve. */
  private play(panel: HTMLElement, button: DOMRect, reverse: boolean): Animation | null {
    if (
      typeof panel.animate !== 'function' ||
      (typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return null;
    }
    const box = panel.getBoundingClientRect();
    const left = Math.max(0, box.width - button.width);
    const bottom = Math.max(0, box.height - button.height);
    const style = getComputedStyle(panel);
    const buttonColor = getComputedStyle(this.trigger().nativeElement).backgroundColor;
    // La tarjeta empieza siendo el botón: su caja, su color y su radio, con la sombra apagada.
    const shape: Keyframe[] = [
      {
        clipPath: `inset(0 0 ${bottom}px ${left}px round ${button.height / 2}px)`,
        backgroundColor: buttonColor,
        boxShadow: 'none',
      },
      {
        clipPath: 'inset(0 0 0 0 round 20px)',
        backgroundColor: style.backgroundColor,
        boxShadow: style.boxShadow,
      },
    ];
    // El ícono del botón se desvanece al abrir y vuelve al cerrar; las opciones, al revés.
    const ghost: Keyframe[] = [{ opacity: 1 }, { opacity: 0 }];
    const items: Keyframe[] = [
      { opacity: 0, transform: 'translateY(-4px)' },
      { opacity: 1, transform: 'none' },
    ];
    const duration = reverse ? OPEN_MS * 0.75 : OPEN_MS;
    panel.querySelector('.ui-menu__ghost')?.animate(reverse ? [...ghost].reverse() : ghost, {
      duration: duration * 0.5,
      delay: reverse ? duration * 0.5 : 0,
      easing: 'ease',
      fill: 'both',
    });
    panel.querySelector('.ui-menu__items')?.animate(reverse ? [...items].reverse() : items, {
      duration: duration * 0.6,
      delay: reverse ? 0 : duration * 0.35,
      easing: EASE,
      fill: 'both',
    });
    return panel.animate(reverse ? shape.reverse() : shape, {
      duration,
      easing: EASE,
      fill: reverse ? 'forwards' : 'none',
    });
  }
}
