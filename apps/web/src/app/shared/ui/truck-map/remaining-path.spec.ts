import { describe, expect, it } from 'vitest';
import { remainingPath } from './truck-map';

describe('remainingPath', () => {
  const path = [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
  ] as const;

  it('empieza en la proyección del camión y conserva lo que falta', () => {
    const rest = remainingPath(path, [1.5, 0.1]);
    expect(rest[0]![0]).toBeCloseTo(1.5);
    expect(rest[0]![1]).toBeCloseTo(0);
    expect(rest.slice(1)).toEqual([
      [2, 0],
      [3, 0],
    ]);
  });

  it('con el camión en el origen devuelve la ruta completa', () => {
    expect(remainingPath(path, [0, 0])).toHaveLength(path.length);
  });
});
