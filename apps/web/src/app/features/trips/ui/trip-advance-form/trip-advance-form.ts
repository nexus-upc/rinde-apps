import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { revealErrors, showError } from '@shared/forms/field-errors';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { UiSelect, UiSelectOption } from '@shared/ui/ui-select/ui-select';
import { RegisterAdvancePayload, TripAdvanceDeliveryMethod } from '../../models/trip.models';

/** Formulario para registrar un adelanto desde el detalle del viaje (S4-15). */
@Component({
  selector: 'app-trip-advance-form',
  imports: [ReactiveFormsModule, UiButton, UiSelect],
  templateUrl: './trip-advance-form.html',
  styleUrl: './trip-advance-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TripAdvanceForm {
  readonly pending = input(false);
  readonly error = input<string | null>(null);
  readonly resetCounter = input(0);

  readonly submitted = output<RegisterAdvancePayload>();
  readonly cancelled = output<void>();

  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly deliveryMethods: readonly UiSelectOption[] = [
    { value: 'TRANSFER', label: 'Transferencia bancaria' },
    { value: 'CASH', label: 'Efectivo' },
  ];
  protected readonly currencies: readonly UiSelectOption[] = [
    { value: 'PEN', label: 'PEN (Soles)' },
    { value: 'USD', label: 'USD (Dólares)' },
  ];

  protected readonly form = this.fb.group({
    amount: this.fb.control<number | null>(null, [Validators.required, Validators.min(0.01)]),
    currency: this.fb.control('PEN', [Validators.required]),
    deliveryMethod: this.fb.control<TripAdvanceDeliveryMethod>('TRANSFER', [Validators.required]),
  });

  constructor() {
    effect(() => {
      if (this.resetCounter() > 0) {
        this.form.reset({ amount: null, currency: 'PEN', deliveryMethod: 'TRANSFER' });
      }
    });
  }

  protected submit(): void {
    if (this.pending()) return;
    if (this.form.invalid) {
      revealErrors(this.form);
      return;
    }
    const raw = this.form.getRawValue();
    this.submitted.emit({
      amount: Number(raw.amount),
      currency: raw.currency,
      deliveryMethod: raw.deliveryMethod,
    });
  }

  protected isInvalid(name: 'amount' | 'currency' | 'deliveryMethod'): boolean {
    return showError(this.form.controls[name]);
  }
}
