// Tarjeta que crece desde su botón y vuelve a él (Arcadia).
import { haptic } from '../core/haptics';
import { createStage, curve, ease, type Motion } from '../core/engine';
import { reducedMotion } from '../core/tokens';
import { focusOnEntry } from './focus';
import { createResizeRefit } from './resizeRefit';
import { createMorphDrag } from './interaction';
import {
  collectItems,
  densityOf,
  deviceSnap,
  measureButton,
  pinLabel,
  roomHigh,
  rightPanelWidth,
  shadowTransform,
  styleWriter,
  washOrigin,
  whole,
} from './layout';
import {
  ITEM_DELAY,
  ITEM_GAP,
  ITEM_KEYS,
  CLOCK_SECONDS,
  itemsAt,
  contentFit,
  paintLabel,
  paintItems,
} from './contentPaint';
import { fluid, morphSprings, sentOff, thrown } from './springs';
import { washClip, washFrame } from './wash';
import {
  layoutReading,
  measureReading,
  paintReading,
  readerMotion,
  readingHeight,
} from './reading';
export { fluid, morphSprings };
import type { MorphOptions, MorphElements } from './types';
export type { MorphAnchor, MorphElements, MorphOptions } from './types';
const GEOMETRY = ['w', 'h', 'sx', 'sy', 'dx', 'dy'] as const;
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const fadeTo = (seconds: number) => ease(seconds, curve.out);
const late = (seconds: number, from: number) =>
  ease(seconds, (t) => (t <= from ? 0 : curve.out((t - from) / (1 - from))));
const PUFF = 0.35;
const PUFF_HOME = 0.75;
const FOLD_BLUR = 1.5;
const WHOLE_UNTIL = 0.45;
const mix = (open: string, closed: string, percent: number) =>
  percent <= 0
    ? closed
    : percent >= 100
      ? open
      : `color-mix(in srgb, ${open} ${percent.toFixed(1)}%, ${closed})`;
