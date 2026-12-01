// Ensayo previo de la tarjeta para el primer cuadro (Arcadia).
import { reducedMotion } from '../core/tokens';
import { createMorph, type MorphElements, type MorphOptions } from './morph';
import { createWarmupQueue } from './warmupQueue';
const frame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const queue = createWarmupQueue({
  frame,
  available: () => document.visibilityState === 'visible',
  reduced: reducedMotion,
});
const registered = new Set<{
  key: string | (() => string);
  prepare: (controller: AbortController) => Promise<boolean>;
  priority: number;
}>();
const keyOf = (key: string | (() => string)) => (typeof key === 'function' ? key() : key);
let enabled = true;
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', queue.resume);
export function interruptMorphWarmup(): void {
  queue.interrupt();
}
export function scheduleMorphWarmup(
  key: string | (() => string),
  prepare: (controller: AbortController) => Promise<boolean>,
  priority = 0,
): () => void {
  const registration = { key, prepare, priority };
  registered.add(registration);
  if (enabled) queue.schedule(keyOf(key), prepare, priority);
  return () => registered.delete(registration);
}
export function resetMorphWarmup(resume = false) {
  enabled = resume;
  queue.reset();
  if (resume)
    for (const job of registered) queue.schedule(keyOf(job.key), job.prepare, job.priority);
}
export const waitForMorphWarmup = (signal: AbortSignal) => queue.whenIdle(signal);
export async function rehearseMorph(
  elements: MorphElements,
  options: MorphOptions,
  signal: AbortSignal,
): Promise<boolean> {
  const morph = createMorph({
    ...options,
    preparing: true,
    onDismiss: () => {},
    onClosed: () => {},
    onHome: undefined,
    onReveal: undefined,
  });
  const destroy = () => morph.destroy();
  signal.addEventListener('abort', destroy, { once: true });
  performance.mark('morph-warmup-start');
  try {
    if (signal.aborted) return false;
    morph.open(elements);
    for (const phase of ['open', 'close'] as const) {
      if (phase === 'close') morph.close();
      const samples =
        phase === 'open'
          ? [...Array<number>(24).fill(1 / 60), 0.9]
          : Array<number>(90).fill(1 / 60);
      for (const seconds of samples) {
        if (signal.aborted || reducedMotion() || document.visibilityState !== 'visible')
          return false;
        morph.step(seconds);
        await frame();
        if (phase === 'close' && morph.closed) break;
      }
    }
    return true;
  } finally {
    signal.removeEventListener('abort', destroy);
    morph.destroy();
    performance.measure('morph-warmup', 'morph-warmup-start');
  }
}
