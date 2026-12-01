// Aísla la página detrás de una tarjeta modal (Arcadia).
type Entry = {
  root: HTMLElement;
  card: HTMLElement;
};
const entries: Entry[] = [];
const previous = new Map<HTMLElement, boolean>();
let observer: MutationObserver | null = null;
const notices = new Set<HTMLElement>();
export function registerModalNotices(root: HTMLElement): () => void {
  notices.add(root);
  isolate();
  return () => {
    notices.delete(root);
    isolate();
  };
}
const noticeRoots = () =>
  [...notices].filter((root) => root.isConnected && !root.closest('[inert]'));
export const hasModalSurface = () => entries.length > 0;
function restore() {
  for (const [element, inert] of previous) element.inert = inert;
}
function isolate() {
  restore();
  let branch: HTMLElement | null = entries.at(-1)?.root ?? null;
  while (branch && branch !== document.body) {
    const parent: HTMLElement | null = branch.parentElement;
    if (!parent) break;
    for (const sibling of Array.from(parent.children)) {
      if (!(sibling instanceof HTMLElement) || sibling === branch || notices.has(sibling)) continue;
      if (sibling.inert) continue;
      if (!previous.has(sibling)) previous.set(sibling, sibling.inert);
      sibling.inert = true;
    }
    branch = parent;
  }
}
function focusables(card: HTMLElement) {
  return Array.from(
    card.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [tabindex]'),
  ).filter(
    (element) =>
      element.tabIndex >= 0 &&
      !element.matches(':disabled') &&
      !element.closest('[inert]') &&
      getComputedStyle(element).visibility !== 'hidden' &&
      element.getClientRects().length,
  );
}
function focusInside(event: FocusEvent) {
  const card = entries.at(-1)?.card;
  if (
    card &&
    event.target instanceof Node &&
    !card.contains(event.target) &&
    !noticeRoots().some((root) => root.contains(event.target as Node))
  )
    card.focus({ preventScroll: true });
}
function trapTab(event: KeyboardEvent) {
  if (event.key !== 'Tab' || event.defaultPrevented) return;
  const card = entries.at(-1)?.card;
  if (!card) return;
  const inside = focusables(card);
  const noticeControls = noticeRoots().flatMap(focusables);
  const controls = [...inside, ...noticeControls];
  const active = document.activeElement;
  const index = controls.indexOf(active as HTMLElement);
  if (noticeControls.length) {
    event.preventDefault();
    const next =
      index < 0
        ? event.shiftKey
          ? controls.length - 1
          : 0
        : (index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length;
    (controls[next] ?? card).focus({ preventScroll: true });
    return;
  }
  const first = controls[0],
    last = controls.at(-1);
  if (
    !first ||
    (event.shiftKey
      ? active === first || active === card || !card.contains(active)
      : active === last || !card.contains(active))
  ) {
    event.preventDefault();
    (event.shiftKey ? (last ?? card) : (first ?? card)).focus({ preventScroll: true });
  }
}
export function isolateModal(root: HTMLElement, card: HTMLElement): () => void {
  const entry = { root, card };
  entries.push(entry);
  if (entries.length === 1) {
    document.addEventListener('focusin', focusInside, true);
    document.addEventListener('keydown', trapTab, true);
    observer = new MutationObserver(isolate);
    observer.observe(document.body, { childList: true, subtree: true });
  }
  isolate();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const index = entries.indexOf(entry);
    if (index >= 0) entries.splice(index, 1);
    isolate();
    if (!entries.length) {
      observer?.disconnect();
      observer = null;
      restore();
      previous.clear();
      document.removeEventListener('focusin', focusInside, true);
      document.removeEventListener('keydown', trapTab, true);
    }
  };
}
