import { describe, expect, it } from 'vitest';
import type { History, MarketPeriod } from './api.ts';
import { activeOffers, activityFigures, flowSpark, levelSpark } from './activityFigures.ts';
import type { CampaignJSON } from './rewards.ts';

const NOW = 1_000_000_000_000;
const DAY = 86_400_000;

const campaign = (id: string, store: string, expiry: string, applications = 0, publishedAt?: number): CampaignJSON => ({
  id, store, condition: {}, reward: {}, discount: 10, expiry, applications, ...(publishedAt !== undefined ? { publishedAt } : {}),
});
const CAMPAIGNS = [
  campaign('0', 'AA', String(NOW + DAY), 3, NOW - 2 * DAY),
  campaign('1', 'aa', '0', 1, NOW - 40 * DAY),
  campaign('2', 'BB', String(NOW - DAY), 2),
];

const period = (over: Partial<MarketPeriod>): MarketPeriod => ({
  firstDay: 0, lastDay: 6, sealed: [], stores: [], storesBefore: 0, active: [], activeBefore: 0, published: [], applications: [], redeemed: [], ...over,
});

const base = {
  range: '7d', from: NOW - 6.5 * DAY, to: NOW, span: 7 * DAY, since: 0,
  current: [], previous: null,
  totals: { current: {}, previous: {} }, demo: { current: '0', previous: '0' },
  ledger: { published: '90', sealed: '100', stores: '10', couponsIssued: '8', couponsRedeemed: '3' },
  signals: { current: [10, 10, 10, 10, 10, 10, 10], previous: [5, 5, 5, 5, 5, 5, 5.5] },
} as unknown as History;

const withMarket = {
  ...base,
  market: {
    current: period({
      sealed: [11, 11, 11, 11, 11, 11, 4], stores: [100, 100, 101, 102, 102, 103, 104], storesBefore: 80,
      active: [20, 21, 22, 22, 21, 20, 99], activeBefore: 1, published: [1, 0, 2, 0, 0, 1, 2],
      applications: [1, 0, 1, 1, 0, 1, 3], redeemed: [0, 0, 1, 0, 1, 0, 1],
    }),
    previous: period({ applications: [1, 1, 1, 0, 0, 0, 1], redeemed: [0, 0, 0, 0, 0, 1, 0] }),
    storesWithOffer: 1,
    totals: { stores: 104, applications: 500, redeemed: 200 },
  },
} as History;

describe('activityFigures, con el mercado generado', () => {
  const f = activityFigures(withMarket, CAMPAIGNS, NOW, true);

  it('las señales y los recibos sellados del periodo, con su variación', () => {
    expect(f.signals.value).toBe(70);
    expect(f.signals.change).toBeCloseTo(70 / 36 - 1);
    expect(f.sealed).toBe(70);
    expect(f.signals.foot).toBeCloseTo(100);
    expect(f.signals.spark).toEqual([10, 10, 10, 10, 10, 10, 10]);
  });

  it('las tiendas de hoy, las nuevas del periodo (no un porcentaje) y cuántas tienen oferta activa (como el catálogo)', () => {
    expect(f.stores!.value).toBe(104);
    expect(f.stores!.change).toBeNull();
    expect(f.stores!.added).toBe(24);
    // AA y aa son la misma tienda; la de BB caducó.
    expect(f.stores!.foot).toBe(1);
  });

  it('las ofertas activas son las del catálogo, también el último punto de la minigráfica', () => {
    expect(f.offers.value).toBe(2);
    expect(f.offers.change).toBeCloseTo(1);
    expect(f.offers.spark.at(-1)).toBe(2);
    expect(f.offers.foot).toBe(6);
  });

  it('solicitudes y canjes del periodo, frente al anterior, con su proporción', () => {
    expect(f.applications.value).toBe(7);
    expect(f.applications.change).toBeCloseTo(7 / 4 - 1);
    expect(f.applications.foot).toBeCloseTo(10);
    expect(f.redeemed!.value).toBe(3);
    expect(f.redeemed!.change).toBeCloseTo(2);
    expect(f.redeemed!.foot).toBeCloseTo((3 / 7) * 100);
    expect(f.issued).toBe(7);
  });

  it('sin comparar, ninguna variación', () => {
    const g = activityFigures(withMarket, CAMPAIGNS, NOW, false);
    expect([g.signals, g.stores, g.offers, g.applications, g.redeemed].map((x) => x!.change)).toEqual([null, null, null, null, null]);
    expect(g.stores!.added).toBeNull();
  });
});

describe('activityFigures, sin mercado generado (en local)', () => {
  const f = activityFigures(base, CAMPAIGNS, NOW, true);

  it('las señales del periodo; lo demás, del estado actual, sin variación ni minigráfica', () => {
    expect(f.signals.value).toBe(70);
    expect(f.signals.foot).toBeNull();
    expect(f.stores).toEqual({ value: 10, change: null, spark: [], foot: 1 });
    expect(f.offers).toEqual({ value: 2, change: null, spark: [], foot: 1 });
    expect(f.applications.value).toBe(6);
    expect(f.applications.foot).toBeCloseTo((6 / 90) * 100);
    expect(f.redeemed!.value).toBe(3);
    expect(f.redeemed!.foot).toBeCloseTo((3 / 8) * 100);
  });

  it('sin los recuentos del estado, tiendas y canjes no se saben (no 0)', () => {
    const g = activityFigures({ ...base, ledger: null } as History, CAMPAIGNS, NOW, true);
    expect(g.stores).toBeNull();
    expect(g.redeemed).toBeNull();
    expect(g.offers.value).toBe(2);
  });

  it('con un backend anterior sin señales por día, las publicadas del estado', () => {
    const old = { ...base, signals: undefined } as History;
    expect(activityFigures(old, [], NOW, true).signals).toEqual({ value: 90, change: null, spark: [], foot: null });
  });
});

describe('minigráficas por tramos', () => {
  it('lo que pasa se suma por tramo; lo que se tiene, el final de cada uno', () => {
    expect(flowSpark([1, 2, 3, 4, 5, 6, 7, 8, 9], 7)).toEqual([28, 17]);
    expect(levelSpark([1, 2, 3, 4, 5, 6, 7, 8, 9], 7)).toEqual([7, 9]);
    expect(flowSpark([1, 2], 1)).toEqual([1, 2]);
  });

  it('ofertas activas: sin caducidad o que caducan después', () => {
    expect(activeOffers(CAMPAIGNS, NOW).map((c) => c.id)).toEqual(['0', '1']);
  });
});
