// Contrato público de la tarjeta (Arcadia).
export type MorphAnchor = 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
export interface MorphElements {
  trigger: HTMLElement;
  card: HTMLElement;
  body: HTMLElement;
  label: HTMLElement | null;
  scrim: HTMLElement | null;
  shadow: HTMLElement | null;
}
export interface MorphOptions {
  preparing?: boolean;
  anchor: MorphAnchor;
  maxWidth: number;
  bounds?: () => {
    left: number;
    right: number;
  } | null;
  cardRadius?: number;
  margin?: number;
  fill: {
    closed: string;
    open: string;
  };
  border: {
    closed: string;
    open: string;
  };
  place?: 'anchor' | 'centre' | 'sheet' | 'right' | 'full';
  floating?: boolean;
  scrim?: number;
  draggable?: boolean;
  focusFirst?: boolean;
  toTitle?: boolean;
  readingMotion?: boolean;
  onDismiss: () => void;
  onHome?: () => void;
  onReveal?: () => void;
  onClosed: () => void;
}
