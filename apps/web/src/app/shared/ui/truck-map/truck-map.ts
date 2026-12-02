import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';

/** Camión que el mapa dibuja: posición, placa y si es el viaje elegido. */
export interface MapTruck {
  readonly tripId: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly label: string;
  readonly alert: boolean;
}

/** Ruta de un viaje: origen y destino como [longitud, latitud]. */
export interface MapRoute {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
}

/** Estilo claro y gratuito de OpenFreeMap, sin clave. */
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';
const PERU_CENTER: [number, number] = [-76.5, -10.2];

/** Mapa de camiones en ruta (US47) con MapLibre; lo usan el panel y la ficha del viaje. */
@Component({
  selector: 'app-truck-map',
  template: `
    <div #host class="truck-map__canvas" [class.is-ready]="ready()"></div>
    @if (failed()) {
      <p class="truck-map__fallback" role="status">
        No pudimos mostrar el mapa en este navegador. La lista de viajes sigue al día.
      </p>
    }
    <div class="truck-map__zoom">
      <button type="button" aria-label="Acercar" [disabled]="!ready()" (click)="zoom(1)">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14M12 5v14" />
        </svg>
      </button>
      <button type="button" aria-label="Alejar" [disabled]="!ready()" (click)="zoom(-1)">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M5 12h14" />
        </svg>
      </button>
    </div>
    <span class="truck-map__credit">
      <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a>
      ·
      <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener"
        >© OpenStreetMap</a
      >
    </span>
  `,
  styleUrl: './truck-map.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TruckMap {
  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  readonly trucks = input<readonly MapTruck[]>([]);
  readonly selected = input<string | null>(null);
  /** Línea de origen a destino; sin camiones, el mapa se encuadra en ella. */
  readonly route = input<MapRoute | null>(null);
  readonly pick = output<string>();

  protected readonly ready = signal(false);
  protected readonly failed = signal(false);
  private map: MapLibreMap | null = null;
  private markers: Marker[] = [];
  private markerFactory: ((element: HTMLElement) => Marker) | null = null;
  private fitted = false;

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => void this.create());
    destroyRef.onDestroy(() => this.map?.remove());
    effect(() => {
      const trucks = this.trucks();
      const selected = this.selected();
      const route = this.route();
      if (!this.ready()) return;
      this.drawRoute(route);
      this.draw(trucks, selected);
    });
  }

  protected zoom(step: number): void {
    if (!this.map) return;
    if (step > 0) this.map.zoomIn();
    else this.map.zoomOut();
  }

  private async create(): Promise<void> {
    // Sin WebGL (pruebas o navegadores antiguos) no se intenta cargar la librería.
    if (typeof WebGL2RenderingContext === 'undefined') {
      this.failed.set(true);
      return;
    }
    try {
      // MapLibre se publica como UMD: en producción llega en default y en desarrollo como módulo.
      const loaded = (await import('maplibre-gl')) as typeof import('maplibre-gl') & {
        default?: typeof import('maplibre-gl');
      };
      const maplibre = loaded.default?.Map ? loaded.default : loaded;
      this.map = new maplibre.Map({
        container: this.host().nativeElement,
        style: STYLE_URL,
        center: PERU_CENTER,
        zoom: 4.6,
        attributionControl: false,
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: false,
      });
      this.map.touchZoomRotate.disableRotation();
      this.markerFactory = (element) => new maplibre.Marker({ element, anchor: 'left' });
      this.map.once('load', () => this.ready.set(true));
      this.map.on('error', () => undefined);
    } catch {
      this.failed.set(true);
    }
  }

  private routeMarkers: Marker[] = [];

  /** Traza la ruta como línea y marca origen y destino; encuadra la ruta si no hay camiones. */
  private drawRoute(route: MapRoute | null): void {
    const map = this.map;
    if (!map || !this.markerFactory) return;
    this.routeMarkers.forEach((marker) => marker.remove());
    this.routeMarkers = [];
    if (map.getLayer('route-line')) map.removeLayer('route-line');
    if (map.getSource('route')) map.removeSource('route');
    if (!route) return;
    map.addSource('route', {
      type: 'geojson',
      data: {
        type: 'Feature',
        properties: {},
        geometry: { type: 'LineString', coordinates: [[...route.from], [...route.to]] },
      },
    });
    map.addLayer({
      id: 'route-line',
      type: 'line',
      source: 'route',
      paint: { 'line-color': '#1c1917', 'line-width': 2, 'line-dasharray': [2, 2] },
    });
    this.routeMarkers = [route.from, route.to].map((point, index) => {
      const element = document.createElement('span');
      element.className = index === 0 ? 'route-pin' : 'route-pin is-end';
      return this.markerFactory!(element).setLngLat([point[0], point[1]]).addTo(map);
    });
    if (!this.trucks().length && !this.fitted) {
      this.fitted = true;
      map.fitBounds(
        [
          [Math.min(route.from[0], route.to[0]), Math.min(route.from[1], route.to[1])],
          [Math.max(route.from[0], route.to[0]), Math.max(route.from[1], route.to[1])],
        ],
        { padding: 48, maxZoom: 8, duration: 0 },
      );
    }
  }

  private draw(trucks: readonly MapTruck[], selected: string | null): void {
    const map = this.map;
    const factory = this.markerFactory;
    if (!map || !factory) return;
    this.markers.forEach((marker) => marker.remove());
    this.markers = trucks.map((truck) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.className = 'truck-pin';
      if (truck.alert) element.classList.add('is-alert');
      if (truck.tripId === selected) element.classList.add('is-selected');
      element.setAttribute('aria-label', `${truck.label}, ver viaje`);
      const dot = document.createElement('span');
      dot.className = 'truck-pin__dot';
      const tag = document.createElement('span');
      tag.className = 'truck-pin__tag';
      tag.textContent = truck.label;
      element.append(dot, tag);
      element.addEventListener('click', () => this.pick.emit(truck.tripId));
      return factory(element).setLngLat([truck.longitude, truck.latitude]).addTo(map);
    });
    if (!this.fitted && trucks.length) {
      this.fitted = true;
      if (trucks.length === 1) {
        map.jumpTo({ center: [trucks[0]!.longitude, trucks[0]!.latitude], zoom: 8 });
      } else {
        const lngs = trucks.map((truck) => truck.longitude);
        const lats = trucks.map((truck) => truck.latitude);
        map.fitBounds(
          [
            [Math.min(...lngs), Math.min(...lats)],
            [Math.max(...lngs), Math.max(...lats)],
          ],
          { padding: { top: 80, right: 140, bottom: 240, left: 80 }, maxZoom: 9, duration: 0 },
        );
      }
    }
  }
}
