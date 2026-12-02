// Medidas y lugar de la tarjeta (Arcadia).
export function rightPanelWidth(viewport: number, density: number, maxWidth: number) {
  return Math.min(viewport, maxWidth * density, Math.max(440 * density, viewport * 0.42));
}
export function washOrigin(
  source: {
    left: number;
    top: number;
    width: number;
    height: number;
  },
  destination: {
    left: number;
    top: number;
    width: number;
    height: number;
  },
): string {
  const percent = (point: number, start: number, size: number) =>
    size > 0 ? Math.max(0, Math.min(100, ((point - start) / size) * 100)) : 50;
  return `${percent(source.left + source.width / 2, destination.left, destination.width).toFixed(1)}% ${percent(source.top + source.height / 2, destination.top, destination.height).toFixed(1)}%`;
}
export function densityOf(element: Element): number {
  const value = Number.parseFloat(getComputedStyle(element).getPropertyValue('--arc-density'));
  return Number.isFinite(value) && value > 0 ? value : 1;
}
export function labelDestination(
  toTitle: boolean,
  left: boolean,
  up: boolean,
  density: number,
  button: {
    w: number;
    h: number;
  },
  target: {
    w: number;
    h: number;
  },
): {
  x: number;
  y: number;
} {
  if (!toTitle) return { x: (left ? -28 : 28) * density, y: (up ? -28 : 28) * density };
  const homeX = left ? target.w - button.w / 2 : button.w / 2;
  return {
    x: 24 * density + button.w / 2 - homeX,
    y: 36 * density - (up ? target.h - button.h / 2 : button.h / 2),
  };
}
export function measureButton(trigger: HTMLElement): {
  w: number;
  h: number;
  r: number;
  press: number;
  shadow: string;
} | null {
  const style = getComputedStyle(trigger);
  const w = Number.parseFloat(style.width);
  const h = Number.parseFloat(style.height);
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
  const surface =
    trigger instanceof HTMLTableRowElement && trigger.cells[0]
      ? getComputedStyle(trigger.cells[0])
      : style;
  const raw = surface.borderTopLeftRadius;
  const radius = raw.endsWith('%')
    ? (Number.parseFloat(raw) / 100) * Math.min(w, h)
    : Number.parseFloat(raw);
  const drawn = trigger.getBoundingClientRect().width;
  return {
    w,
    h,
    r: Math.min(Number.isFinite(radius) ? radius : 0, Math.min(w, h) / 2),
    press: drawn > 0 ? Math.min(1, Math.max(0.9, drawn / w)) : 1,
    shadow: style.boxShadow || 'none',
  };
}
export function shadowTransform(at: {
  x: number;
  y: number;
  rot: number;
  scale: number;
  cx: number;
  cy: number;
  fx: number;
  fy: number;
}): string {
  return (
    `translate(${(at.x + at.cx).toFixed(2)}px, ${(at.y + at.cy).toFixed(2)}px) rotate(${at.rot.toFixed(2)}deg) scale(${at.scale.toFixed(4)}) ` +
    `translate(${(-at.cx).toFixed(2)}px, ${(-at.cy).toFixed(2)}px) scale(${at.fx.toFixed(4)}, ${at.fy.toFixed(4)})`
  );
}
export const roomHigh = (edge: number) =>
  (window.visualViewport?.height ?? window.innerHeight) - 2 * edge;
export function collectItems(body: HTMLElement): HTMLElement[] {
  return Array.from(
    body.querySelectorAll<HTMLElement>('[data-morph-item], [data-morph-group]'),
  ).filter((el) => el.matches('[data-morph-item]') || !el.querySelector('[data-morph-item]'));
}
export const whole = (value: number) =>
  (Math.round(value * window.devicePixelRatio) / window.devicePixelRatio).toFixed(3);
export function pinLabel(
  label: HTMLElement,
  card: HTMLElement,
  right: boolean,
  bottom: boolean,
): void {
  const edge = getComputedStyle(card);
  label.style[right ? 'right' : 'left'] =
    `-${right ? edge.borderRightWidth : edge.borderLeftWidth}`;
  label.style[bottom ? 'bottom' : 'top'] =
    `-${bottom ? edge.borderBottomWidth : edge.borderTopWidth}`;
}
export function styleWriter() {
  const written = new WeakMap<HTMLElement, Record<string, string>>();
  return (el: HTMLElement, property: string, value: string) => {
    let last = written.get(el);
    if (!last) written.set(el, (last = {}));
    if (last[property] === value) return;
    last[property] = value;
    el.style.setProperty(property, value);
  };
}
export function deviceSnap(card: HTMLElement): [number, number] {
  const ratio = window.devicePixelRatio || 1;
  const { left, top } = card.getBoundingClientRect();
  return [Math.round(left * ratio) / ratio - left, Math.round(top * ratio) / ratio - top];
}
