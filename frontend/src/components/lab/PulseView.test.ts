import { describe, expect, it } from 'vitest';
import type { History } from '../../api.ts';
import { counterSeries } from './PulseView.tsx';

const base = {
  current: [[1, 0], [2, 3]],
  previous: [[0, 1], [1, 2]],
} as unknown as History;

describe('serie de un contador (counterSeries)', () => {
  it('la del total viene siempre', () => {
    expect(counterSeries(base, 'totalSignals')).toEqual({ current: base.current, previous: base.previous });
  });

  it('sin History.counters no hay serie de categoría', () => {
    expect(counterSeries(base, 'signalsFashion')).toBeNull();
  });

  it('la de una categoría servida, en los instantes del periodo', () => {
    const data = { ...base, counters: { current: { signalsFashion: [1, 4] }, previous: { signalsFashion: [2] } } } as unknown as History;
    expect(counterSeries(data, 'signalsFashion')).toEqual({ current: [[1, 1], [2, 4]], previous: [[1, 2], [2, 0]] });
  });

  it('una categoría que no se movió va a cero', () => {
    const data = { ...base, counters: { current: { signalsCafes: [1, 1] }, previous: {} } } as unknown as History;
    expect(counterSeries(data, 'signalsFashion')).toEqual({ current: [[1, 0], [2, 0]], previous: [[1, 0], [2, 0]] });
  });

  it('sin periodo anterior, sin serie anterior', () => {
    const data = { ...base, counters: { current: {}, previous: null } } as unknown as History;
    expect(counterSeries(data, 'signalsFashion')).toEqual({ current: [[1, 0], [2, 0]], previous: null });
  });
});
