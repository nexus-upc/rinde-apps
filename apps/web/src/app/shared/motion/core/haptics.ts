// Vibración breve en los dispositivos que la tienen (Arcadia).
import { reducedMotion } from './tokens';
const patterns = {
  light: 8,
  tick: 4,
  success: [10, 50, 16],
  warning: [18, 40, 18],
} as const;
export type Haptic = keyof typeof patterns;
export function haptic(kind: Haptic): void {
  if (
    reducedMotion() ||
    typeof navigator === 'undefined' ||
    typeof navigator.vibrate !== 'function'
  )
    return;
  try {
    navigator.vibrate(patterns[kind] as number | number[]);
  } catch {}
}
