import { afterEach, describe, expect, it, vi } from 'vitest';
import { Subcategory, StoreRule } from '../../contract/managed/aegis/contract/index.js';
import {
  InsightsCache, buildDatesDescription, buildSharedDescription, describeState, insightsCacheKey, insightsFromModel,
  type MarketInsights,
} from './agent.js';
import type { AegisState } from './contract.js';
import { ZERO_COUNTERS, addContribution, purchaseDates, purchaseDayOf, type Contribution, type DayTable } from './series.js';

const OFFER = { boughtSubcategory: 'decor', where: 'other', offerSubcategory: null, discount: 10 };
const rec = (offer: unknown) => ({ title: 'Haz algo', detail: 'Porque sí.', offer });

describe('insightsFromModel', () => {
  afterEach(() => vi.restoreAllMocks());

  it('un informe sin oferta sale como siempre', () => {
    const out = insightsFromModel({ summary: 'S', trending: ['A: 1'], recommendations: [rec(null), rec(null), rec(null)] });
    expect(out).toEqual({
      summary: 'S',
      trending: ['A: 1'],
      recommendations: [0, 1, 2].map(() => ({ title: 'Haz algo', detail: 'Porque sí.' })),
    });
  });

  it('la oferta válida llega ya con la forma de CampaignJSON', () => {
    const out = insightsFromModel({ summary: 'S', trending: [], recommendations: [rec(null), rec(OFFER), rec(null)] });
    expect(out.recommendations[1]?.offer).toEqual({
      condition: { subcategory: Subcategory.decor, store: StoreRule.other },
      reward: {},
      discount: 10,
    });
    expect(out.recommendations.filter(r => r.offer)).toHaveLength(1);
  });

  it('se queda solo con la primera oferta válida', () => {
    const out = insightsFromModel({ summary: 'S', trending: [], recommendations: [rec(OFFER), rec({ ...OFFER, discount: 20 })] });
    expect(out.recommendations.map(r => r.offer?.discount)).toEqual([10, undefined]);
  });

  it('una oferta inválida se quita y el log dice el campo, no el valor', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const out = insightsFromModel({ summary: 'S', trending: [], recommendations: [rec({ ...OFFER, discount: 90 }), rec(OFFER)] });
    expect(out.recommendations[0]).toEqual({ title: 'Haz algo', detail: 'Porque sí.' });
    expect(out.recommendations[1]?.offer?.discount).toBe(10);
    expect(warn).toHaveBeenCalledWith('[agent] offer proposal rejected: Invalid offer: discount');
  });
});

describe('insightsCacheKey', () => {
  const base = { range: '7d', lang: 'es', store: 'Moda urbana', totalSignals: 10n, compared: true } as const;

  it('el mismo perfil con otras mayúsculas o espacios da la misma clave', () => {
    expect(insightsCacheKey({ ...base, store: '  moda   URBANA ' })).toBe(insightsCacheKey(base));
  });

  it('sin perfil y con perfil vacío es lo mismo', () => {
    expect(insightsCacheKey({ ...base, store: undefined })).toBe(insightsCacheKey({ ...base, store: '' }));
  });

  it.each([
    ['otro rango', { range: '30d' }],
    ['otro idioma', { lang: 'en' }],
    ['otro perfil', { store: 'Cafetería' }],
    ['una compra más', { totalSignals: 11n }],
    ['sin periodo anterior', { compared: false }],
  ] as const)('%s cambia la clave', (_name, change) => {
    expect(insightsCacheKey({ ...base, ...change })).not.toBe(insightsCacheKey(base));
  });

  it('un perfil con comillas o separadores no se confunde con otra combinación', () => {
    const a = insightsCacheKey({ ...base, store: 'a","es' });
    const b = insightsCacheKey({ ...base, store: 'a', lang: 'es' });
    expect(a).not.toBe(b);
  });
});

