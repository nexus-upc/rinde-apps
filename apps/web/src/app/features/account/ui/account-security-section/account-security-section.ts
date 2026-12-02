import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { ChangePasswordRequest } from '../../models/account.models';

/** Formulario de cambio de contraseña dentro de ajustes de cuenta (S4-28, C7). */
@Component({
  selector: 'app-account-security-section',
  template: `<section class="account-section" aria-labelledby="account-security-title">
    <div class="account-section__head">
      <h3 id="account-security-title" class="account-section__title">Cambio de contraseña</h3>
      <p class="account-section__note">Actualiza tu contraseña validando la clave vigente.</p>
    </div>

    <div class="visually-hidden" aria-live="polite">{{ liveAnnouncement() }}</div>

    <form
      class="account-form"
      aria-labelledby="account-security-title"
      novalidate
      (submit)="onSubmit($event)"
    >
      <div class="field">
        <label class="field__label" for="account-current-password">Contraseña actual</label>
        <div class="password-box">
          <input
            #currentInput
            id="account-current-password"
            name="currentPassword"
            class="field__input password-box__input"
            [class.field__input--invalid]="showCurrentError()"
            [type]="revealCurrent() ? 'text' : 'password'"
            autocomplete="current-password"
            required
            maxlength="72"
            [value]="currentPassword()"
            [attr.aria-invalid]="showCurrentError() ? 'true' : 'false'"
            [attr.aria-describedby]="showCurrentError() ? 'account-current-password-error' : null"
            (input)="onCurrentInput($event)"
            (blur)="onCurrentBlur()"
          />
          <button
            class="password-box__toggle"
            type="button"
            [attr.aria-pressed]="revealCurrent()"
            aria-label="Mostrar contraseña actual"
            (click)="toggleRevealCurrent()"
          >
            {{ revealCurrent() ? 'Ocultar' : 'Mostrar' }}
          </button>
        </div>
        @if (showCurrentError()) {
          <span id="account-current-password-error" class="field__error">
            {{ currentErrorMessage() }}
          </span>
        }
      </div>

      <div class="field">
        <label class="field__label" for="account-new-password">Nueva contraseña</label>
        <span id="account-new-password-hint" class="field__hint">
          Debe tener entre 8 y 72 caracteres y ser distinta de la actual.
        </span>
        <div class="password-box">
          <input
            #newInput
            id="account-new-password"
            name="newPassword"
            class="field__input password-box__input"
            [class.field__input--invalid]="showNewError()"
            [type]="revealNew() ? 'text' : 'password'"
            autocomplete="new-password"
            required
            minlength="8"
            maxlength="72"
            [value]="newPassword()"
            [attr.aria-invalid]="showNewError() ? 'true' : 'false'"
            [attr.aria-describedby]="newDescribedBy()"
            (input)="onNewInput($event)"
            (blur)="onNewBlur()"
          />
          <button
            class="password-box__toggle"
            type="button"
            [attr.aria-pressed]="revealNew()"
            aria-label="Mostrar nueva contraseña"
            (click)="toggleRevealNew()"
          >
            {{ revealNew() ? 'Ocultar' : 'Mostrar' }}
          </button>
        </div>
        @if (showNewError()) {
          <span id="account-new-password-error" class="field__error">
            {{ newErrorMessage() }}
          </span>
        }
      </div>

      @if (error()) {
        <div class="form-alert" role="alert">{{ error() }}</div>
      }
      @if (savedMessage()) {
        <div class="form-notice" role="status">{{ savedMessage() }}</div>
      }

      <div class="account-form__actions">
        <button class="ui-button ui-button--primary" type="submit" [disabled]="saving()">
          {{ saving() ? 'Actualizando...' : 'Actualizar contraseña' }}
        </button>
      </div>
    </form>
  </section>`,
  styles: `
    .account-section {
      display: grid;
      gap: 20px;
    }

    .account-section__head {
      display: grid;
      gap: 4px;
    }

    .account-section__title {
      margin: 0;
      color: var(--arc-ink);
      font-size: 16px;
      font-weight: 600;
      line-height: 22px;
    }

    .account-section__note {
      margin: 0;
      color: var(--arc-muted);
      font-size: 13px;
      line-height: 18px;
    }

    .account-form {
      display: grid;
      gap: 16px;
    }

    .password-box {
      position: relative;
      display: flex;
      align-items: center;
    }

    .password-box__input {
      padding-right: 84px;
    }

    .password-box__toggle {
      position: absolute;
      right: 8px;
      height: 32px;
      padding: 0 10px;
      border: 0;
      border-radius: var(--arc-radius-control);
      background: transparent;
      color: var(--arc-muted);
      font-size: 12px;
      font-weight: 500;

      &:hover {
        background: var(--arc-surface);
        color: var(--arc-ink);
      }
    }

    .account-form__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountSecuritySection {
  readonly saving = input(false);
  readonly error = input('');
  readonly savedMessage = input('');
  readonly resetTick = input(0);
  readonly passwordChangeRequested = output<ChangePasswordRequest>();

  private readonly currentInputRef = viewChild<ElementRef<HTMLInputElement>>('currentInput');
  private readonly newInputRef = viewChild<ElementRef<HTMLInputElement>>('newInput');

  protected readonly currentPassword = signal('');
  protected readonly newPassword = signal('');
  protected readonly revealCurrent = signal(false);
  protected readonly revealNew = signal(false);

  private readonly currentTouched = signal(false);
  private readonly currentCommitted = signal(false);
  private readonly newTouched = signal(false);
  private readonly newCommitted = signal(false);
  protected readonly liveAnnouncement = signal('');

  protected readonly currentErrorMessage = computed(() =>
    this.currentPassword().trim().length === 0 ? 'Ingresa tu contraseña actual.' : '',
  );

  protected readonly newErrorMessage = computed(() => {
    const next = this.newPassword();
    if (!next || next.trim().length === 0 || next.length < 8 || next.length > 72) {
      return 'La contraseña debe tener entre 8 y 72 caracteres.';
    }
    if (this.currentPassword() && next === this.currentPassword()) {
      return 'La nueva contraseña debe ser distinta de la actual.';
    }
    return '';
  });

  protected readonly showCurrentError = computed(
    () => this.currentCommitted() && Boolean(this.currentErrorMessage()),
  );

  protected readonly showNewError = computed(
    () => this.newCommitted() && Boolean(this.newErrorMessage()),
  );

  protected readonly newDescribedBy = computed(() =>
    this.showNewError()
      ? 'account-new-password-hint account-new-password-error'
      : 'account-new-password-hint',
  );

  constructor() {
    let previousTick = 0;
    effect(() => {
      const tick = this.resetTick();
      if (tick !== previousTick) {
        previousTick = tick;
        this.currentPassword.set('');
        this.newPassword.set('');
        this.currentTouched.set(false);
        this.currentCommitted.set(false);
        this.newTouched.set(false);
        this.newCommitted.set(false);
        this.revealCurrent.set(false);
        this.revealNew.set(false);
        this.liveAnnouncement.set('');
      }
    });
  }

  protected toggleRevealCurrent(): void {
    this.revealCurrent.update((v) => !v);
  }

  protected toggleRevealNew(): void {
    this.revealNew.update((v) => !v);
  }

  protected onCurrentInput(event: Event): void {
    this.currentTouched.set(true);
    this.currentPassword.set((event.target as HTMLInputElement).value);
    if (!this.currentErrorMessage()) {
      this.liveAnnouncement.set('');
    }
  }

  protected onCurrentBlur(): void {
    if (!this.currentTouched()) return;
    this.currentCommitted.set(true);
    const msg = this.currentErrorMessage();
    if (msg) {
      this.liveAnnouncement.set(`Contraseña actual: ${msg}`);
    }
  }

  protected onNewInput(event: Event): void {
    this.newTouched.set(true);
    this.newPassword.set((event.target as HTMLInputElement).value);
    if (!this.newErrorMessage()) {
      this.liveAnnouncement.set('');
    }
  }

  protected onNewBlur(): void {
    if (!this.newTouched()) return;
    this.newCommitted.set(true);
    const msg = this.newErrorMessage();
    if (msg) {
      this.liveAnnouncement.set(`Nueva contraseña: ${msg}`);
    }
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.currentTouched.set(true);
    this.currentCommitted.set(true);
    this.newTouched.set(true);
    this.newCommitted.set(true);

    if (this.currentErrorMessage()) {
      this.currentInputRef()?.nativeElement.focus();
      return;
    }
    if (this.newErrorMessage()) {
      this.newInputRef()?.nativeElement.focus();
      return;
    }

    this.passwordChangeRequested.emit({
      currentPassword: this.currentPassword(),
      newPassword: this.newPassword(),
    });
  }
}
