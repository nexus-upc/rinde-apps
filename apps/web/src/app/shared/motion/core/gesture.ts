// Arrastre y lanzamiento con resistencia (Arcadia).
export function rubberBand(delta: number, reach = 900): number {
  return Math.sign(delta) * reach * (1 - 1 / (Math.abs(delta) / reach + 1));
}
export interface DragMove {
  dx: number;
  dy: number;
  distance: number;
  vx: number;
  vy: number;
}
export interface DragRelease extends DragMove {
  outward: number;
}
export interface DragOptions {
  threshold?: number;
  canStart?: (event: PointerEvent) => boolean;
  onGrab?: () => void;
  onStart?: () => void;
  onCancel?: () => void;
  onMove: (move: DragMove) => void;
  onEnd: (release: DragRelease) => void;
}
const VELOCITY_WINDOW = 100;
const REST_BEFORE_RELEASE = 80;
interface Sample {
  t: number;
  x: number;
  y: number;
}
export function createDrag(element: HTMLElement, options: DragOptions) {
  const threshold = options.threshold ?? 6;
  let active: {
    id: number;
    x: number;
    y: number;
    moved: boolean;
  } | null = null;
  let samples: Sample[] = [];
  function velocity(now: number) {
    const last = samples[samples.length - 1];
    const first = samples[0];
    if (!last || !first || now - last.t > REST_BEFORE_RELEASE || last.t - first.t < 1)
      return { vx: 0, vy: 0 };
    const seconds = (last.t - first.t) / 1000;
    return { vx: (last.x - first.x) / seconds, vy: (last.y - first.y) / seconds };
  }
  function onDown(event: PointerEvent) {
    if (active || event.button !== 0) return;
    if (options.canStart && !options.canStart(event)) return;
    active = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    samples = [];
    options.onGrab?.();
    window.addEventListener('pointermove', onMove, true);
    window.addEventListener('pointerup', onUp, true);
    window.addEventListener('pointercancel', onUp, true);
  }
  function onMove(event: PointerEvent) {
    if (!active || event.pointerId !== active.id) return;
    const dx = event.clientX - active.x;
    const dy = event.clientY - active.y;
    if (!active.moved) {
      if (Math.hypot(dx, dy) < threshold) return;
      active.moved = true;
      element.classList.add('is-dragging');
      document.documentElement.classList.add('is-morph-dragging');
      try {
        element.setPointerCapture(active.id);
      } catch {}
      (document.activeElement as HTMLElement | null)?.blur?.();
      window.getSelection()?.removeAllRanges();
      options.onStart?.();
    }
    event.preventDefault();
    const last = samples[samples.length - 1],
      previous = samples[samples.length - 2];
    if (
      last &&
      previous &&
      Math.hypot(dx - last.x, dy - last.y) >= 2 &&
      (dx - last.x) * (last.x - previous.x) + (dy - last.y) * (last.y - previous.y) < 0
    )
      samples = [last];
    samples.push({ t: event.timeStamp, x: dx, y: dy });
    while (samples.length > 2 && event.timeStamp - samples[0]!.t > VELOCITY_WINDOW) samples.shift();
    options.onMove({ dx, dy, distance: Math.hypot(dx, dy), ...velocity(event.timeStamp) });
  }
  function swallowClick(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
  }
  function stop() {
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('pointerup', onUp, true);
    window.removeEventListener('pointercancel', onUp, true);
    element.classList.remove('is-dragging');
    document.documentElement.classList.remove('is-morph-dragging');
    active = null;
  }
  function onUp(event: PointerEvent) {
    if (!active || event.pointerId !== active.id) return;
    const { moved } = active;
    const last = samples[samples.length - 1];
    stop();
    if (!moved || !last) {
      options.onCancel?.();
      return;
    }
    window.addEventListener('click', swallowClick, true);
    window.setTimeout(() => window.removeEventListener('click', swallowClick, true), 0);
    if (event.type === 'pointercancel') {
      if (options.onCancel) options.onCancel();
      else options.onEnd({ dx: 0, dy: 0, distance: 0, vx: 0, vy: 0, outward: 0 });
      return;
    }
    const { vx, vy } = velocity(event.timeStamp);
    const distance = Math.hypot(last.x, last.y);
    const outward = distance > 0 ? (vx * last.x + vy * last.y) / distance : 0;
    options.onEnd({ dx: last.x, dy: last.y, distance, vx, vy, outward });
  }
  element.addEventListener('pointerdown', onDown, true);
  return {
    cancel: stop,
    destroy() {
      stop();
      element.removeEventListener('pointerdown', onDown, true);
    },
  };
}
