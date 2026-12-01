// Tirar de una hoja para cerrarla (Arcadia).
import { createDrag } from './gesture';
export function createSheetPull(
  panel: HTMLElement,
  progress: (value: number) => void,
  release: (dismiss: boolean) => void,
) {
  const head = panel.querySelector<HTMLElement>('.ui-select-head');
  if (!head) return { destroy() {} };
  return createDrag(head, {
    canStart: (event) => !(event.target as Element).closest('button, input, select, textarea'),
    onMove: ({ dy }) => progress(Math.max(0, 1 - Math.max(0, dy) / panel.offsetHeight)),
    onEnd: ({ dy, vy }) =>
      release(dy > Math.min(120, panel.offsetHeight / 3) || (vy > 900 && dy > 24)),
  });
}
