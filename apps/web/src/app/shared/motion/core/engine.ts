// Reloj y resortes del motor de movimiento (Arcadia).
export interface Spring {
  kind: 'spring';
  response: number;
  damping: number;
  restDelta: number;
  restSpeed: number;
  velocity?: number;
}
export interface Ease {
  kind: 'ease';
  seconds: number;
  curve: (t: number) => number;
}
export type Motion = Spring | Ease;
export const curve = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - t) * (1 - t),
} as const;
export function spring(options: {
  response: number;
  damping: number;
  restDelta?: number;
  restSpeed?: number;
  velocity?: number;
}): Spring {
  return { kind: 'spring', restDelta: 0.05, restSpeed: 0.5, ...options };
}
export function ease(seconds: number, shape: (t: number) => number = curve.out): Ease {
  return { kind: 'ease', seconds, curve: shape };
}
export const pace = (config: Spring) => (2 * Math.PI) / config.response;
function solve(config: Spring, x0: number, v0: number, t: number): [number, number] {
  const w = pace(config);
  const z = Math.max(0, config.damping);
  if (z < 0.9999) {
    const decay = z * w;
    const swing = w * Math.sqrt(1 - z * z);
    const b = (v0 + decay * x0) / swing;
    const e = Math.exp(-decay * t);
    const cos = Math.cos(swing * t);
    const sin = Math.sin(swing * t);
    return [e * (x0 * cos + b * sin), e * (v0 * cos - ((decay * v0 + w * w * x0) / swing) * sin)];
  }
  if (z < 1.0001) {
    const b = v0 + w * x0;
    const e = Math.exp(-w * t);
    return [(x0 + b * t) * e, (b - w * (x0 + b * t)) * e];
  }
  const root = w * Math.sqrt(z * z - 1);
  const r1 = -w * z + root;
  const r2 = -w * z - root;
  const c1 = (v0 - r2 * x0) / (r1 - r2);
  const c2 = x0 - c1;
  const e1 = Math.exp(r1 * t);
  const e2 = Math.exp(r2 * t);
  return [c1 * e1 + c2 * e2, c1 * r1 * e1 + c2 * r2 * e2];
}
interface Track {
  value: number;
  target: number;
  speed: number;
  moving: boolean;
  motion: Motion | null;
  from: number;
  launch: number;
  clock: number;
}
interface Stage {
  tracks: Map<string, Track>;
  changed: () => void;
  rested: (key: string) => void;
}
const live = new Set<Stage>();
let frame = 0;
let before = 0;
let rate = 1;
export function setTimeScale(scale: number): void {
  rate = Number.isFinite(scale) && scale > 0 ? scale : 1;
}
function advance(track: Track, dt: number): boolean {
  const motion = track.motion;
  if (!track.moving || !motion) return false;
  track.clock += dt;
  if (motion.kind === 'spring') {
    const [offset, speed] = solve(motion, track.from - track.target, track.launch, track.clock);
    track.value = track.target + offset;
    track.speed = speed;
    return Math.abs(offset) <= motion.restDelta && Math.abs(speed) <= motion.restSpeed;
  }
  const progress = motion.seconds > 0 ? Math.min(1, track.clock / motion.seconds) : 1;
  const next = track.from + (track.target - track.from) * motion.curve(progress);
  track.speed = dt > 0 ? (next - track.value) / dt : 0;
  track.value = next;
  return progress >= 1;
}
function advanceStage(stage: Stage, dt: number) {
  const done: string[] = [];
  let busy = false;
  for (const [key, track] of stage.tracks) {
    if (!track.moving) continue;
    if (advance(track, dt)) {
      track.value = track.target;
      track.speed = 0;
      track.moving = false;
      done.push(key);
    } else busy = true;
  }
  if (!busy) live.delete(stage);
  stage.changed();
  for (const key of done) stage.rested(key);
}
function tick(now: number) {
  const dt = Math.min(0.1, Math.max(0, (now - before) / 1000)) * rate;
  before = now;
  for (const stage of [...live]) advanceStage(stage, dt);
  frame = live.size > 0 ? requestAnimationFrame(tick) : 0;
}
function wake(stage: Stage) {
  live.add(stage);
  if (frame || typeof requestAnimationFrame === 'undefined') return;
  before = performance.now();
  frame = requestAnimationFrame(tick);
}
export interface StageHandle<K extends string> {
  readonly values: Record<K, number>;
  to(key: K, target: number, motion: Motion): void;
  set(key: K, value: number): void;
  moving(key: K): boolean;
  halt(): void;
  step(seconds: number): void;
}
export function createStage<K extends string>(
  initial: Record<K, number>,
  handlers: {
    onChange?: () => void;
    onRest?: (key: K) => void;
    manual?: boolean;
  } = {},
): StageHandle<K> {
  const tracks = new Map<string, Track>();
  const values = { ...initial };
  for (const key of Object.keys(initial) as K[]) {
    tracks.set(key, {
      value: initial[key],
      target: initial[key],
      speed: 0,
      moving: false,
      motion: null,
      from: initial[key],
      launch: 0,
      clock: 0,
    });
  }
  const stage: Stage = {
    tracks,
    changed: () => {
      for (const [key, track] of tracks) values[key as K] = track.value;
      handlers.onChange?.();
    },
    rested: (key) => handlers.onRest?.(key as K),
  };
  return {
    values,
    to(key, target, motion) {
      const track = tracks.get(key);
      if (!track) return;
      const kick =
        motion.kind === 'spring' && motion.velocity !== undefined ? motion.velocity : null;
      if (!track.moving && kick === null && Math.abs(track.value - target) < 1e-9) {
        track.target = target;
        return;
      }
      track.from = track.value;
      track.launch = kick ?? (track.moving ? track.speed : 0);
      track.speed = track.launch;
      track.target = target;
      track.motion = motion;
      track.clock = 0;
      track.moving = true;
      if (!handlers.manual) wake(stage);
    },
    set(key, value) {
      const track = tracks.get(key);
      if (!track) return;
      track.value = track.target = track.from = value;
      track.speed = 0;
      track.moving = false;
      values[key] = value;
      handlers.onChange?.();
    },
    moving(key) {
      return tracks.get(key)?.moving ?? false;
    },
    step(seconds) {
      if (!handlers.manual) throw new Error('Only a manual stage can be stepped');
      advanceStage(stage, Math.max(0, seconds));
    },
    halt() {
      for (const track of tracks.values()) {
        track.moving = false;
        track.speed = 0;
      }
      live.delete(stage);
    },
  };
}
