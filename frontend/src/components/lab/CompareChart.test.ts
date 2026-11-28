import { describe, expect, it } from 'vitest';
import { niceMax } from './CompareChart.tsx';

describe('escala redonda del gráfico (niceMax)', () => {
  it('con máximos pequeños, un tick por unidad', () => {
    expect(niceMax(0)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceMax(3)).toEqual({ max: 3, ticks: [0, 1, 2, 3] });
  });

  it('con máximos grandes, el techo cubre el máximo con pocos ticks', () => {
    for (const m of [6, 17, 230, 1824, 99999]) {
      const { max, ticks } = niceMax(m);
      expect(max).toBeGreaterThanOrEqual(m);
      expect(ticks[0]).toBe(0);
      expect(ticks.at(-1)).toBe(max);
      expect(ticks.length).toBeGreaterThanOrEqual(4);
      expect(ticks.length).toBeLessThanOrEqual(6);
    }
  });
});
