import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BrandMark } from '../../brand/brand-mark/brand-mark';

/** Marco común del acceso, como el lienzo: logo o "Atrás" a la izquierda y el otro acceso a la derecha. */
@Component({
  selector: 'app-access-layout',
  imports: [BrandMark, RouterLink],
  templateUrl: './access-layout.html',
  styleUrl: './access-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessLayout {
  /** Con ruta, la esquina izquierda muestra "Atrás" en lugar del logo. */
  readonly backPath = input<string | null>(null);
  /** "Atrás" dentro de la misma página (por ejemplo, del formulario a las opciones). */
  readonly backButton = input(false);
  readonly linkLabel = input<string | null>(null);
  readonly linkPath = input<string | null>(null);
  /** top: el contenido empieza arriba, para formularios largos. */
  readonly align = input<'center' | 'top'>('center');
  readonly back = output<void>();
}
