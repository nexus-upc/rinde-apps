// Resortes de apertura y cierre de la tarjeta (Arcadia).
import { pace, spring, type Spring } from '../core/engine';
export const thrown = (config: Spring, speed: number): Spring =>
  speed === 0 ? config : { ...config, velocity: Math.max(-4000, Math.min(4000, speed)) };
export const sentOff = (config: Spring, distance: number): Spring =>
  thrown(config, distance * pace(config) * 0.85);
const px = { restDelta: 0.05, restSpeed: 0.5 };
const unit = { restDelta: 0.0005, restSpeed: 0.005 };
const home = { restDelta: 0.75, restSpeed: 12 };
const settled = { restDelta: 0.3, restSpeed: 6 };
export function fluid(
  response: number,
  damping: number,
  rest: {
    restDelta: number;
    restSpeed: number;
  } = px,
): Spring {
  return spring({ response, damping, ...rest });
}
export const morphSprings = {
  widen: fluid(0.42, 0.72, settled),
  heighten: fluid(0.42, 0.72, settled),
  narrow: fluid(0.42, 0.74, home),
  narrowTrip: fluid(0.42, 0.74, { restDelta: 0.1, restSpeed: 2 }),
  shortenTrip: fluid(0.32, 0.74, { restDelta: 0.1, restSpeed: 2 }),
  shorten: fluid(0.32, 0.74, home),
  fold: fluid(0.4, 1, unit),
  resize: fluid(0.32, 1),
  home: fluid(0.5, 0.6, { restDelta: 0.3, restSpeed: 3 }),
  item: fluid(0.24, 1, { restDelta: 0.01, restSpeed: 0.1 }),
  pop: fluid(0.3, 0.6, unit),
  rest: fluid(0.3, 1, unit),
  tilt: fluid(0.4, 0.7, { restDelta: 0.01, restSpeed: 0.05 }),
} as const;
