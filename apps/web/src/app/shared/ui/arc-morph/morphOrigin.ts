// Copia del botón o fila de origen mientras la tarjeta viaja (Arcadia).
export function originSurface(origin: HTMLElement): HTMLElement {
  return origin instanceof HTMLTableRowElement ? (origin.cells[0] ?? origin) : origin;
}
export function originPaint(origin: HTMLElement, resting = false) {
  let twin: HTMLElement | null = null;
  try {
    if (resting && origin.parentElement) {
      twin = origin.cloneNode(true) as HTMLElement;
      twin.inert = true;
      twin.setAttribute('aria-hidden', 'true');
      twin.setAttribute('aria-expanded', 'false');
      twin.classList.remove('is-open', 'is-selected');
      twin.removeAttribute('id');
      twin.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      Object.assign(twin.style, {
        position: 'fixed',
        visibility: 'hidden',
        pointerEvents: 'none',
        transition: 'none',
        animation: 'none',
      });
      origin.parentElement.append(twin);
    }
    const look = getComputedStyle(originSurface(twin ?? origin));
    return {
      backgroundColor: look.backgroundColor,
      borderTopWidth: look.borderTopWidth,
      borderTopStyle: look.borderTopStyle,
      borderTopColor: look.borderTopColor,
    };
  } finally {
    twin?.remove();
  }
}
export function prepareOriginReveal(origin: HTMLElement): () => void {
  const transition = origin.style.transition;
  origin.style.transition = 'none';
  return () => {
    if (origin.isConnected) void getComputedStyle(origin).backgroundColor;
    origin.style.transition = transition;
  };
}
const LOOK = [
  'display',
  'box-sizing',
  'width',
  'height',
  'min-width',
  'max-width',
  'min-height',
  'max-height',
  'font-family',
  'font-size',
  'font-weight',
  'font-style',
  'font-variant-numeric',
  'line-height',
  'letter-spacing',
  'color',
  'background-color',
  'background-image',
  'border-radius',
  'border-top',
  'border-right',
  'border-bottom',
  'border-left',
  'padding',
  'margin',
  'gap',
  'align-items',
  'align-self',
  'justify-content',
  'flex',
  'flex-direction',
  'flex-wrap',
  'overflow',
  'text-overflow',
  'white-space',
  'text-align',
  'text-decoration',
  'vertical-align',
  'opacity',
] as const;
function freezeLook(source: Element, copy: Element) {
  if (copy instanceof HTMLElement || copy instanceof SVGElement) {
    const look = getComputedStyle(source);
    for (const prop of LOOK) copy.style.setProperty(prop, look.getPropertyValue(prop));
    copy.style.visibility = 'inherit';
    copy.style.pointerEvents = 'none';
    copy.style.transition = 'none';
    copy.style.animation = 'none';
  }
  copy.removeAttribute('id');
  Array.from(source.children).forEach((child, index) => {
    const twin = copy.children[index];
    if (twin) freezeLook(child, twin);
  });
}
export function snapshotRow(row: HTMLTableRowElement, label: HTMLElement) {
  const box = row.getBoundingClientRect();
  const snapshot = document.createElement('div');
  snapshot.inert = true;
  snapshot.setAttribute('aria-hidden', 'true');
  Object.assign(snapshot.style, {
    position: 'relative',
    width: `${box.width}px`,
    height: `${box.height}px`,
    flex: 'none',
  });
  for (const cell of row.cells) {
    const rect = cell.getBoundingClientRect();
    const look = getComputedStyle(cell);
    const copy = document.createElement('div');
    copy.append(...Array.from(cell.childNodes, (node) => node.cloneNode(true)));
    freezeLook(cell, copy);
    Object.assign(copy.style, {
      position: 'absolute',
      display: 'flex',
      boxSizing: 'border-box',
      margin: '0',
      alignItems:
        look.verticalAlign === 'middle'
          ? 'center'
          : look.verticalAlign === 'bottom'
            ? 'flex-end'
            : 'flex-start',
      justifyContent: /right|end/.test(look.textAlign)
        ? 'flex-end'
        : look.textAlign === 'center'
          ? 'center'
          : 'flex-start',
      left: `${rect.left - box.left}px`,
      top: `${rect.top - box.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
    });
    snapshot.append(copy);
  }
  label.replaceChildren(snapshot);
  Object.assign(label.style, { display: 'block', padding: '0', border: '0', background: 'none' });
}
export function snapshotElement(origin: HTMLElement, label: HTMLElement) {
  const box = origin.getBoundingClientRect();
  const snapshot = document.createElement('div');
  snapshot.inert = true;
  snapshot.setAttribute('aria-hidden', 'true');
  Object.assign(snapshot.style, {
    position: 'relative',
    width: `${box.width}px`,
    height: `${box.height}px`,
    overflow: 'hidden',
  });
  for (const child of Array.from(origin.children)) {
    const rect = child.getBoundingClientRect();
    if (!rect.width || !rect.height) continue;
    const copy = child.cloneNode(true) as HTMLElement;
    freezeLook(child, copy);
    Object.assign(copy.style, {
      position: 'absolute',
      boxSizing: 'border-box',
      margin: '0',
      left: `${rect.left - box.left}px`,
      top: `${rect.top - box.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      minWidth: '0',
      minHeight: '0',
    });
    snapshot.append(copy);
  }
  label.replaceChildren(snapshot);
  Object.assign(label.style, { display: 'block', padding: '0', border: '0', background: 'none' });
}
export function originFocus(origin: HTMLElement): HTMLElement | null {
  const controls = "button:not(:disabled), a[href], [tabindex]:not([tabindex='-1'])";
  return origin.matches(controls) ? origin : origin.querySelector<HTMLElement>(controls);
}
export function createOriginAppearance() {
  let worn: string[] = [];
  function resetLabelBox(label: HTMLElement) {
    Object.assign(label.style, {
      background: 'none',
      borderWidth: '0',
      boxShadow: 'none',
      margin: '0',
      minWidth: '0',
      minHeight: '0',
    });
  }
  function wear(from: HTMLElement, label: HTMLElement) {
    label.classList.remove(...worn);
    worn = Array.from(from.classList).filter(
      (name) => name !== 'arc-tap' && !label.classList.contains(name),
    );
    label.classList.add(...worn);
    for (const attr of Array.from(from.attributes))
      if (attr.name.startsWith('data-v-') || attr.name.startsWith('_ngcontent-'))
        label.setAttribute(attr.name, '');
    resetLabelBox(label);
  }
  function matchSizes(from: HTMLElement, label: HTMLElement) {
    label.style.setProperty(
      '--arc-density',
      getComputedStyle(from).getPropertyValue('--arc-density') || '1',
    );
    const icons = from.querySelectorAll('svg');
    label.querySelectorAll('svg').forEach((icon, index) => {
      const look = icons[index] ? getComputedStyle(icons[index]) : null;
      if (look)
        Object.assign((icon as SVGElement).style, { width: look.width, height: look.height });
    });
  }
  function copyLook(trigger: HTMLElement, label: HTMLElement) {
    const look = getComputedStyle(trigger);
    const inset = (side: 'Top' | 'Right' | 'Bottom' | 'Left') =>
      `${Number.parseFloat(look[`padding${side}`]) + Number.parseFloat(look[`border${side}Width`])}px`;
    Object.assign(label.style, {
      boxSizing: 'border-box',
      fontFamily: look.fontFamily,
      fontSize: look.fontSize,
      fontWeight: look.fontWeight,
      lineHeight: look.lineHeight,
      letterSpacing: look.letterSpacing,
      textDecoration: look.textDecoration,
      textUnderlineOffset: look.textUnderlineOffset,
      color: look.color,
      gap: look.gap,
      alignItems: /flex|grid/.test(look.display) ? look.alignItems : 'center',
      justifyContent: look.justifyContent,
      paddingTop: inset('Top'),
      paddingRight: inset('Right'),
      paddingBottom: inset('Bottom'),
      paddingLeft: inset('Left'),
    });
    resetLabelBox(label);
  }
  return { wear, matchSizes, copyLook };
}
