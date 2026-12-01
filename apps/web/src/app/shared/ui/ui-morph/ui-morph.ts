import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  booleanAttribute,
  input,
  numberAttribute,
  output,
  signal,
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
  /** Nombre accesible cuando el contenido trae su propio título. */
  readonly label = input('');
  readonly caption = input('');
  /** Elemento desde el que crece; sin él, aparece desde el centro. */
  readonly origin = input<HTMLElement | null>(null);
  readonly width = input(560, { transform: numberAttribute });
  /**
   * centre: pop-up en el centro. right: panel a toda la altura pegado a la derecha, para consultar
   * algo sin perder la lista de atrás (como el día del Calendario de Arcadia).
   */
  readonly place = input<'centre' | 'right'>('centre');
  /** Agrega Cancelar y el botón de envío al pie, y emite `submitted`. */
  readonly form = input(false, { transform: booleanAttribute });
  readonly submitLabel = input('Guardar');
  readonly busy = input(false, { transform: booleanAttribute });
  readonly canSubmit = input(true, { transform: booleanAttribute });
  /** Ficha de consulta: fila superior con Expandir a la izquierda y X a la derecha. */
  readonly expandable = input(false, { transform: booleanAttribute });
  readonly closed = output<void>();
  readonly submitted = output<void>();

  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private closing = false;
  private resizing: Animation | null = null;
  protected readonly sheet = signal(false);
  /** Ampliada ocupa toda la app como una página, con el mismo contenido y sin recargar. */
  protected readonly expanded = signal(false);

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      this.sheet.set(matches(PHONE));
      dialog.classList.toggle('is-sheet', this.sheet());
      dialog.classList.toggle('is-right', !this.sheet() && this.place() === 'right');
      // jsdom no implementa showModal; ahí basta con dejar la tarjeta abierta.
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      // Como en Arcadia, la fila de origen se oculta mientras su tarjeta está abierta.
      const origin = this.origin();
      if (origin) origin.style.visibility = 'hidden';
      this.animate(dialog, false);
    });
  }

  /** Expande o reduce recortando desde el tamaño anterior; el contenido no se desmonta. */
  toggleExpanded(): void {
    const dialog = this.dialog().nativeElement;
    const before = dialog.getBoundingClientRect();
    const expanding = !this.expanded();
    this.resizing?.cancel();
    if (expanding) {
      dialog.classList.add('is-full');
      this.expanded.set(true);
      this.resize(dialog, before, dialog.getBoundingClientRect(), false);
      return;
    }
    // Para reducir se mide el tamaño de destino y se recorta hasta él antes de soltar la clase.
    dialog.classList.remove('is-full');
    const after = dialog.getBoundingClientRect();
    dialog.classList.add('is-full');
    const animation = this.resize(dialog, before, after, true);
    const finish = () => {
      dialog.classList.remove('is-full');
      this.expanded.set(false);
    };
    if (animation) animation.finished.then(finish, () => undefined);
    else finish();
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
      const origin = this.origin();
      if (origin) origin.style.visibility = '';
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

  private resize(
    dialog: HTMLElement,
    from: DOMRect,
    to: DOMRect,
    reverse: boolean,
  ): Animation | null {
    if (matches('(prefers-reduced-motion: reduce)') || typeof dialog.animate !== 'function') {
      return null;
    }
    // El recorte se calcula sobre la caja mayor, que es la ampliada en ambos sentidos.
    const box = reverse ? from : to;
    const small = reverse ? to : from;
    const inset = `inset(${small.top - box.top}px ${box.right - small.right}px ${box.bottom - small.bottom}px ${small.left - box.left}px round 28px)`;
    const frames: Keyframe[] = [{ clipPath: inset }, { clipPath: 'inset(0 0 0 0 round 0px)' }];
    this.resizing = dialog.animate(reverse ? frames.reverse() : frames, {
      duration: OPEN_MS,
      easing: EASE,
      fill: reverse ? 'forwards' : 'none',
    });
    return this.resizing;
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
    if (this.sheet()) {
      const frames: Keyframe[] = [{ transform: 'translateY(100%)' }, { transform: 'none' }];
      return dialog.animate(reverse ? frames.reverse() : frames, options);
    }
    const box = dialog.getBoundingClientRect();
    const from = this.originRect();
    const radius = this.expanded() ? '0px' : this.place() === 'right' ? '32px 0 0 32px' : '28px';
    const originColor = this.originColor();
    const cardColor = getComputedStyle(dialog).backgroundColor;
    let frames: Keyframe[];
    if (from) {
      // La caja real va de la fila a la tarjeta (y vuelve), así cubre la fila entera aunque
      // sobresalga de la tarjeta. El contenido está oculto mientras cambia de tamaño.
      Object.assign(dialog.style, {
        margin: '0',
        right: 'auto',
        bottom: 'auto',
        maxWidth: 'none',
        maxHeight: 'none',
      });
      const rect = (r: DOMRect) => ({
        left: `${r.left}px`,
        top: `${r.top}px`,
        width: `${r.width}px`,
        height: `${r.height}px`,
      });
      frames = [
        {
          ...rect(from),
          borderRadius: getComputedStyle(this.origin()!).borderRadius || '16px',
          ...(originColor ? { backgroundColor: originColor } : {}),
          boxShadow: 'none',
        },
        { ...rect(box), borderRadius: radius, backgroundColor: cardColor },
      ];
    } else {
      frames = [
        {
          clipPath: `inset(${box.height / 2 - 40}px ${box.width / 2 - 80}px round 24px)`,
          opacity: 0,
        },
        { clipPath: `inset(0 0 0 0 round ${radius})`, opacity: 1 },
      ];
    }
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
    const animation = dialog.animate(reverse ? frames.reverse() : frames, options);
    // Al abrir, la tarjeta vuelve a su caja de siempre (centrada o a la derecha).
    if (from && !reverse) {
      const reset = () =>
        Object.assign(dialog.style, {
          margin: '',
          right: '',
          bottom: '',
          maxWidth: '',
          maxHeight: '',
        });
      animation.finished.then(reset, reset);
    }
    return animation;
  }

  /** Color de la fila o botón de origen, si tiene uno propio; transparente no cuenta. */
  private originColor(): string | null {
    const origin = this.origin();
    if (!origin) return null;
    const color = getComputedStyle(origin).backgroundColor;
    return color && color !== 'transparent' && !color.endsWith(', 0)') ? color : null;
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
