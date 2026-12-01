import { Injectable, signal } from '@angular/core';

export interface TripPeek {
  readonly tripId: string;
  /** Lo que se pulsó; la tarjeta crece desde ahí y vuelve al cerrar. */
  readonly origin: HTMLElement | null;
}

/** Abre un viaje en su tarjeta desde cualquier pantalla, sin cambiar de ruta. */
@Injectable({ providedIn: 'root' })
export class TripPeekService {
  private readonly current = signal<TripPeek | null>(null);
  readonly opened = this.current.asReadonly();

  /** Un clic normal abre la tarjeta; con Ctrl, Shift o el botón central sigue siendo enlace. */
  openFromClick(event: MouseEvent, tripId: string): void {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    this.current.set({ tripId, origin: event.currentTarget as HTMLElement | null });
  }

  close(): void {
    this.current.set(null);
  }
}