describe('InsightsCache', () => {
  const REPORT: MarketInsights = { summary: 'S', trending: [], recommendations: [] };

  it('sirve el informe mientras no caduca', async () => {
    const cache = new InsightsCache(1000, 10);
    cache.add('k', Promise.resolve(REPORT), 0);
    expect(await cache.get('k', 999)).toBe(REPORT);
    expect(cache.get('k', 1000)).toBeUndefined();
    expect(cache.size).toBe(0);
  });

  it('un informe que falla se quita', async () => {
    const cache = new InsightsCache(1000, 10);
    const failing = cache.add('k', Promise.reject(new Error('no')), 0);
    await expect(failing).rejects.toThrow('no');
    expect(cache.get('k', 1)).toBeUndefined();
  });

  it('con demasiadas entradas olvida la más antigua', () => {
    const cache = new InsightsCache(1000, 2);
    cache.add('a', Promise.resolve(REPORT), 0);
    cache.add('b', Promise.resolve(REPORT), 1);
    cache.add('c', Promise.resolve(REPORT), 2);
    expect(cache.get('a', 3)).toBeUndefined();
    expect(cache.get('b', 3)).toBeDefined();
    expect(cache.get('c', 3)).toBeDefined();
  });
});

describe('describeState', () => {
  const STATE: AegisState = {
    ...ZERO_COUNTERS,
    signalsFashion: 9n, signalsShoes: 9n, signalsElectronics: 4n, signalsMobile: 4n, totalSignals: 13n,
    ticketsUnder20: 11n, tickets50to100: 12n, buysSaturday: 13n, buysMonday: 14n, age25to34: 15n, avg20to50: 16n,
  };

  it('añade las cinco distribuciones de lo compartido con sus cifras', () => {
    const text = describeState(STATE, 'en', null);
    for (const n of ['11', '12', '13', '14', '15', '16']) expect(text).toContain(`: ${n}`);
    expect(text).toContain('Saturday: 13');
    expect(text).toContain('Monday: 14');
    expect(text).toContain('25 to 34: 15');
  });

  it('dice qué está demostrado con el recibo, qué declara el cliente y qué calcula su móvil', () => {
    const text = buildSharedDescription(STATE, 'en');
    expect(text).toMatch(/Ticket amount, proven from the receipt sealed by the store/);
    expect(text).toMatch(/Day of the week, proven/);
    expect(text).not.toMatch(/Time of day/);
    expect(text).toMatch(/Age, declared by the shopper and NOT verified/);
    expect(text).toMatch(/average ticket, computed on the shopper's device from their own receipts and NOT proven on-chain/);
    expect(text).not.toMatch(/average ticket, declared/);
    expect(buildSharedDescription(STATE, 'es')).toMatch(/Edad, declarada por el cliente y NO verificada/);
  });

  it('con sector, los productos son solo los suyos y lo compartido sigue siendo de toda la red', () => {
    const text = describeState(STATE, 'es', 'fashion');
    expect(text).toContain('MODA (9 señales)');
    expect(text).not.toContain('ELECTRÓNICA');
    expect(text).not.toContain('Móvil');
    expect(text).toMatch(/toda la red Aegis, todas las categorías juntas/);
    expect(text).toContain('Sábado: 13');
  });
});

describe('buildDatesDescription', () => {
  // Lunes 23-11-2026 a mediodía.
  const NOW = Date.UTC(2026, 10, 23, 12);
  const TODAY = purchaseDayOf(NOW);
  // Dos compras con fecha: 3 de calzado hoy y 5 móviles hace dos días.
  const dated = (day: number, sub: number, qty: number): Contribution => ({
    day: TODAY, units: Array.from({ length: 25 }, (_, i) => (i === sub ? qty : 0)), dated: [[day, sub, qty]],
    signals: 1, datedSignals: 1, bands: Array.from({ length: 23 }, () => 0),
  });
  const table: DayTable = new Map();
  addContribution(table, dated(TODAY, Subcategory.footwear, 3));
  addContribution(table, dated(TODAY - 2, Subcategory.mobile, 5));
  const dates = purchaseDates({ table, demo: null, since: NOW - 100 * 86_400_000, publishedAfter: () => [] }, '7d', NOW);

  it('da las unidades por producto y por día, y avisa de que los últimos días aún crecen', () => {
    const text = buildDatesDescription(dates, 'en', null);
    expect(text).toContain('Mobile: 5 | Footwear: 3');
    expect(text).toContain('Sat 21 Nov: 5 | Mon 23 Nov: 3');
    expect(text).toMatch(/can still grow/);
  });

  it('con sector, solo sus productos y los días de todas las categorías juntas', () => {
    const text = buildDatesDescription(dates, 'es', 'sports');
    expect(text).toContain('Calzado deportivo: 3');
    expect(text).not.toContain('Móvil');
    expect(text).toMatch(/todas las categorías de producto juntas/);
  });
});
