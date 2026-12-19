import { describe, expect, it } from 'vitest';
import { carry } from './hooks/useMotion.ts';

describe('la velocidad que arrastra un paso interrumpido (carry)', () => {
  it('suma a cada cifra lo que la separa de la otra, k veces', () => {
    expect(carry(10, 8, 2)).toBe(14);
    expect(carry({ x: 1, ys: [2, 4], on: true }, { x: 0, ys: [2, 3], on: true }, 3)).toEqual({ x: 4, ys: [2, 7], on: true });
  });

  it('si no tienen la misma forma se queda la primera', () => {
    expect(carry([1, 2], [1], 5)).toEqual([1, 2]);
    expect(carry({ id: 'a', at: 4 }, { id: 'b', at: 0 }, 5)).toEqual({ id: 'a', at: 4 });
    expect(carry({ n: 3 as number | null }, { n: null }, 5)).toEqual({ n: 3 });
    expect(carry(2, Number.NaN, 5)).toBe(2);
  });
});
