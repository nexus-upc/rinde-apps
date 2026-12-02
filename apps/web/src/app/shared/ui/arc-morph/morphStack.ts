// Pila de tarjetas abiertas y su orden (Arcadia).
export function nextLayer(base: number): number {
  return (
    Array.from(document.querySelectorAll<HTMLElement>('.ui-morph__card, .ui-select-panel')).reduce(
      (top, card) => Math.max(top, Number(card.style.zIndex) || 0),
      base,
    ) + 1
  );
}
const openCards: (() => void)[] = [];
export function closeTopCard(event: KeyboardEvent): boolean {
  if (event.key !== 'Escape' || event.defaultPrevented) return false;
  const close = openCards[openCards.length - 1];
  if (!close) return false;
  event.preventDefault();
  event.stopPropagation();
  close();
  return true;
}
function onKeydown(event: KeyboardEvent) {
  closeTopCard(event);
}
export function enterStack(close: () => void): () => void {
  openCards.push(close);
  if (openCards.length === 1) document.addEventListener('keydown', onKeydown);
  return () => {
    const index = openCards.lastIndexOf(close);
    if (index < 0) return;
    openCards.splice(index, 1);
    if (!openCards.length) document.removeEventListener('keydown', onKeydown);
  };
}
