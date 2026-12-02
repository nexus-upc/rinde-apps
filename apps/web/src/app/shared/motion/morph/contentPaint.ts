// Pinta el contenido de la tarjeta mientras crece (Arcadia).
import { labelDestination, whole, type styleWriter } from './layout';
type Put = ReturnType<typeof styleWriter>;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
export const ITEM_DELAY = 0.06;
export const ITEM_GAP = 0.035;
export type ItemKey = 'i0' | 'i1' | 'i2' | 'i3' | 'i4' | 'i5' | 'i6' | 'i7';
export const ITEM_KEYS: ItemKey[] = ['i0', 'i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7'];
export const CLOCK_SECONDS = ITEM_DELAY + ITEM_GAP * (ITEM_KEYS.length - 1);
export const itemsAt = (value: number) =>
  Object.fromEntries(ITEM_KEYS.map((key) => [key, value])) as Record<ItemKey, number>;
export function contentFit(
  phase: 'open' | 'closing' | 'closed',
  size: {
    w: number;
    h: number;
  },
  home: {
    w: number;
  },
  target: {
    w: number;
    h: number;
  },
): number {
  if (phase !== 'closing' && target.w - home.w <= 1) return 1;
  return target.w > 0 && target.h > 0 ? Math.min(size.w / target.w, size.h / target.h) : 1;
}
interface LabelPose {
  w: number;
  h: number;
  lp: number;
  lo: number;
  ls: number;
}
interface LabelFrame {
  phase: 'open' | 'closing' | 'closed';
  toTitle?: boolean;
  reduced: boolean;
  growsLeft: boolean;
  growsUp: boolean;
  density: number;
  button: {
    w: number;
    h: number;
  };
  target: {
    w: number;
    h: number;
  };
}
export function paintLabel(label: HTMLElement, s: LabelPose, options: LabelFrame, put: Put) {
  const { phase, reduced, growsLeft, growsUp, density, button, target } = options;
  const dest = labelDestination(!!options.toTitle, growsLeft, growsUp, density, button, target);
  const along = (size: number, home: number, open: number) =>
    open - home > 1 ? clamp01((size - home) / (open - home)) : 0;
  const openH = along(s.h, button.h, target.h);
  const openW = target.w - button.w > 1 ? along(s.w, button.w, target.w) : openH;
  const early = !options.toTitle && phase !== 'open';
  const way =
    phase === 'closing' && options.toTitle
      ? 0
      : early
        ? clamp01((Math.max(openW, openH) - 0.15) / 0.85)
        : !options.toTitle && button.w > 64 * density
          ? 0
          : Math.min(s.lp, Math.max(openW, openH));
  const lx = reduced ? 0 : early ? Number(whole(dest.x * way)) : dest.x * way;
  const ly = reduced ? 0 : early ? Number(whole(dest.y * way)) : dest.y * way;
  const shown =
    reduced || phase === 'open'
      ? clamp01(s.lo)
      : clamp01(s.lo * ((0.85 - (openW + openH) / 2) / 0.5));
  put(label, 'opacity', shown.toFixed(2));
  const drifting = Math.abs(lx) > 0.05 || Math.abs(ly) > 0.05;
  put(
    label,
    'transform',
    !drifting && Math.abs(s.ls - 1) < 0.000001
      ? 'none'
      : `translate(${lx.toFixed(2)}px, ${ly.toFixed(2)}px) scale(${s.ls.toFixed(4)})`,
  );
  put(
    label,
    'filter',
    reduced || phase !== 'open' || shown > 0.98
      ? 'none'
      : `blur(${((1 - shown) * 2).toFixed(1)}px)`,
  );
}
export function paintItems(
  items: HTMLElement[],
  s: Record<ItemKey, number>,
  reduced: boolean,
  growsUp: boolean,
  put: Put,
) {
  const focus = !reduced && items.length <= 3;
  items.forEach((el, index) => {
    const progress = s[ITEM_KEYS[Math.min(index, ITEM_KEYS.length - 1)]!];
    const shown = clamp01(progress);
    const resting = reduced || progress >= 0.98;
    put(el, 'opacity', resting ? '1' : shown.toFixed(2));
    put(el, 'will-change', resting ? 'auto' : 'transform, opacity');
    put(
      el,
      'transform',
      resting
        ? 'none'
        : `translateY(${((1 - progress) * (growsUp ? -10 : 10)).toFixed(1)}px) scale(${(0.96 + 0.04 * progress).toFixed(3)})`,
    );
    put(
      el,
      'filter',
      !focus || resting || shown > 0.98 ? 'none' : `blur(${((1 - shown) * 2).toFixed(1)}px)`,
    );
  });
}
