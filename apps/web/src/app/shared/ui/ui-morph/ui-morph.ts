import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  input,
  numberAttribute,
  output,
  viewChild,
} from '@angular/core';
import { UiButton } from '../ui-button/ui-button';

const OPEN_MS = 420;
const CLOSE_MS = 320;
const EASE = 'cubic-bezier(0.32, 0.72, 0, 1)';
const PHONE = '(max-width: 640px)';

/**
 * Tarjeta que crece desde lo que se pulsó (una fila, una ficha, un botón) y vuelve a ello al
 * cerrar. En el teléfono sube como hoja desde abajo. La acción se resuelve sin cambiar de pantalla.
 */
@Component({
  selector: 'app-ui-morph',
  imports: [UiButton],
  templateUrl: './ui-morph.html',
  styleUrl: './ui-morph.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { style: 'display: contents' },
})
export class UiMorph {
  readonly title = input('');
  readonly caption = input('');
  /** Elemento desde el que crece; sin él, aparece desde el centro. */
  readonly origin = input<HTMLElement | null>(null);
  readonly width = input(560, { transform: numberAttribute });
  /** Agrega Cancelar y el botón de envío al pie, y emite `submitted`. */
  readonly form = input(false, { transform: booleanAttribute });
  readonly submitLabel = input('Guardar');
  readonly busy = input(false, { transform: booleanAttribute });
  readonly canSubmit = input(true, { transform: booleanAttribute });
  readonly closed = output<void>();
  readonly submitted = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private closing = false;
  protected sheet = false;

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      this.sheet = matches(PHONE);
      dialog.classList.toggle('is-sheet', this.sheet);
      // jsdom no implementa showModal; ahí basta con dejar la tarjeta abierta.
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      this.animate(dialog, false);
    });
  }

  /** Cierra volviendo a su origen; el dueño quita el componente al recibir `closed`. */
  close(): void {
    if (this.closing) return;
    this.closing = true;
    const dialog = this.dialog().nativeElement;
    const animation = this.animate(dialog, true);
    const finish = () => {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      this.closed.emit();
    };
    if (animation) animation.finished.then(finish, finish);
    else finish();
  }

  protected onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.close();
  }

  protected onCancel(event: Event): void {
    event.preventDefault();
    this.close();
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (!this.busy() && this.canSubmit()) this.submitted.emit();
  }

  /** Recorta el contorno de la tarjeta desde el origen hasta su tamaño; el contenido no se deforma. */
  private animate(dialog: HTMLElement, reverse: boolean): Animation | null {
    if (matches('(prefers-reduced-motion: reduce)') || typeof dialog.animate !== 'function') {
      return null;
    }
    const options: KeyframeAnimationOptions = {
      duration: reverse ? CLOSE_MS : OPEN_MS,
      easing: EASE,
      fill: reverse ? 'forwards' : 'none',
    };
    const body = dialog.querySelector<HTMLElement>('.ui-morph__body');
    if (this.sheet) {
      const frames: Keyframe[] = [{ transform: 'translateY(100%)' }, { transform: 'none' }];
      return dialog.animate(reverse ? frames.reverse() : frames, options);
    }
    const box = dialog.getBoundingClientRect();
    const from = this.originRect();
    const start = from
      ? `inset(${from.top - box.top}px ${box.right - from.right}px ${box.bottom - from.bottom}px ${from.left - box.left}px round 16px)`
      : `inset(${box.height / 2 - 40}px ${box.width / 2 - 80}px round 24px)`;
    const frames: Keyframe[] = [
      { clipPath: start, opacity: from ? 1 : 0 },
      { clipPath: 'inset(0 0 0 0 round 24px)', opacity: 1 },
    ];
    // El contenido aparece cuando la tarjeta ya casi llegó, y se va primero al cerrar.
    const content: Keyframe[] = [
      { opacity: 0, filter: 'blur(4px)', transform: 'translateY(8px)' },
      { opacity: 1, filter: 'blur(0)', transform: 'none' },
    ];
    body?.animate(reverse ? content.reverse() : content, {
      duration: reverse ? CLOSE_MS / 2 : OPEN_MS,
      delay: reverse ? 0 : OPEN_MS * 0.25,
      easing: EASE,
      // Sin estilos al terminar: un filter o transform fijo volvería a la tarjeta contenedora de las listas.
      fill: reverse ? 'forwards' : 'backwards',
    });
    return dialog.animate(reverse ? frames.reverse() : frames, options);
  }

  private originRect(): DOMRect | null {
    const rect = this.origin()?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.bottom < 0 || rect.top > window.innerHeight) return null;
    return rect;
  }
}

function matches(query: string): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia(query).matches;
}
