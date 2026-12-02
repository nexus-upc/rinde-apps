// Lectura continua al ampliar o reducir una ficha (Arcadia).
import { ease } from '../core/engine';
import { morphSprings } from './springs';
import type { styleWriter } from './layout';
export const readerMotion = {
  resize: morphSprings.resize,
  close: morphSprings.narrowTrip,
  soften: ease(0.08),
  sharpen: ease(0.24),
  leave: ease(0.1),
};
type Put = ReturnType<typeof styleWriter>;
export const readingHeight = (body: HTMLElement) =>
  Number.parseFloat(getComputedStyle(body).height) || body.offsetHeight;
const readingPoints = new WeakMap<
  HTMLElement,
  {
    key: string;
    wanted: number;
    drawn: number;
    measuring?: boolean;
  }
>();
function readingPoint(scroll: HTMLElement) {
  let point = readingPoints.get(scroll);
  const key = scroll.dataset?.['readerKey'] ?? '';
  if (!point) {
    point = { key, wanted: scroll.scrollTop, drawn: scroll.scrollTop };
    readingPoints.set(scroll, point);
  } else if (point.key !== key) {
    point.key = key;
    point.wanted = scroll.scrollTop;
    point.drawn = scroll.scrollTop;
  } else if (!point.measuring && Math.abs(scroll.scrollTop - point.drawn) > 1)
    point.wanted = scroll.scrollTop;
  return point;
}
function restorePoint(
  scroll: HTMLElement,
  point: {
    wanted: number;
    drawn: number;
  },
) {
  scroll.scrollTop = point.wanted;
  point.drawn = scroll.scrollTop;
}
export function measureReading(reader: HTMLElement | null, body: HTMLElement, put: Put) {
  const frame = reader?.closest<HTMLElement>('[data-morph-reader]');
  if (!frame || !reader?.parentElement) return () => {};
  const scroll = reader.parentElement,
    point = readingPoint(scroll);
  point.measuring = true;
  put(body, 'height', '');
  put(frame, 'height', '');
  return () => {
    restorePoint(scroll, point);
    point.measuring = false;
  };
}
export function layoutReading(
  reader: HTMLElement | null,
  body: HTMLElement,
  width: number,
  height: number,
  put: Put,
) {
  const frame = reader?.closest<HTMLElement>('[data-morph-reader]');
  if (!frame) return;
  const scroll = reader?.parentElement,
    point = scroll ? readingPoint(scroll) : null;
  put(body, 'width', `${width.toFixed(2)}px`);
  put(body, 'height', `${height.toFixed(2)}px`);
  put(frame, 'height', `${height.toFixed(2)}px`);
  if (scroll && point) restorePoint(scroll, point);
}
export function paintReading(
  reader: HTMLElement | null,
  blur: number,
  opacity: number,
  reduced: boolean,
  put: Put,
  closing = false,
) {
  if (!reader) return;
  const frame = reader.closest<HTMLElement>('[data-morph-reader]');
  if (frame) put(frame, 'opacity', closing ? Math.min(1, Math.max(0, opacity)).toFixed(3) : '1');
  put(reader, 'filter', reduced || blur < 0.01 ? 'none' : `blur(${blur.toFixed(2)}px)`);
  put(reader, 'opacity', reduced || closing ? '1' : Math.min(1, Math.max(0, opacity)).toFixed(3));
}
