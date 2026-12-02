// Foco al abrir la tarjeta (Arcadia).
export function focusOnEntry(card: HTMLElement, openingFocus: Element | null, focusFirst = false) {
  const active = document.activeElement;
  if (
    active &&
    active !== document.body &&
    (active !== openingFocus || (active !== card && card.contains(active)))
  )
    return;
  const first = card.querySelector<HTMLElement>(
    focusFirst
      ? 'input, select, textarea, [role^=menuitem]:not([disabled])'
      : '[role^=menuitem]:not([disabled])',
  );
  ((focusFirst || window.matchMedia('(hover: hover) and (pointer: fine)').matches) && first
    ? first
    : card
  ).focus({ preventScroll: true });
}
