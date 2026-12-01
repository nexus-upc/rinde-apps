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
import { StatePanel } from '@shared/ui/state-panel/state-panel';
import { StatusBadge, StatusBadgeTone } from '@shared/ui/status-badge/status-badge';
import {
  COMPANY_STATUS_LABELS,
  CompanyProfile,
  CompanyProfileStatus,
  UpdateCompanyProfileRequest,
} from '../../models/account.models';

/** Consulta y edición del perfil de la empresa actual dentro de ajustes (S4-28, C7). */
@Component({
  selector: 'app-company-profile-section',
  imports: [StatusBadge, StatePanel],
  template: `<section class="account-section" aria-labelledby="account-company-title">
    <div class="account-section__head-row">
      <div class="account-section__head">
        <h3 id="account-company-title" class="account-section__title">Datos de la empresa</h3>
        <p class="account-section__note">
          @if (canEdit()) {
            Solo el rol Administrador puede editar razón social, teléfono y dirección.
          } @else {
            Consulta los datos registrados de tu empresa. Solo el rol Administrador puede editarlos.
          }
        </p>
      </div>
      @if (company(); as current) {
        <app-status-badge [tone]="statusTone(current.status)" [label]="statusLabel(current.status)" />
      }
    </div>

    <div class="visually-hidden" aria-live="polite">{{ liveAnnouncement() }}</div>

    @if (loadState() === 'loading') {
      <div class="company-loading" role="status" aria-live="polite">
        <div class="company-loading__skeleton" aria-hidden="true">
          <span class="company-loading__bar company-loading__bar--wide"></span>
          <span class="company-loading__bar"></span>
          <span class="company-loading__bar company-loading__bar--short"></span>
        </div>
        <strong>Cargando perfil y empresa</strong>
        <p>Obteniendo los datos actuales de tu cuenta.</p>
      </div>
    } @else if (loadState() === 'error') {
      <app-state-panel
        title="No pudimos cargar los datos de la empresa"
        [message]="loadError()"
        actionLabel="Intentar de nuevo"
        [error]="true"
        (action)="retryRequested.emit()"
      >
        !
      </app-state-panel>
    } @else if (company(); as current) {
      @if (!current.phone && !current.address && !hasDraftContact()) {
        <div class="company-empty" role="status">
          <div class="company-empty__copy">
            <strong>Sin datos de contacto</strong>
            <p>
              @if (canEdit()) {
                Tu empresa aún no registra teléfono ni dirección. Completa esos campos abajo para
                mantenerlos disponibles al equipo.
              } @else {
                Tu empresa aún no registra teléfono ni dirección de contacto.
              }
            </p>
          </div>
          @if (canEdit()) {
            <button
              class="ui-button ui-button--secondary"
              type="button"
              (click)="focusPhoneInput()"
            >
              Completar datos
            </button>
          }
        </div>
      }

      <form
        class="account-form"
        aria-labelledby="account-company-title"
        novalidate
        (submit)="onSubmit($event)"
      >
        <div class="field">
          <label class="field__label" for="company-trade-name">Razón social</label>
          <span id="company-trade-name-hint" class="field__hint">Entre 1 y 120 caracteres.</span>
          <input
            #tradeNameInput
            id="company-trade-name"
            name="tradeName"
            class="field__input"
            [class.field__input--invalid]="showTradeNameError()"
            type="text"
            autocomplete="organization"
            required
            maxlength="120"
            [disabled]="!canEdit()"
            [value]="tradeName()"
            [attr.aria-invalid]="showTradeNameError() ? 'true' : 'false'"
            [attr.aria-describedby]="tradeNameDescribedBy()"
            (input)="onTradeNameInput($event)"
            (blur)="onTradeNameBlur()"
          />
          @if (showTradeNameError()) {
            <span id="company-trade-name-error" class="field__error">
              {{ tradeNameErrorMessage() }}
            </span>
          }
        </div>

        <div class="field">
          <label class="field__label" for="company-ruc">RUC (no editable)</label>
          <input
            id="company-ruc"
            name="ruc"
            class="field__input company-ruc"
            type="text"
            [value]="current.ruc"
            disabled
          />
        </div>

        <div class="company-two-col">
          <div class="field">
            <label class="field__label" for="company-phone">Teléfono</label>
            <input
              #phoneInput
              id="company-phone"
              name="phone"
              class="field__input"
              type="tel"
              autocomplete="tel"
              maxlength="30"
              placeholder="Ej. +51 1 445 8899"
              [disabled]="!canEdit()"
              [value]="phone()"
              aria-invalid="false"
              (input)="onPhoneInput($event)"
            />
          </div>

          <div class="field">
            <label class="field__label" for="company-address">Dirección</label>
            <input
              id="company-address"
              name="address"
              class="field__input"
              type="text"
              autocomplete="street-address"
              maxlength="200"
              placeholder="Ej. Av. Argentina 2450, Lima"
              [disabled]="!canEdit()"
              [value]="address()"
              aria-invalid="false"
              (input)="onAddressInput($event)"
            />
          </div>
        </div>

        @if (saveError()) {
          <div class="form-alert" role="alert">{{ saveError() }}</div>
        }
        @if (savedMessage()) {
          <div class="form-notice" role="status">{{ savedMessage() }}</div>
        }

        @if (canEdit()) {
          <div class="account-form__actions">
            <button class="ui-button ui-button--primary" type="submit" [disabled]="saving()">
              {{ saving() ? 'Guardando...' : 'Guardar empresa' }}
            </button>
          </div>
        }
      </form>
    }
  </section>`,
  styles: `
    .account-section {
      display: grid;
      gap: 20px;
    }

    .account-section__head-row {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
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

    .company-two-col {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 16px;
    }

    .company-ruc {
      font-family: var(--arc-font-mono);
      font-variant-numeric: tabular-nums;
    }

    .company-empty {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
      border: 1px solid var(--arc-border);
      border-radius: var(--arc-radius-row);
      background: var(--arc-surface-soft);
    }

    .company-empty__copy {
      display: grid;
      gap: 4px;
      max-width: 440px;

      strong {
        font-size: 14px;
        font-weight: 600;
        color: var(--arc-ink);
      }

      p {
        margin: 0;
        font-size: 13px;
        line-height: 18px;
        color: var(--arc-muted);
      }
    }

    .company-loading {
      display: grid;
      justify-items: center;
      gap: 10px;
      padding: 28px 20px;
      border-radius: var(--arc-radius-row);
      background: var(--arc-surface-soft);
      text-align: center;

      strong {
        font-size: 15px;
        font-weight: 600;
      }

      p {
        margin: 0;
        color: var(--arc-muted);
        font-size: 13px;
      }
    }

    .company-loading__skeleton {
      display: grid;
      gap: 8px;
      width: min(240px, 100%);
    }

    .company-loading__bar {
      display: block;
      height: 10px;
      border-radius: var(--arc-radius-pill);
      background: var(--arc-border);

      &--wide {
        width: 100%;
      }

      &--short {
        width: 65%;
        justify-self: center;
      }
    }

    .account-form__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
    }

    @media (max-width: 640px) {
      .company-two-col {
        grid-template-columns: minmax(0, 1fr);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompanyProfileSection {
  readonly canEdit = input(false);
  readonly company = input<CompanyProfile | null>(null);
  readonly loadState = input<'idle' | 'loading' | 'ready' | 'error'>('idle');
  readonly loadError = input('');
  readonly saving = input(false);
  readonly saveError = input('');
  readonly savedMessage = input('');

  readonly saveRequested = output<UpdateCompanyProfileRequest>();
  readonly retryRequested = output<void>();

  private readonly tradeNameInputRef = viewChild<ElementRef<HTMLInputElement>>('tradeNameInput');
  private readonly phoneInputRef = viewChild<ElementRef<HTMLInputElement>>('phoneInput');

  protected readonly tradeName = signal('');
  protected readonly phone = signal('');
  protected readonly address = signal('');

  private readonly tradeNameTouched = signal(false);
  private readonly tradeNameCommitted = signal(false);
  protected readonly liveAnnouncement = signal('');

  protected readonly hasDraftContact = computed(() =>
    Boolean(this.phone().trim() || this.address().trim()),
  );

  protected readonly tradeNameErrorMessage = computed(() => {
    const trimmed = this.tradeName().trim();
    if (!trimmed) {
      return 'Ingresa la razón social de la empresa.';
    }
    if (trimmed.length > 120) {
      return 'La razón social no puede superar los 120 caracteres.';
    }
    return '';
  });

  protected readonly showTradeNameError = computed(
    () => this.tradeNameCommitted() && Boolean(this.tradeNameErrorMessage()),
  );

  protected readonly tradeNameDescribedBy = computed(() =>
    this.showTradeNameError()
      ? 'company-trade-name-hint company-trade-name-error'
      : 'company-trade-name-hint',
  );

  constructor() {
    let syncedCompany: CompanyProfile | null = null;
    effect(() => {
      const current = this.company();
      if (current && current !== syncedCompany) {
        syncedCompany = current;
        this.tradeName.set(current.tradeName);
        this.phone.set(current.phone ?? '');
        this.address.set(current.address ?? '');
        this.tradeNameTouched.set(false);
        this.tradeNameCommitted.set(false);
        this.liveAnnouncement.set('');
      }
    });
  }

  protected statusLabel(status: CompanyProfileStatus): string {
    return COMPANY_STATUS_LABELS[status] ?? 'Activa';
  }

  protected statusTone(status: CompanyProfileStatus): StatusBadgeTone {
    switch (status) {
      case 'ACTIVE':
        return 'success';
      case 'PENDING_VERIFICATION':
        return 'wait';
      case 'RESTRICTED':
      case 'SUSPENDED':
      default:
        return 'danger';
    }
  }

  protected focusPhoneInput(): void {
    this.phoneInputRef()?.nativeElement.focus();
  }

  protected onTradeNameInput(event: Event): void {
    this.tradeNameTouched.set(true);
    this.tradeName.set((event.target as HTMLInputElement).value);
    if (!this.tradeNameErrorMessage()) {
      this.liveAnnouncement.set('');
    }
  }

  protected onTradeNameBlur(): void {
    if (!this.tradeNameTouched()) return;
    this.tradeNameCommitted.set(true);
    const msg = this.tradeNameErrorMessage();
    if (msg) {
      this.liveAnnouncement.set(`Razón social: ${msg}`);
    }
  }

  protected onPhoneInput(event: Event): void {
    this.phone.set((event.target as HTMLInputElement).value);
  }

  protected onAddressInput(event: Event): void {
    this.address.set((event.target as HTMLInputElement).value);
  }

  protected onSubmit(event: Event): void {
    event.preventDefault();
    if (!this.canEdit()) return;
    this.tradeNameTouched.set(true);
    this.tradeNameCommitted.set(true);
    if (this.tradeNameErrorMessage()) {
      this.tradeNameInputRef()?.nativeElement.focus();
      return;
    }

    this.saveRequested.emit({
      tradeName: this.tradeName().trim(),
      phone: this.phone().trim(),
      address: this.address().trim(),
    });
  }
}
