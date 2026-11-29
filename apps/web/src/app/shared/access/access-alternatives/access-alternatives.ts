import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

let nextNoticeId = 0;

/**
 * Otras formas de entrar del lienzo. Google, Microsoft y el enlace por correo todavía no existen:
 * al pulsarlos aparece un aviso y se sigue con correo y contraseña.
 */
@Component({
  selector: 'app-access-alternatives',
  template: `
    <div class="access-alternatives">
      <button
        class="access-alt"
        type="button"
        [attr.aria-describedby]="noticeId"
        (click)="notAvailable()"
      >
        <svg
          class="access-alt__brand"
          width="18"
          height="18"
          viewBox="0 0 48 48"
          aria-hidden="true"
        >
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          />
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          />
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
          />
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          />
        </svg>
        <span>Continuar con Google</span><span></span>
      </button>
      <button
        class="access-alt"
        type="button"
        [attr.aria-describedby]="noticeId"
        (click)="notAvailable()"
      >
        <svg
          class="access-alt__brand"
          width="16"
          height="16"
          viewBox="0 0 22 22"
          aria-hidden="true"
        >
          <rect x="0" y="0" width="10" height="10" fill="#F25022" />
          <rect x="12" y="0" width="10" height="10" fill="#7FBA00" />
          <rect x="0" y="12" width="10" height="10" fill="#00A4EF" />
          <rect x="12" y="12" width="10" height="10" fill="#FFB900" />
        </svg>
        <span>Continuar con Microsoft</span><span></span>
      </button>
      @if (mode() === 'register') {
        <button class="access-alt access-alt--ink" type="button" (click)="email.emit()">
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path [attr.d]="mailPath" />
          </svg>
          <span>Continuar con correo</span><span></span>
        </button>
      } @else {
        <button
          class="access-alt"
          type="button"
          [attr.aria-describedby]="noticeId"
          (click)="notAvailable()"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
            <path [attr.d]="mailPath" />
          </svg>
          <span>Recibir un enlace por correo</span><span></span>
        </button>
      }
    </div>

    <div class="access-toast" [id]="noticeId" role="status" aria-live="polite">
      @if (noticeVisible()) {
        <span>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0zM12 16v-4M12 8h.01" />
          </svg>
          {{ message() }}
        </span>
      }
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

    .access-alternatives {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessAlternatives {
  /** sign-in: el enlace por correo también es una opción pendiente. register: sigue con correo. */
  readonly mode = input<'sign-in' | 'register'>('sign-in');
  readonly email = output<void>();

  protected readonly noticeId = `access-notice-${nextNoticeId++}`;
  protected readonly mailPath =
    'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zm18 3-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7';
  protected readonly noticeVisible = signal(false);
  protected readonly message = computed(() =>
    this.mode() === 'register'
      ? 'Esta forma de registro todavía no está disponible. Continúa con tu correo.'
      : 'Esta forma de ingresar todavía no está disponible. Usa tu correo y contraseña.',
  );
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected notAvailable(): void {
    clearTimeout(this.timer);
    this.noticeVisible.set(true);
    this.timer = setTimeout(() => this.noticeVisible.set(false), 3200);
  }
}
