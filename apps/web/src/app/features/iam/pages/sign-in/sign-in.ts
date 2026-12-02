import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { WorkspaceTransition } from '@core/loading/workspace-transition';
import { AccessAlternatives } from '@shared/access/access-alternatives/access-alternatives';
import { AccessLayout } from '@shared/access/access-layout/access-layout';
import { AutoFocus } from '@shared/forms/autofocus';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { AccessStore } from '../../state/access.store';
import { revealErrors, showError } from '@shared/forms/field-errors';

/** Avisos que otras pantallas del acceso dejan al volver al ingreso. */
const NOTICES: Readonly<Record<string, string>> = {
  verified: 'Tu empresa quedó activa. Ya puedes iniciar sesión.',
  password: 'Tu contraseña quedó lista. Ya puedes iniciar sesión.',
  invitation: 'Tu cuenta quedó activa. Ya puedes iniciar sesión.',
};

/** Ingreso del lienzo: correo y contraseña en una sola pantalla, junto a las otras formas de entrar. */
@Component({
  selector: 'app-sign-in',
  providers: [AccessStore],
  imports: [AutoFocus, ReactiveFormsModule, RouterLink, AccessAlternatives, AccessLayout, UiButton],
  templateUrl: './sign-in.html',
  styleUrl: './sign-in.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SignIn {
  private readonly store = inject(AccessStore);
  private readonly transition = inject(WorkspaceTransition);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly query = inject(ActivatedRoute).snapshot.queryParamMap;

  protected readonly form = this.fb.group({
    email: this.fb.control(this.query.get('email') ?? '', [Validators.required, Validators.email]),
    password: this.fb.control('', [Validators.required]),
  });

  protected readonly showPassword = signal(false);
  protected readonly loading = this.store.request.pending;
  protected readonly errorMessage = this.store.request.error;
  protected readonly notice = signal<string | null>(
    NOTICES[this.query.get('notice') ?? ''] ?? null,
  );

  protected togglePassword(): void {
    this.showPassword.update((shown) => !shown);
  }

  protected submit(): void {
    if (this.form.invalid) {
      revealErrors(this.form);
      return;
    }
    this.notice.set(null);
    this.store.signIn(this.form.getRawValue(), () => {
      void this.transition.enter('/home');
    });
  }

  protected isInvalid(field: 'email' | 'password'): boolean {
    return showError(this.form.controls[field]);
  }
}
