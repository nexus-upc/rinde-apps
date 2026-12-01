// Arrastre de la tarjeta abierta (Arcadia).
export function canDragMorph(event: PointerEvent, sheet: boolean): boolean {
  const target = event.target as HTMLElement | null;
  if (
    !target ||
    target.closest(
      "button, a, input, textarea, select, label, [contenteditable]:not([contenteditable='false']), [role='button'], [role='link'], [role='combobox'], [role='slider'], [role='menuitem'], [role='tab'], [role='checkbox'], [role='radio'], [role='switch'], [tabindex]:not([tabindex='-1'])",
    )
  )
    return false;
  return !sheet || !!target.closest('.ui-morph__head, .ui-morph__grip');
}
export const dismissDistance = (width: number, height: number) =>
  Math.max(96, Math.min(240, Math.min(width, height) * 0.3));
function resistant(value: number, free: number): number {
  const past = Math.max(0, Math.abs(value) - free);
  return Math.sign(value) * (Math.min(Math.abs(value), free) + past / (1 + past / free));
}
export const dragPosition = (caught: number, delta: number, free: number) =>
  caught + (resistant(caught + delta, free) - resistant(caught, free));
export const dragVelocity = (caught: number, delta: number, speed: number, free: number) =>
  speed / (1 + Math.max(0, Math.abs(caught + delta) - free) / free) ** 2;
export const dragScale = (caught: number, distance: number, free: number) =>
  Math.max(0.96, caught - 0.035 * Math.min(1, distance / free));
export function sheetPosition(caught: number, delta: number): number {
  const raw = (caught < 0 ? caught / 0.12 : caught) + delta;
  return raw < 0 ? raw * 0.12 : raw;
}
export const sheetVelocity = (caught: number, delta: number, speed: number) =>
  (sheetPosition(caught, delta) < 0 ? 0.12 : 1) * speed;
export function shouldDismiss(
  x: number,
  y: number,
  vx: number,
  vy: number,
  boundary: number,
  minimum = 40,
): boolean {
  const distance = Math.hypot(x, y);
  if (distance === 0) return false;
  const outward = (x * vx + y * vy) / distance;
  if (outward < -40) return false;
  if (distance >= boundary) return true;
  return (
    distance > minimum && outward > 200 && Math.hypot(x + vx * 0.16, y + vy * 0.16) >= boundary
  );
}
