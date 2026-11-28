import { describe, expect, it } from 'vitest';
import { feedLines, sharedOf } from './LiveFeed.tsx';

describe('qué trae una transacción (feedLines)', () => {
  it('las subcategorías que subieron, con sus unidades, en el orden del catálogo', () => {
    const lines = feedLines({ delta: { signalsTops: '2', signalsMobile: '1', totalSignals: '3' } });
    expect(lines).toEqual([
      { category: 'electronics', subcategory: 'mobile', qty: 1 },
      { category: 'fashion', subcategory: 'tops', qty: 2 },
    ]);
  });

  it('sin subcategorías, nada', () => {
    expect(feedLines({ delta: { totalSignals: '1' } })).toEqual([]);
  });
});

describe('lo que una señal compartió (sharedOf)', () => {
  it('un tramo por familia: su posición', () => {
    expect(sharedOf({ tickets50to100: '1', buysFriday: '1', age25to34: '1', avgOver300: '1' }))
      .toEqual({ amount: 2, weekday: 5, age: 1, avg: 4 });
  });

  it('dos tramos de la misma familia no son una sola señal: null', () => {
    const shared = sharedOf({ ticketsUnder20: '1', tickets20to50: '1', buysMonday: '1' });
    expect(shared.amount).toBeNull();
    expect(shared.weekday).toBe(1);
  });

  it('sin nada compartido, todo null', () => {
    expect(sharedOf({})).toEqual({ amount: null, weekday: null, age: null, avg: null });
  });
});
