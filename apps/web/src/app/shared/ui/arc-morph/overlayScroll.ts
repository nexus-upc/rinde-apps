// Bloqueo del desplazamiento detrás de una tarjeta (Arcadia).
let locks = 0;
let restore: (() => void) | null = null;
export function lockPageScroll(): () => void {
  if (locks++ === 0) {
    const x = window.scrollX,
      y = window.scrollY;
    const body = document.body,
      root = document.documentElement;
    const previous = [
      body.style.position,
      body.style.top,
      body.style.left,
      body.style.width,
      root.style.overflow,
    ];
    Object.assign(body.style, {
      position: 'fixed',
      top: `${-y}px`,
      left: `${-x}px`,
      width: '100%',
    });
    root.style.overflow = 'hidden';
    const anchor = body.getBoundingClientRect();
    const viewport = window.visualViewport;
    const pin = () => {
      const box = body.getBoundingClientRect();
      const dy = anchor.top - box.top,
        dx = anchor.left - box.left;
      if (Math.abs(dy) >= 0.5) body.style.top = `${Number.parseFloat(body.style.top) + dy}px`;
      if (Math.abs(dx) >= 0.5) body.style.left = `${Number.parseFloat(body.style.left) + dx}px`;
    };
    viewport?.addEventListener('resize', pin);
    viewport?.addEventListener('scroll', pin);
    window.addEventListener('scroll', pin, { passive: true });
    restore = () => {
      viewport?.removeEventListener('resize', pin);
      viewport?.removeEventListener('scroll', pin);
      window.removeEventListener('scroll', pin);
      [
        body.style.position,
        body.style.top,
        body.style.left,
        body.style.width,
        root.style.overflow,
      ] = previous as [string, string, string, string, string];
      window.scrollTo(x, y);
    };
  }
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    if (--locks === 0) {
      restore?.();
      restore = null;
    }
  };
}
export function watchFormScroll(body: HTMLElement, room: () => number): () => void {
  const content = body.querySelector<HTMLElement>('.ui-morph__content');
  if (!content) return () => {};
  const measure = () => {
    const reserved = body.offsetHeight - content.offsetHeight;
    const max = `${Math.max(0, room() - reserved)}px`;
    if (content.style.maxHeight !== max) content.style.maxHeight = max;
    body
      .closest('.ui-morph__card')
      ?.toggleAttribute('data-fields-overflow', content.scrollHeight > content.clientHeight + 1);
  };
  const observer = new ResizeObserver(measure);
  for (const element of [
    body,
    content,
    ...body.querySelectorAll('.ui-morph__head, .ui-morph__foot'),
  ])
    observer.observe(element);
  window.visualViewport?.addEventListener('resize', measure);
  window.addEventListener('resize', measure);
  measure();
  return () => {
    observer.disconnect();
    window.visualViewport?.removeEventListener('resize', measure);
    window.removeEventListener('resize', measure);
  };
}
