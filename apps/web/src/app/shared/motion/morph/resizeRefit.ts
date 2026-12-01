// Reajuste de la tarjeta al cambiar de tamaño (Arcadia).
export function createResizeRefit(refit: () => void) {
  let frame: number | null = null;
  return {
    request() {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        refit();
      });
    },
    cancel() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    },
  };
}
