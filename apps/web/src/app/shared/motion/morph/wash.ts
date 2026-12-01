// Barrido de color desde el origen (Arcadia).
export function washFrame(at: string, width: number, height: number, progress: number) {
  const [x = 50, y = 50] = at.split(' ').map(Number.parseFloat);
  const cx = (width * x) / 100,
    cy = (height * y) / 100;
  const farthest = Math.hypot(Math.max(cx, width - cx), Math.max(cy, height - cy));
  const reach = Math.max(0, Math.min(1, progress)) * (farthest + 12);
  return { cx, cy, reach, solid: Math.max(0, reach - 12) };
}
export function washClip(
  frame: ReturnType<typeof washFrame>,
  card: {
    w: number;
    h: number;
  },
  body: {
    w: number;
    h: number;
    left: number;
    top: number;
    right: number;
    bottom: number;
  },
  scale: number,
  left: boolean,
  up: boolean,
) {
  const x = left ? card.w - body.right - body.w * scale : body.left;
  const y = up ? card.h - body.bottom - body.h * scale : body.top;
  return `circle(${(frame.solid / scale).toFixed(3)}px at ${((frame.cx - x) / scale).toFixed(3)}px ${((frame.cy - y) / scale).toFixed(3)}px)`;
}
