import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DemoModeService } from '@core/config/demo-mode.service';
import { AccessAlternatives } from '@shared/access/access-alternatives/access-alternatives';
import { AccessLayout } from '@shared/access/access-layout/access-layout';
import { BrandIcon } from '@shared/brand/brand-mark/brand-icon';
import { AutoFocus } from '@shared/forms/autofocus';
import { revealErrors, showError } from '@shared/forms/field-errors';
import { DemoMailNotice } from '@shared/ui/demo-mail-notice/demo-mail-notice';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { PASSWORD_VALIDATORS } from '../../forms/password-validators';
import { AccessStore } from '../../state/access.store';

type RegisterStep = 'options' | 'form' | 'sent';

/** Registro de la empresa (US08) como el lienzo: forma de registro y después un solo formulario. */
@Component({
  selector: 'app-register',
  providers: [AccessStore],
  imports: [
    AccessAlternatives,
    AccessLayout,
    AutoFocus,
    BrandIcon,
    DemoMailNotice,
    ReactiveFormsModule,
    RouterLink,
    UiButton,
  ],
  templateUrl: './register.html',
  styleUrl: './register.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Register {
  protected readonly demoMode = inject(DemoModeService);
  private readonly store = inject(AccessStore);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly form = this.fb.group({
    ruc: this.fb.control('', [Validators.required, Validators.pattern(/^\d{11}$/)]),
    tradeName: this.fb.control('', [Validators.required, Validators.maxLength(120)]),
    firstName: this.fb.control('', [Validators.required, Validators.maxLength(70)]),
    lastName: this.fb.control('', [Validators.required, Validators.maxLength(79)]),
    administratorEmail: this.fb.control('', [
      Validators.required,
      Validators.email,
      Validators.maxLength(150),
    ]),
    password: this.fb.control('', PASSWORD_VALIDATORS),
  });

  protected readonly step = signal<RegisterStep>('options');
  protected readonly showPassword = signal(false);
  protected readonly loading = this.store.request.pending;
  protected readonly errorMessage = this.store.request.error;

  protected goToForm(): void {
    this.step.set('form');
  }

  protected backToOptions(): void {
    if (this.loading()) return;
    this.store.request.clearError();
    this.step.set('options');
  }

  protected togglePassword(): void {
    this.showPassword.update((shown) => !shown);
  }

  protected isInvalid(name: keyof typeof this.form.controls): boolean {
    return showError(this.form.controls[name]);
  }

  protected submit(): void {
    if (this.loading()) return;
    if (this.form.invalid) {
      revealErrors(this.form);
      return;
    }
    const value = this.form.getRawValue();
    // El backend guarda un solo nombre completo; nombre y apellidos se unen con un espacio.
    this.store.register(
      {
        tradeName: value.tradeName.trim(),
        ruc: value.ruc,
        administratorFullName: `${value.firstName.trim()} ${value.lastName.trim()}`,
        administratorEmail: value.administratorEmail.trim(),
        password: value.password,
      },
      () => this.step.set('sent'),
    );
  }
}