export function createMorph(options: MorphOptions) {
  let side = options.place === 'right';
  let margin = options.margin ?? (side ? 0 : 16);
  let scrimStrength = options.scrim ?? 0;
  let growsLeft = options.anchor.endsWith('right');
  let growsUp = options.anchor.startsWith('bottom');
  let origin = `${growsLeft ? 100 : 0}% ${growsUp ? 100 : 0}%`;
  let pivot =
    options.place === 'centre' ? '50% 50%' : options.place === 'sheet' ? '50% 100%' : origin;
  let cornerAt: readonly [number, number] = [growsLeft ? 1 : 0, growsUp ? 1 : 0];
  let pivotAt: readonly [number, number] =
    options.place === 'centre' ? [0.5, 0.5] : options.place === 'sheet' ? [0.5, 1] : cornerAt;
  let turnsAbout: readonly [number, number] = pivotAt;
  let washAt = '50% 50%';
  let bodyBox = { w: 0, h: 0, left: 0, top: 0, right: 0, bottom: 0 };
  const sameFill = () => options.fill.open === options.fill.closed;
  const fromNothing = () => options.fill.closed === 'transparent';
  let els: MorphElements | null = null;
  let items: HTMLElement[] = [];
  let launched = 0;
  let banded = true;
  let puffing = false;
  let phase: 'closed' | 'open' | 'closing' = 'closed';
  let landed = false;
  let homeW = false,
    homeH = false,
    revealed = false;
  let button = { w: 80, h: 40, r: 9, press: 1, shadow: 'none' };
  let target = { w: 0, h: 0, room: Infinity, roomY: Infinity, gain: 1 };
  let density = 1;
  let floatingLeft = 0,
    floatingTop = 0;
  let returnBox = { w: 0, h: 0 };
  let paintedX = 0,
    paintedY = 0;
  let returnSnap = { x: 0, y: 0 };
  const put = styleWriter();
  let riseFor: (height: number) => number = () => 0;
  let asSheet = false;
  let edgePx = 16;
  let release = { vx: 0, vy: 0 };
  let focusTimer = 0;
  let drag: ReturnType<typeof createMorphDrag> | null = null;
  let observer: ResizeObserver | null = null;
  const resizeRefit = createResizeRefit(() => refit());
  let layoutWidth = 0;
  let layoutPlace = options.place;
  let layoutAnchor = options.anchor;
  let paintQueued = false;
  let resizing = false;
  let reader: HTMLElement | null = null;
  const pending = new Set<string>();
  const stage = createStage(
    {
      w: 0,
      h: 0,
      r: 0,
      sx: 0,
      sy: 0,
      dx: 0,
      dy: 0,
      ds: 1,
      rot: 0,
      ps: 1,
      prg: 0,
      lo: 1,
      ls: 1,
      lp: 0,
      k: 0,
      el: 0,
      sc: 0,
      co: 1,
      clk: 0,
      rb: 0,
      ro: 1,
      ...itemsAt(0),
    },
    {
      manual: options.preparing,
      onChange: () => {
        if (paintQueued) return;
        paintQueued = true;
        queueMicrotask(paint);
      },
      onRest: (key) => {
        pending.delete(key);
        if (key === 'rb' && phase === 'open' && s.rb >= 2.99)
          go({ rb: 0, ro: 1 }, readerMotion.sharpen);
        if (phase === 'open' && !pending.size) {
          const resized = resizing;
          resizing = false;
          queueMicrotask(() => {
            if (resized && reader) refit();
            else paint();
          });
        }
        if (phase === 'closing') advanceClose();
      },
    },
  );
  const s = stage.values;
  type Key = keyof typeof s;
  function go(targets: Partial<Record<Key, number>>, motion: Motion | null) {
    for (const key of Object.keys(targets) as Key[]) {
      const target = targets[key] as number;
      if (!motion) {
        pending.delete(key);
        stage.set(key, target);
        continue;
      }
      stage.to(key, target, motion);
      if (stage.moving(key)) pending.add(key);
      else pending.delete(key);
    }
  }
  function paint() {
    paintQueued = false;
    if (!els || phase === 'closed') return;
    const { card, label, scrim, shadow } = els;
    const reduced = reducedMotion();
    const pixels = reader && phase === 'open' ? (value: number) => value.toFixed(3) : whole;
    const byWidth = target.w - button.w > 1;
    if (
      phase === 'open' &&
      !puffing &&
      target.h > 0 &&
      (byWidth ? s.w >= target.w : s.h >= target.h)
    )
      puffing = true;
    if (phase === 'closing') {
      if (byWidth ? s.w <= button.w : s.w >= button.w) homeW = true;
      if (s.h <= button.h) homeH = true;
    }
    let width =
      phase === 'open'
        ? puffing
          ? target.w
          : byWidth
            ? Math.min(target.w, s.w)
            : Math.max(target.w, s.w)
        : phase === 'closing'
          ? homeW
            ? button.w
            : byWidth
              ? Math.max(button.w, s.w)
              : Math.min(button.w, s.w)
          : s.w;
    if (side && phase === 'closing')
      width = Math.max(
        Math.min(returnBox.w, button.w),
        Math.min(Math.max(returnBox.w, button.w), width),
      );
    put(card, 'width', phase === 'closing' && homeW ? `${button.w}px` : `${pixels(width)}px`);
    let height =
      phase === 'open' && banded && target.h > 0
        ? puffing
          ? target.h
          : Math.min(target.h, s.h)
        : phase === 'closing'
          ? homeH
            ? button.h
            : Math.max(button.h, s.h)
          : s.h;
    if (resizing && phase === 'open') {
      width = s.w;
      height = s.h;
      put(card, 'width', `${pixels(width)}px`);
    }
    if (side && phase === 'closing')
      height = Math.max(
        Math.min(returnBox.h, button.h),
        Math.min(Math.max(returnBox.h, button.h), height),
      );
    put(card, 'height', phase === 'closing' && homeH ? `${button.h}px` : `${pixels(height)}px`);
    if (phase === 'closing') card.style.overflow = homeW && homeH ? 'visible' : '';
    const r = Math.max(0, s.r).toFixed(2),
      foot = asSheet ? (Math.max(0, s.r) * (1 - clamp01(s.k))).toFixed(2) : r;
    const outer = side ? (Math.max(0, s.r) * (1 - clamp01(s.k))).toFixed(2) : r;
    put(
      card,
      'border-radius',
      side ? `${r}px ${outer}px ${outer}px ${r}px` : `${r}px ${r}px ${foot}px ${foot}px`,
    );
    put(
      card,
      'filter',
      phase === 'closing' && !options.readingMotion && !reduced && !(homeW && homeH)
        ? `blur(${(FOLD_BLUR * Math.min(1, clamp01(s.prg) * 6) * (1 - clamp01(s.prg))).toFixed(2)}px)`
        : 'none',
    );
    put(card, 'opacity', clamp01(s.co).toFixed(3));
    const crossed = clamp01(s.k) * 100;
    const washing = !sameFill() && !fromNothing() && crossed > 0 && crossed < 100;
    const size = {
      w: phase === 'closing' && homeW ? button.w : Number(pixels(width)),
      h: phase === 'closing' && homeH ? button.h : Number(pixels(height)),
    };
    const wash = washFrame(washAt, size.w, size.h, s.k);
    card.toggleAttribute('data-washing', !sameFill() && crossed > 0 && crossed < 100);
    if (sameFill() || crossed <= 0) put(card, 'background', options.fill.closed);
    else if (crossed >= 100) put(card, 'background', options.fill.open);
    else if (fromNothing())
      put(card, 'background', mix(options.fill.open, options.fill.closed, crossed));
    else {
      const leaving = `color-mix(in srgb, ${options.fill.closed} ${(100 * (1 - clamp01(s.k)) ** 2).toFixed(1)}%, transparent)`;
      put(
        card,
        'background',
        `radial-gradient(circle at ${washAt}, ${options.fill.open} ${wash.solid.toFixed(3)}px, ${leaving} ${wash.reach.toFixed(3)}px) border-box`,
      );
    }
    put(
      card,
      'border-color',
      washing ? 'transparent' : mix(options.border.open, options.border.closed, crossed),
    );
    const lift = clamp01(s.el);
    put(card, 'box-shadow', lift < 0.05 ? button.shadow : 'none');
    const remaining =
      phase === 'closing'
        ? clamp01(
            byWidth
              ? (width - button.w) / Math.max(1, target.w - button.w)
              : (height - button.h) / Math.max(1, target.h - button.h),
          )
        : 0;
    const baseX = s.sx + s.dx + returnSnap.x * remaining;
    const baseY = s.sy + s.dy + returnSnap.y * remaining;
    const atOrigin = phase === 'closing' && homeW && homeH;
    const pixel = 0.5 / (window.devicePixelRatio || 1);
    const x = atOrigin && Math.abs(baseX) < pixel ? 0 : baseX,
      y = atOrigin && Math.abs(baseY) < pixel ? 0 : baseY;
    const grownBy = byWidth ? s.w : s.h,
      homeAt = byWidth ? button.w : button.h,
      openAt = byWidth ? target.w : target.h;
    const puff =
      reduced || resizing
        ? 0
        : phase === 'open' && puffing
          ? (PUFF * (grownBy - openAt)) / Math.max(1, openAt - homeAt)
          : phase === 'closing' && (byWidth ? homeW : homeH)
            ? (PUFF_HOME * (grownBy - homeAt)) / Math.max(1, openAt - homeAt)
            : 0;
    const carry = 1 + Math.max(-0.06, Math.min(0.08, puff));
    const rawScale = side && phase === 'closing' ? Math.min(1, s.ds) : s.ds * s.ps * carry;
    const scale = phase === 'open' && puffing && Math.abs(rawScale - 1) < 0.001 ? 1 : rawScale;
    const still =
      Math.abs(x) < 0.05 &&
      Math.abs(y) < 0.05 &&
      Math.abs(s.rot) < 0.01 &&
      Math.abs(scale - 1) < 0.0005;
    const move = (dx: number, dy: number) => {
      paintedX = still ? 0 : x + dx;
      paintedY = still ? 0 : y + dy;
      put(
        card,
        'transform',
        still
          ? 'none'
          : `translate(${paintedX.toFixed(3)}px, ${paintedY.toFixed(3)}px) rotate(${s.rot.toFixed(2)}deg) scale(${scale.toFixed(4)})`,
      );
    };
    move(0, 0);
    const settled =
      phase === 'open' &&
      pending.size === 0 &&
      !s.dx &&
      !s.dy &&
      !reader?.querySelector('[data-disclosing]');
    put(card, 'will-change', settled ? 'auto' : 'transform, width, height');
    if (settled && !still) move(...deviceSnap(card));
    if (shadow && target.w > 0 && target.h > 0) {
      put(shadow, 'width', `${target.w.toFixed(2)}px`);
      put(shadow, 'height', `${target.h.toFixed(2)}px`);
      put(shadow, 'border-radius', `${((options.cardRadius ?? 24) * density).toFixed(2)}px`);
      put(shadow, 'opacity', (lift * clamp01(s.co)).toFixed(3));
      put(
        shadow,
        'transform',
        shadowTransform({
          x,
          y,
          rot: s.rot,
          scale,
          cx: (turnsAbout[0] - cornerAt[0]) * width,
          cy: (turnsAbout[1] - cornerAt[1]) * height,
          fx: width / target.w,
          fy: height / target.h,
        }),
      );
    }
    if (phase === 'closing' && landed && homeW && homeH && still && s.lo > 0.99 && !revealed) {
      revealed = true;
      put(card, 'opacity', '0');
      options.onReveal?.();
      finish();
      return;
    }
    const contentScale = contentFit(phase, { w: width, h: height }, button, target);
    const fit = side && phase === 'closing' ? Math.min(1, contentScale) : contentScale;
    let bodyScale = 1;
    if (
      !reduced &&
      (phase === 'closing' || (banded && !puffing)) &&
      (target.w > button.w || target.h > button.h) &&
      (fit < 0.999 || (!byWidth && phase === 'closing'))
    ) {
      bodyScale = Math.max(0.05, fit);
      put(els.body, 'transform-origin', origin);
      put(els.body, 'transform', `scale(${Math.max(0.05, fit).toFixed(4)})`);
      put(
        els.body,
        'opacity',
        phase === 'closing'
          ? clamp01(
              (target.w - button.w > 1
                ? (width - button.w) / (target.w - button.w)
                : (height - button.h) / Math.max(1, target.h - button.h)) / WHOLE_UNTIL,
            ).toFixed(2)
          : '1',
      );
    } else {
      put(els.body, 'transform-origin', '');
      if (!reduced) put(els.body, 'opacity', '1');
      put(els.body, 'transform', 'none');
    }
    put(
      els.body,
      'clip-path',
      washing
        ? washClip(wash, size, bodyBox, bodyScale, growsLeft, growsUp)
        : !sameFill() && !fromNothing() && crossed <= 0
          ? 'circle(0px)'
          : 'none',
    );
    if (label)
      paintLabel(
        label,
        s,
        { phase, toTitle: options.toTitle, reduced, growsLeft, growsUp, density, button, target },
        put,
      );
    if (phase === 'open' && (!banded || puffing))
      layoutReading(reader, els.body, width, height, put);
    if (reader)
      card.toggleAttribute(
        'data-reader-moving',
        phase === 'closing' || resizing || stage.moving('w') || stage.moving('h'),
      );
    paintReading(reader, s.rb, s.ro, reduced, put, phase === 'closing');
    if (scrim) put(scrim, 'opacity', (clamp01(s.sc) * scrimStrength).toFixed(3));
    while (
      phase === 'open' &&
      !reduced &&
      launched < Math.min(items.length, ITEM_KEYS.length) &&
      s.clk * CLOCK_SECONDS >= ITEM_DELAY + launched * ITEM_GAP
    ) {
      go({ [ITEM_KEYS[launched]!]: 1 }, morphSprings.item);
      launched += 1;
    }
    paintItems(items, s, reduced, growsUp, put);
    if (
      phase === 'closing' &&
      !landed &&
      !reduced &&
      Math.abs(s.w - button.w) < 10 &&
      Math.abs(s.h - button.h) < 10 &&
      Math.hypot(baseX, baseY) < 10
    )
      land();
  }
  const measure = () => {
    if (!els) return;
    button = measureButton(els.trigger) ?? button;
    if (els.label)
      Object.assign(els.label.style, {
        width: `${button.w.toFixed(2)}px`,
        height: `${button.h.toFixed(2)}px`,
      });
  };
  function open(elements: MorphElements, reflowOnly = false) {
    resizing = false;
    side = options.place === 'right';
    margin = options.margin ?? (side || options.place === 'full' ? 0 : 16);
    scrimStrength = options.scrim ?? 0;
    growsLeft = options.anchor.endsWith('right');
    growsUp = options.anchor.startsWith('bottom');
    origin = `${growsLeft ? 100 : 0}% ${growsUp ? 100 : 0}%`;
    cornerAt = [growsLeft ? 1 : 0, growsUp ? 1 : 0];
    pivot =
      options.place === 'centre' ? '50% 50%' : options.place === 'sheet' ? '50% 100%' : origin;
    pivotAt =
      options.place === 'centre' ? [0.5, 0.5] : options.place === 'sheet' ? [0.5, 1] : cornerAt;
    els = elements;
    reader = options.readingMotion
      ? els.body.querySelector<HTMLElement>('[data-morph-reading]')
      : null;
    window.clearTimeout(focusTimer);
    const returnScale =
      phase === 'closing' && homeW && homeH
        ? elements.card.getBoundingClientRect().width / Math.max(1, button.w)
        : null;
    const fresh = phase === 'closed' || returnScale !== null;
    if (options.readingMotion) go({ rb: 0, ro: 1 }, fresh ? null : readerMotion.leave);
    phase = 'open';
    returnSnap = { x: 0, y: 0 };
    landed = false;
    release = { vx: 0, vy: 0 };
    measure();
    if (returnScale !== null) button.press = returnScale;
    if (els.scrim) els.scrim.style.pointerEvents = '';
    els.card.style.overflow = '';
    density = densityOf(els.trigger);
    const edge = margin * density;
    const viewport = Math.min(document.documentElement.clientWidth, window.innerWidth);
    layoutWidth = viewport;
    layoutPlace = options.place;
    layoutAnchor = options.anchor;
    const rect = els.trigger.getBoundingClientRect();
    const centre = rect.left + rect.width / 2;
    const sheet = options.place === 'sheet';
    asSheet = sheet;
    const gap = 8 * density;
    const width = side
      ? rightPanelWidth(viewport, density, options.maxWidth)
      : sheet || options.place === 'full'
        ? viewport
        : Math.min(options.maxWidth * density, viewport - edge * 2);
    const left = growsLeft ? centre + button.w / 2 - width : centre - button.w / 2;
    const area = options.bounds?.() ?? { left: 0, right: viewport };
    const anchoredShift =
      Math.min(Math.max(left, area.left + edge), area.right - edge - width) - left;
    const top = rect.top + rect.height / 2 - button.h / 2;
    const centred = options.place === 'centre';
    const shift = side
      ? viewport - width - left
      : sheet || options.place === 'full'
        ? -left
        : centred
          ? (viewport - width) / 2 - left
          : anchoredShift;
    floatingLeft = left;
    floatingTop = top;
    const landing = left + shift;
    target = {
      w: width,
      h: 0,
      roomY: Infinity,
      gain: Math.min(8, width / Math.max(1, width - button.w)),
      room: (sheet || centred ? landing : growsLeft ? landing : viewport - landing - width) - 4,
    };
    if (side) target.room = 0;
    if (options.floating) {
      const at = (value: number) => `${value.toFixed(3)}px`;
      const right = growsLeft && !sheet && !centred;
      const pane = els.scrim?.getBoundingClientRect() ?? {
        width: viewport,
        height: window.innerHeight,
      };
      for (const el of [els.card, els.shadow]) {
        if (!el) continue;
        el.style.left = right ? 'auto' : at(left);
        el.style.right = right ? at(pane.width - (centre + button.w / 2)) : 'auto';
        el.style.top = growsUp ? 'auto' : at(top);
        el.style.bottom = growsUp ? at(pane.height - (top + button.h)) : 'auto';
      }
    } else {
      const look = getComputedStyle(els.trigger);
      const inset = (value: string) => (!value || value === 'auto' ? '0px' : value);
      for (const el of [els.card, els.shadow]) {
        if (!el) continue;
        el.style.left = growsLeft ? 'auto' : inset(look.marginLeft);
        el.style.right = growsLeft ? inset(look.marginRight) : 'auto';
        el.style.top = growsUp ? 'auto' : inset(look.marginTop);
        el.style.bottom = growsUp ? inset(look.marginBottom) : 'auto';
      }
    }
    if (els.shadow) els.shadow.style.transformOrigin = origin;
    const restoreReading = measureReading(reader, els.body, put);
    put(els.body, 'width', `${width.toFixed(2)}px`);
    if (els.label) pinLabel(els.label, els.card, growsLeft, growsUp);
    items = collectItems(els.body);
    const reduced = reflowOnly || reducedMotion();
    if (reflowOnly) {
      stage.halt();
      pending.clear();
    }
    els.body.style.pointerEvents = 'none';
    if (fresh) {
      stage.halt();
      pending.clear();
      go(
        {
          w: button.w,
          h: button.h,
          r: button.r,
          sx: 0,
          sy: 0,
          dx: 0,
          dy: 0,
          ds: 1,
          rot: 0,
          ps: reduced ? 1 : button.press,
          prg: 0,
          lo: 1,
          ls: 1,
          lp: 0,
          k: 0,
          el: 0,
          sc: 0,
          co: reduced ? 0 : 1,
          clk: 0,
          ...itemsAt(0),
        },
        null,
      );
      attach();
      if (!options.preparing) haptic('light');
    }
    edgePx = edge;
    const border = getComputedStyle(els.card);
    bodyBox = {
      w: width,
      h: reader ? readingHeight(els.body) : els.body.offsetHeight,
      left: parseFloat(border.borderLeftWidth) || 0,
      top: parseFloat(border.borderTopWidth) || 0,
      right: parseFloat(border.borderRightWidth) || 0,
      bottom: parseFloat(border.borderBottomWidth) || 0,
    };
    const height =
      side || options.place === 'full' ? roomHigh(0) : Math.min(bodyBox.h, roomHigh(edge));
    Object.assign(target, { h: height, roomY: height * 0.11 });
    riseFor = (high: number) => {
      const seen = window.visualViewport;
      const from = seen?.offsetTop ?? 0;
      const tall = seen?.height ?? window.innerHeight;
      const natural = growsUp ? top + button.h - high : top;
      const fitted =
        side || options.place === 'full'
          ? from
          : sheet
            ? Math.max(from + gap, from + tall - high)
            : centred
              ? from + Math.max(edge, (tall - high) / 2)
              : Math.max(from + edge, Math.min(natural, from + tall - edge - high));
      return fitted - natural;
    };
    const rise = riseFor(height);
    washAt = washOrigin(rect, {
      left: landing,
      top: (growsUp ? top + button.h - height : top) + rise,
      width,
      height,
    });
    if (side || options.place === 'full') {
      target.roomY = 0;
      target.room = 0;
    }
    if (!options.floating) {
      const restTop = (growsUp ? top + button.h - height : top) + rise;
      target.roomY = Math.min(
        target.roomY,
        (growsUp ? restTop : window.innerHeight - restTop - height) - 4,
      );
    }
    launched = 0;
    banded = true;
    puffing = false;
    if (reduced) {
      launched = items.length;
      go(
        {
          w: width,
          h: height,
          r: (options.cardRadius ?? 24) * density,
          sx: shift,
          sy: rise,
          lo: 0,
          k: 1,
          el: 1,
          sc: 1,
          ...itemsAt(1),
        },
        null,
      );
      go({ co: 1 }, reflowOnly ? null : fadeTo(0.16));
    } else {
      els.card.style.transformOrigin = pivot;
      turnsAbout = pivotAt;
      const { widen, heighten } = morphSprings;
      go({ w: width }, fresh ? sentOff(widen, width - button.w) : widen);
      go({ sx: shift }, fresh ? sentOff(widen, shift) : widen);
      go({ h: height }, fresh ? sentOff(heighten, height - button.h) : heighten);
      go({ sy: rise }, fresh ? sentOff(heighten, rise) : heighten);
      go({ r: (options.cardRadius ?? 24) * density }, morphSprings.widen);
      go({ dx: 0, dy: 0 }, morphSprings.home);
      go({ ds: 1 }, morphSprings.rest);
      go({ rot: 0 }, morphSprings.tilt);
      if (fresh) go({ ps: 1 }, thrown(morphSprings.pop, 0.8));
      else go({ ps: 1 }, morphSprings.rest);
      go({ lo: 0 }, fadeTo(0.16));
      go({ lp: 1 }, fadeTo(0.42));
      go({ ls: 0.8 }, fadeTo(0.34));
      go({ k: 1 }, fadeTo(fromNothing() ? 0.1 : 0.2));
      go({ el: 1, sc: 1 }, fadeTo(0.2));
      go({ co: 1 }, fadeTo(0.1));
      go({ clk: 0 }, null);
      go({ clk: 1 }, ease(CLOCK_SECONDS, curve.linear));
    }
    if (reflowOnly) {
      banded = false;
      puffing = true;
      turnsAbout = pivotAt;
      els.card.style.transformOrigin = pivot;
      els.body.style.pointerEvents = '';
      go({ dx: 0, dy: 0, ds: 1, rot: 0, ps: 1, lp: 1, ls: 0.8, clk: 1 }, null);
      detach();
      attach();
      paint();
      restoreReading();
      return;
    }
    paint();
    restoreReading();
    if (options.preparing) return;
    const card = els.card;
    const body = els.body;
    const openingFocus = document.activeElement;
    focusTimer = window.setTimeout(
      () => {
        if (phase !== 'open') return;
        body.style.pointerEvents = '';
        card.style.overflowY =
          !card.hasAttribute('data-form-scroll') && body.offsetHeight > target.h + 1 ? 'auto' : '';
        focusOnEntry(card, openingFocus, options.focusFirst);
      },
      reduced ? 0 : 180,
    );
  }
  function close() {
    if (phase !== 'open') return;
    resizeRefit.cancel();
    if (side && els) {
      const current = els.card.getBoundingClientRect();
      const gesturing =
        Math.hypot(s.dx, s.dy) > 0 || Math.abs(s.ds - 1) > 0.001 || Math.abs(s.rot) > 0.01;
      returnBox = gesturing
        ? {
            w: Number.parseFloat(els.card.style.width),
            h: Number.parseFloat(els.card.style.height),
          }
        : { w: current.width, h: current.height };
      const rect = els.trigger.getBoundingClientRect();
      go(
        {
          sx: floatingLeft + paintedX - s.dx - rect.left,
          sy: floatingTop + paintedY - s.dy - rect.top,
        },
        null,
      );
      floatingLeft = rect.left;
      floatingTop = rect.top;
      els.card.style.left = `${rect.left}px`;
      els.card.style.top = `${rect.top}px`;
      if (els.shadow) {
        els.shadow.style.left = `${rect.left}px`;
        els.shadow.style.top = `${rect.top}px`;
      }
      measure();
    }
    if (!side) returnSnap = { x: paintedX - s.sx - s.dx, y: paintedY - s.sy - s.dy };
    phase = 'closing';
    landed = false;
    homeW = homeH = revealed = false;
    const pulled = Math.hypot(s.dx, s.dy);
    if (pulled > 8)
      washAt = `${(50 + (50 * s.dx) / pulled).toFixed(1)}% ${(50 + (50 * s.dy) / pulled).toFixed(1)}%`;
    window.clearTimeout(focusTimer);
    drag?.cancel();
    if (els) {
      els.card.style.overflowY = '';
      if (Math.abs(s.ds - 1) < 0.001) {
        els.card.style.transformOrigin = pivot;
        turnsAbout = pivotAt;
      }
      go({ prg: 0 }, null);
      if (!reducedMotion()) {
        go({ prg: 1 }, options.readingMotion ? readerMotion.close : morphSprings.fold);
      }
    }
    measure();
    const r = els?.trigger.getBoundingClientRect(),
      moved =
        els && r && options.floating && growsLeft && els.card.style.right !== 'auto'
          ? Number.parseFloat(els.card.style.right) -
            ((els.scrim?.getBoundingClientRect().width ?? window.innerWidth) -
              (r.left + r.width / 2 + button.w / 2))
          : 0;
    if (Math.abs(moved) > 0.1) {
      for (const el of [els?.card, els?.shadow])
        if (el) el.style.right = `${(Number.parseFloat(el.style.right) - moved).toFixed(3)}px`;
      go({ sx: s.sx - moved }, null);
    }
    for (const el of [els?.scrim, els?.body]) if (el) el.style.pointerEvents = 'none';
    if (reducedMotion()) {
      go({ co: 0, sc: 0 }, fadeTo(0.12));
    } else {
      if (options.readingMotion) go({ rb: 4, ro: 0 }, readerMotion.leave);
      go(
        { w: button.w, h: button.h, r: button.r },
        options.readingMotion ? readerMotion.close : morphSprings.narrow,
      );
      go({ sx: 0 }, options.readingMotion ? readerMotion.close : morphSprings.narrowTrip);
      go({ sy: 0 }, options.readingMotion ? readerMotion.close : morphSprings.shortenTrip);
      go({ dx: 0 }, thrown(morphSprings.narrowTrip, release.vx));
      go({ dy: 0 }, thrown(morphSprings.narrowTrip, release.vy));
      go({ ds: 1, ps: 1 }, morphSprings.rest);
      go({ rot: 0 }, morphSprings.tilt);
      go({ clk: 0 }, null);
      go({ lo: 1 }, options.toTitle ? late(0.32, 0.45) : late(0.2, 0.2));
      go({ lp: 0 }, fadeTo(0.36));
      go({ ls: 1 }, null);
      go({ k: 0 }, fromNothing() ? late(0.2, 0.6) : late(0.2, 0.15));
      go({ el: 0, sc: 0 }, options.readingMotion ? readerMotion.close : fadeTo(0.2));
      go({ co: 1 }, fadeTo(0.1));
    }
    release = { vx: 0, vy: 0 };
    advanceClose();
  }
  function land() {
    landed = true;
    options.onHome?.();
  }
  function advanceClose() {
    if (phase !== 'closing') return;
    if (reducedMotion()) {
      if (pending.size === 0) finish();
      return;
    }
    if (!landed) {
      if (!GEOMETRY.some((key) => pending.has(key))) land();
      return;
    }
    if (pending.size === 0) finish();
  }
  function finish() {
    phase = 'closed';
    stage.halt();
    pending.clear();
    detach();
    items = [];
    options.onClosed();
  }
  function attach() {
    if (!els || options.preparing) return;
    const { card, body } = els;
    if (options.draggable !== false) {
      drag = createMorphDrag(card, {
        active: () => phase === 'open',
        sheet: () => asSheet,
        size: () => target,
        read: () => s,
        write: go,
        hold: () => {
          const before = card.getBoundingClientRect();
          go({ dx: s.dx, dy: s.dy, ds: s.ds, rot: s.rot, co: s.co, sc: s.sc }, null);
          card.style.transformOrigin = '50% 50%';
          turnsAbout = [0.5, 0.5];
          paint();
          const after = card.getBoundingClientRect();
          go(
            {
              dx: s.dx + before.x + before.width / 2 - after.x - after.width / 2,
              dy: s.dy + before.y + before.height / 2 - after.y - after.height / 2,
            },
            null,
          );
        },
        dismiss: (velocity) => {
          release = velocity;
          options.onDismiss();
        },
      });
    }
    window.visualViewport?.addEventListener('resize', refit);
    window.visualViewport?.addEventListener('scroll', refit);
    window.addEventListener('resize', refit);
    if (typeof ResizeObserver !== 'undefined') {
      let observed = '';
      observer = new ResizeObserver((entries) => {
        if (phase !== 'open') return;
        const rect = entries[0]?.contentRect,
          size = rect ? `${rect.width}:${rect.height}` : '';
        if (reader) {
          if (observed && size !== observed && !resizing) resizeRefit.request();
          observed = size;
        } else if (Math.abs(Math.min(body.offsetHeight, roomHigh(edgePx)) - target.h) >= 0.5)
          resizeRefit.request();
      });
      observer.observe(reader ?? body);
    }
  }
  function refit(viewportEvent?: Event) {
    if (phase !== 'open' || !target.h || !els) return;
    const viewportWidth = Math.min(document.documentElement.clientWidth, window.innerWidth);
    if (
      viewportWidth !== layoutWidth ||
      options.place !== layoutPlace ||
      options.anchor !== layoutAnchor
    ) {
      open(els, true);
      return;
    }
    if (side || options.place === 'full') {
      const viewport = Math.min(document.documentElement.clientWidth, window.innerWidth);
      target.w =
        options.place === 'full' ? viewport : rightPanelWidth(viewport, density, options.maxWidth);
      target.h = roomHigh(0);
      els.body.style.width = `${target.w}px`;
      go(
        {
          w: target.w,
          h: target.h,
          sx: viewport - target.w - floatingLeft,
          sy: (window.visualViewport?.offsetTop ?? 0) - floatingTop,
        },
        null,
      );
      return;
    }
    const restoreReading = measureReading(reader, els.body, put);
    bodyBox.h = reader ? readingHeight(els.body) : els.body.offsetHeight;
    target.h = Math.min(bodyBox.h, roomHigh(edgePx));
    banded = false;
    els.card.style.overflowY =
      !els.card.hasAttribute('data-form-scroll') && els.body.offsetHeight > target.h + 1
        ? 'auto'
        : '';
    go(
      { h: target.h, sy: riseFor(target.h) },
      viewportEvent || reducedMotion() || reader?.querySelector('[data-disclosing]')
        ? null
        : morphSprings.resize,
    );
    if (reader) {
      paint();
      restoreReading();
    }
  }
  function detach() {
    resizeRefit.cancel();
    window.removeEventListener('resize', refit);
    window.visualViewport?.removeEventListener('resize', refit);
    window.visualViewport?.removeEventListener('scroll', refit);
    drag?.destroy();
    drag = null;
    observer?.disconnect();
    observer = null;
  }
  return {
    open,
    reflow(animate = false) {
      if (phase !== 'open' || !els || (resizing && !animate)) return;
      const before = els.card.getBoundingClientRect(),
        radius = s.r;
      open(els, true);
      if (!animate || reducedMotion()) {
        if (options.readingMotion) go({ rb: 0, ro: 1 }, null);
        return;
      }
      const destination = { w: s.w, h: s.h, sx: s.sx, sy: s.sy, r: s.r };
      go(
        {
          w: before.width,
          h: before.height,
          sx: before.left - floatingLeft,
          sy: before.top - floatingTop,
          r: radius,
        },
        null,
      );
      resizing = true;
      go(destination, options.readingMotion ? readerMotion.resize : morphSprings.resize);
      if (options.readingMotion) go({ rb: 3, ro: 0.88 }, readerMotion.soften);
      paint();
    },
    close,
    step: (seconds: number) => stage.step(seconds),
    get closed() {
      return phase === 'closed';
    },
    settle() {
      if (phase === 'closing') finish();
    },
    destroy() {
      window.clearTimeout(focusTimer);
      stage.halt();
      pending.clear();
      detach();
      phase = 'closed';
    },
  };
}
