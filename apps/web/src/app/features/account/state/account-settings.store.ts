import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '@core/feedback/toast.service';
import { problemMessage } from '@core/http/problem-message';
import { Subscription } from 'rxjs';
import { AccountApi } from '../data-access/account-api';
import {
  AccountUserProfile,
  ChangePasswordRequest,
  CompanyProfile,
  UpdateCompanyProfileRequest,
} from '../models/account.models';

/** Estado de ajustes de cuenta: perfil del usuario, cambio de contraseña y perfil de empresa (C7). */
@Injectable()
export class AccountSettingsStore {
  private readonly api = inject(AccountApi);
  private readonly toasts = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly profileSavingState = signal(false);
  private readonly profileErrorState = signal('');
  private readonly profileSavedState = signal('');
  private readonly updatedUserProfileState = signal<AccountUserProfile | null>(null);

  private readonly passwordSavingState = signal(false);
  private readonly passwordErrorState = signal('');
  private readonly passwordSavedState = signal('');
  private readonly passwordResetTickState = signal(0);

  private readonly companyLoadState = signal<'idle' | 'loading' | 'ready' | 'error'>('idle');
  private readonly companyLoadErrorState = signal('');
  private readonly companyState = signal<CompanyProfile | null>(null);
  private readonly companySavingState = signal(false);
  private readonly companySaveErrorState = signal('');
  private readonly companySavedState = signal('');

  private companyRequest?: Subscription;

  readonly profileSaving = this.profileSavingState.asReadonly();
  readonly profileError = this.profileErrorState.asReadonly();
  readonly profileSaved = this.profileSavedState.asReadonly();
  readonly updatedUserProfile = this.updatedUserProfileState.asReadonly();

  readonly passwordSaving = this.passwordSavingState.asReadonly();
  readonly passwordError = this.passwordErrorState.asReadonly();
  readonly passwordSaved = this.passwordSavedState.asReadonly();
  readonly passwordResetTick = this.passwordResetTickState.asReadonly();

  readonly companyLoad = this.companyLoadState.asReadonly();
  readonly companyLoadError = this.companyLoadErrorState.asReadonly();
  readonly company = this.companyState.asReadonly();
  readonly companySaving = this.companySavingState.asReadonly();
  readonly companySaveError = this.companySaveErrorState.asReadonly();
  readonly companySaved = this.companySavedState.asReadonly();

  constructor() {
    this.destroyRef.onDestroy(() => this.companyRequest?.unsubscribe());
  }

  /** Consulta GET /api/v1/tenants/current una vez al abrir Empresa o al reintentar. */
  ensureCompanyLoaded(): void {
    if (this.companyLoadState() === 'loading' || this.companyLoadState() === 'ready') {
      return;
    }
    this.reloadCompany();
  }

  reloadCompany(): void {
    this.companyRequest?.unsubscribe();
    this.companyLoadState.set('loading');
    this.companyLoadErrorState.set('');
    this.companySaveErrorState.set('');

    this.companyRequest = this.api
      .getCurrentCompany()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (company) => {
          this.companyState.set(company);
          this.companyLoadState.set('ready');
        },
        error: (err) => {
          this.companyLoadErrorState.set(
            problemMessage(err, 'No fue posible consultar los datos de la empresa.'),
          );
          this.companyLoadState.set('error');
        },
      });
  }

  saveProfile(fullName: string, onSaved?: (profile: AccountUserProfile) => void): void {
    if (this.profileSavingState()) return;
    this.profileSavingState.set(true);
    this.profileErrorState.set('');
    this.profileSavedState.set('');

    this.api
      .updateProfile({ fullName: fullName.trim() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.profileSavingState.set(false);
          this.updatedUserProfileState.set(updated);
          this.profileSavedState.set('Tu nombre visible se actualizó correctamente.');
          this.toasts.show('Perfil actualizado.');
          onSaved?.(updated);
        },
        error: (err) => {
          this.profileSavingState.set(false);
          const msg = problemMessage(err, 'No fue posible actualizar tu perfil.');
          this.profileErrorState.set(msg);
          this.toasts.show(msg, 'danger');
        },
      });
  }

  changePassword(payload: ChangePasswordRequest): void {
    if (this.passwordSavingState()) return;
    this.passwordSavingState.set(true);
    this.passwordErrorState.set('');
    this.passwordSavedState.set('');

    this.api
      .changePassword(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.passwordSavingState.set(false);
          this.passwordSavedState.set('Tu contraseña se actualizó correctamente.');
          this.passwordResetTickState.update((n) => n + 1);
          this.toasts.show('Contraseña actualizada.');
        },
        error: (err) => {
          this.passwordSavingState.set(false);
          const msg = problemMessage(err, 'No fue posible actualizar la contraseña.');
          this.passwordErrorState.set(msg);
          this.toasts.show(msg, 'danger');
        },
      });
  }

  saveCompany(
    payload: UpdateCompanyProfileRequest,
    onSaved?: (company: CompanyProfile) => void,
  ): void {
    if (this.companySavingState()) return;
    this.companySavingState.set(true);
    this.companySaveErrorState.set('');
    this.companySavedState.set('');

    this.api
      .updateCurrentCompany(payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.companySavingState.set(false);
          this.companyState.set(updated);
          this.companySavedState.set('Los datos de la empresa se guardaron correctamente.');
          this.toasts.show('Empresa actualizada.');
          onSaved?.(updated);
        },
        error: (err) => {
          this.companySavingState.set(false);
          const msg = problemMessage(err, 'No fue posible guardar los datos de la empresa.');
          this.companySaveErrorState.set(msg);
          this.toasts.show(msg, 'danger');
        },
      });
  }
}
