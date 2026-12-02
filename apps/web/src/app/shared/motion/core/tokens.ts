// Duraciones, curvas y preferencia de movimiento (Arcadia).
export const duration = {
  instant: 0.12,
  fast: 0.18,
  base: 0.26,
  slow: 0.4,
} as const;
export const ease = {
  out: 'power3.out',
  in: 'power2.in',
  inOut: 'power2.inOut',
  emphasis: 'expo.out',
  settle: 'back.out(1.3)',
} as const;
export const distance = { rise: 8, pop: 6, popScale: 0.97 } as const;
export type MotionMode = 'full' | 'reduced' | 'off';
const reducedQuery =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
let override: MotionMode | null = null;
export function motionMode(): MotionMode {
  return override ?? (reducedQuery?.matches ? 'reduced' : 'full');
}
export function reducedMotion(): boolean {
  return motionMode() !== 'full';
}
export function setMotionMode(mode: MotionMode | null): void {
  override = mode;
  if (typeof document === 'undefined') return;
  if (mode) document.documentElement.dataset['motion'] = mode;
  else delete document.documentElement.dataset['motion'];
}
