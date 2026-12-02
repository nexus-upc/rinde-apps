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
import type { GeoJSONSource, Map as MapLibreMap, Marker } from 'maplibre-gl';
import { RoadPath, loadRoadPath } from '@shared/geo/road-route';

/** Camión que el mapa dibuja: posición, placa y si es el viaje elegido. */
export interface MapTruck {
  readonly tripId: string;
  readonly latitude: number;
  readonly longitude: number;
  readonly label: string;
  readonly alert: boolean;
}

/** Ruta de un viaje: origen y destino como [longitud, latitud] y los nombres de las ciudades. */
export interface MapRoute {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  readonly origin?: string;
  readonly destination?: string;
  /** Viaje al que pertenece; con camión en el mapa, la ruta empieza en su posición. */
  readonly tripId?: string;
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
  /** Rutas de varios viajes, como las de los camiones en ruta del panel. */
  readonly routes = input<readonly MapRoute[]>([]);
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
      // En el panel solo se traza la ruta del camión elegido.
      const routes = route ? [route] : this.routes().filter((item) => item.tripId === selected);
      if (!this.ready()) return;
      void this.drawRoutes(routes, trucks);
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
  private routeDraw = 0;

  /** Traza cada ruta por carretera (o en línea recta si no está guardada) y marca sus extremos. */
  private async drawRoutes(
    routes: readonly MapRoute[],
    trucks: readonly MapTruck[],
  ): Promise<void> {
    const map = this.map;
    if (!map || !this.markerFactory) return;
    const draw = ++this.routeDraw;
    const paths = await Promise.all(
      routes.map((route) =>
        route.origin && route.destination
          ? loadRoadPath(route.origin, route.destination)
          : Promise.resolve<RoadPath | null>(null),
      ),
    );
    if (draw !== this.routeDraw || !this.map) return;
    this.routeMarkers.forEach((marker) => marker.remove());
    this.routeMarkers = [];
    const positions = routes.map((route) => {
      const truck = trucks.find((item) => item.tripId === route.tripId);
      return truck ? ([truck.longitude, truck.latitude] as const) : null;
    });
    const features = routes.map((route, index) => {
      const full = paths[index] ?? [route.from, route.to];
      const position = positions[index];
      return {
        type: 'Feature' as const,
        properties: { road: paths[index] !== null },
        geometry: {
          type: 'LineString' as const,
          coordinates: (position ? remainingPath(full, position) : full).map((point) => [
            point[0],
            point[1],
          ]),
        },
      };
    });
    const data = { type: 'FeatureCollection' as const, features };
    const source = map.getSource('routes') as GeoJSONSource | undefined;
    if (source) {
      source.setData(data);
    } else {
      map.addSource('routes', { type: 'geojson', data });
      map.addLayer({
        id: 'route-casing',
        type: 'line',
        source: 'routes',
        filter: ['==', ['get', 'road'], true],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#ffffff', 'line-width': 7 },
      });
      map.addLayer({
        id: 'route-road',
        type: 'line',
        source: 'routes',
        filter: ['==', ['get', 'road'], true],
        layout: { 'line-cap': 'round', 'line-join': 'round' },
        paint: { 'line-color': '#1d4ed8', 'line-width': 4 },
      });
      map.addLayer({
        id: 'route-line',
        type: 'line',
        source: 'routes',
        filter: ['==', ['get', 'road'], false],
        paint: { 'line-color': '#1c1917', 'line-width': 2, 'line-dasharray': [2, 2] },
      });
    }
    const ends = new Map<string, { point: readonly [number, number]; end: boolean }>();
    routes.forEach((route, index) => {
      // Con el camión en camino, el origen ya quedó atrás y solo se marca el destino.
      if (!positions[index]) ends.set(route.from.join(','), { point: route.from, end: false });
      ends.set(route.to.join(','), { point: route.to, end: true });
    });
    this.routeMarkers = [...ends.values()].map(({ point, end }) => {
      const element = document.createElement('span');
      element.className = end ? 'route-pin is-end' : 'route-pin';
      return this.markerFactory!(element).setLngLat([point[0], point[1]]).addTo(map);
    });
    if (routes.length && !this.trucks().length && !this.fitted) {
      this.fitted = true;
      const points = features.flatMap((feature) => feature.geometry.coordinates);
      const lngs = points.map((point) => point[0]!);
      const lats = points.map((point) => point[1]!);
      map.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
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

/** Tramo que falta: desde la proyección del camión sobre la ruta hasta el destino. */
export function remainingPath(path: RoadPath, position: readonly [number, number]): RoadPath {
  if (path.length < 2) return path;
  const scale = Math.cos((position[1] * Math.PI) / 180);
  let best = { distance: Infinity, segment: 0, point: path[0]! };
  for (let index = 0; index < path.length - 1; index++) {
    const a = path[index]!;
    const b = path[index + 1]!;
    const dx = (b[0] - a[0]) * scale;
    const dy = b[1] - a[1];
    const length = dx * dx + dy * dy;
    const t =
      length === 0
        ? 0
        : Math.min(
            1,
            Math.max(0, ((position[0] - a[0]) * scale * dx + (position[1] - a[1]) * dy) / length),
          );
    const point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] as const;
    const distance = ((point[0] - position[0]) * scale) ** 2 + (point[1] - position[1]) ** 2;
    if (distance < best.distance) best = { distance, segment: index, point };
  }
  return [best.point, ...path.slice(best.segment + 1)];
}
