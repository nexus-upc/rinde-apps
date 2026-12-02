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

/** Formulario de edición del perfil del usuario dentro de ajustes de cuenta (S4-28, C7). */
@Component({
  selector: 'app-account-profile-section',
  template: `<section class="account-section" aria-labelledby="account-profile-title">
    <div class="account-section__head">
      <h3 id="account-profile-title" class="account-section__title">Editar perfil</h3>
      <p class="account-section__note">Actualiza tu nombre visible en el espacio de trabajo.</p>
    </div>

    <div class="visually-hidden" aria-live="polite">{{ liveAnnouncement() }}</div>

    <form
      class="account-form"
      aria-labelledby="account-profile-title"
      novalidate
      (submit)="onSubmit($event)"
    >
      <div class="field">
        <label class="field__label" for="account-full-name">Nombre completo</label>
        <span id="account-full-name-hint" class="field__hint">Entre 1 y 150 caracteres.</span>
        <input
          #fullNameInput
          id="account-full-name"
          name="fullName"
          class="field__input"
          [class.field__input--invalid]="showFullNameError()"
          type="text"
          autocomplete="name"
          required
          maxlength="150"
          [value]="draftFullName()"
          [attr.aria-invalid]="showFullNameError() ? 'true' : 'false'"
          [attr.aria-describedby]="fullNameDescribedBy()"
          (input)="onFullNameInput($event)"
          (blur)="onFullNameBlur()"
        />
        @if (showFullNameError()) {
          <span id="account-full-name-error" class="field__error">
            {{ fullNameValidationMessage() }}
          </span>
        }
      </div>

      <div class="field">
        <label class="field__label" for="account-email">Correo de acceso (no editable)</label>
        <input
          id="account-email"
          name="email"
          class="field__input"
          type="email"
          [value]="email()"
          disabled
          aria-describedby="account-email-hint"
        />
        <span id="account-email-hint" class="field__hint">
          Para cambiar tu correo o rol, contacta a quien administra la empresa.
        </span>
      </div>

      @if (error()) {
        <div class="form-alert" role="alert">{{ error() }}</div>
      }
      @if (savedMessage()) {
        <div class="form-notice" role="status">{{ savedMessage() }}</div>
      }

      <div class="account-form__actions">
        <button class="ui-button ui-button--primary" type="submit" [disabled]="saving()">
          {{ saving() ? 'Guardando...' : 'Guardar cambios' }}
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

    .account-form__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountProfileSection {
  readonly fullName = input('');
  readonly email = input('');
  readonly saving = input(false);
  readonly error = input('');
  readonly savedMessage = input('');
  readonly saveRequested = output<string>();

  private readonly fullNameInputRef = viewChild<ElementRef<HTMLInputElement>>('fullNameInput');
  protected readonly draftFullName = signal('');
  private readonly interacted = signal(false);
  private readonly committed = signal(false);
  protected readonly liveAnnouncement = signal('');

  protected readonly fullNameValidationMessage = computed(() => {
    const trimmed = this.draftFullName().trim();
    if (!trimmed) {
      return 'Ingresa tu nombre completo.';
    }
    if (trimmed.length > 150) {
      return 'El nombre completo no puede superar los 150 caracteres.';
    }
    return '';
  });

  protected readonly showFullNameError = computed(
    () => this.committed() && Boolean(this.fullNameValidationMessage()),
  );

  protected readonly fullNameDescribedBy = computed(() =>
    this.showFullNameError()
      ? 'account-full-name-hint account-full-name-error'
      : 'account-full-name-hint',
  );

  constructor() {
    effect(() => {
      const incoming = this.fullName();
      if (!this.interacted()) {
        this.draftFullName.set(incoming);
      }
    });
  }

  protected onFullNameInput(event: Event): void {
    this.interacted.set(true);
    this.draftFullName.set((event.target as HTMLInputElement).value);
    if (!this.fullNameValidationMessage()) {
      this.liveAnnouncement.set('');
    }
  }

  protected onFullNameBlur(): void {
    if (!this.interacted()) return;
    this.committed.set(true);
    const msg = this.fullNameValidationMessage();
    if (msg) {
      this.liveAnnouncement.set(`Nombre completo: ${msg}`);
    }
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    this.interacted.set(true);
    this.committed.set(true);
    if (this.fullNameValidationMessage()) {
      this.fullNameInputRef()?.nativeElement.focus();
      return;
    }
    this.saveRequested.emit(this.draftFullName().trim());
  }
}
