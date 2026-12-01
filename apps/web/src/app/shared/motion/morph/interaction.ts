// Gestos sobre la tarjeta abierta (Arcadia).
import { createDrag, type DragRelease } from '../core/gesture';
import { curve, ease, type Motion } from '../core/engine';
import { haptic } from '../core/haptics';
import { reducedMotion } from '../core/tokens';
import {
  canDragMorph,
  dismissDistance,
  dragPosition,
  dragScale,
  dragVelocity,
  sheetPosition,
  sheetVelocity,
  shouldDismiss,
} from './drag';
import { morphSprings, thrown } from './springs';
interface Pose {
  dx: number;
  dy: number;
  ds: number;
  rot: number;
  co: number;
  sc: number;
}
interface Interaction {
  active: () => boolean;
  sheet: () => boolean;
  size: () => {
    w: number;
    h: number;
  };
  read: () => Pose;
  hold: () => void;
  write: (next: Partial<Pose>, motion: Motion | null) => void;
  dismiss: (velocity: { vx: number; vy: number }) => void;
}
export function createMorphDrag(card: HTMLElement, options: Interaction) {
  let caught: Pose,
    armed = false;
  const boundary = () => {
    const { w, h } = options.size();
    return options.sheet() ? Math.min(150, h / 3) : dismissDistance(w, h);
  };
  const fade = ease(0.12, curve.out);
  const recover = (vx = 0, vy = 0) => {
    if (reducedMotion()) {
      options.write({ dx: 0, dy: 0, ds: 1, rot: 0, co: 1, sc: 1 }, null);
      return;
    }
    options.write({ dx: 0 }, thrown(morphSprings.home, vx));
    options.write({ dy: 0 }, thrown(morphSprings.home, vy));
    options.write({ ds: 1 }, morphSprings.pop);
    options.write({ rot: 0 }, morphSprings.tilt);
    options.write({ co: 1, sc: 1 }, fade);
  };
  const position = (dx: number, dy: number) =>
    options.sheet()
      ? { x: 0, y: sheetPosition(caught.dy, dy) }
      : { x: dragPosition(caught.dx, dx, boundary()), y: dragPosition(caught.dy, dy, boundary()) };
  const velocity = (dx: number, dy: number, vx: number, vy: number) =>
    options.sheet()
      ? { vx: 0, vy: sheetVelocity(caught.dy, dy, vy) }
      : {
          vx: dragVelocity(caught.dx, dx, vx, boundary()),
          vy: dragVelocity(caught.dy, dy, vy, boundary()),
        };
  return createDrag(card, {
    canStart: (event) => options.active() && canDragMorph(event, options.sheet()),
    onGrab: () => {
      options.hold();
      caught = { ...options.read() };
      armed = false;
    },
    onCancel: () => recover(),
    onMove: ({ dx, dy, distance, vx, vy }) => {
      const { x, y } = position(dx, dy),
        speed = velocity(dx, dy, vx, vy);
      const outward = (x * speed.vx + y * speed.vy) / Math.max(1, Math.hypot(x, y));
      const now = Math.hypot(x, y) >= boundary() && outward >= -40 && (!options.sheet() || y > 0);
      if (now !== armed) {
        armed = now;
        haptic('tick');
      }
      if (reducedMotion()) return;
      if (options.sheet()) {
        options.write(
          {
            dx: 0,
            dy: y,
            sc: 1 - 0.7 * Math.min(1, Math.max(0, y) / Math.max(1, options.size().h)),
          },
          null,
        );
      } else {
        options.write({ dx: x, dy: y, ds: dragScale(caught.ds, distance, boundary()) }, null);
        options.write({ co: armed ? 0.82 : 1 }, fade);
        options.write(
          { rot: Math.max(-2, Math.min(2, caught.rot + speed.vx * 0.0012)) },
          morphSprings.tilt,
        );
      }
    },
    onEnd: ({ dx, dy, vx, vy }: DragRelease) => {
      const { x, y } = position(dx, dy),
        speed = velocity(dx, dy, vx, vy);
      if (
        (!options.sheet() || y > 0) &&
        shouldDismiss(x, y, speed.vx, speed.vy, boundary(), options.sheet() ? 24 : 40)
      ) {
        options.dismiss(speed);
        return;
      }
      recover(speed.vx, speed.vy);
    },
  });
}
