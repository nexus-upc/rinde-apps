import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StatusBadge } from '@shared/ui/status-badge/status-badge';
import { UiButton } from '@shared/ui/ui-button/ui-button';
import { OnboardingProgress } from '../../models/home.models';

/** Lista guiada de primeros pasos para empresas sin flota, conductores o viajes completos. */
@Component({
  selector: 'app-onboarding-checklist',
  imports: [RouterLink, StatusBadge, UiButton],
  templateUrl: './onboarding-checklist.html',
  styleUrl: './onboarding-checklist.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OnboardingChecklist {
  readonly steps = input.required<OnboardingProgress>();

  protected vehicleSummary(): string {
    const { firstPlate, vehicleCount } = this.steps();
    if (!firstPlate) return 'Registra al menos un vehículo en tu flota.';
    return vehicleCount === 1
      ? `Unidad ${firstPlate} activa en la flota.`
      : `${vehicleCount} unidades activas en la flota.`;
  }

  protected driverSummary(): string {
    const { firstDriver, driverCount } = this.steps();
    if (!firstDriver) return 'Registra al menos un conductor habilitado.';
    return driverCount === 1
      ? `${firstDriver} registrado en tu flota.`
      : `${driverCount} conductores registrados en tu flota.`;
  }
}
