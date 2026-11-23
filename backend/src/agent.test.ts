import { afterEach, describe, expect, it, vi } from 'vitest';
import { Subcategory, StoreRule } from '../../contract/managed/aegis/contract/index.js';
import { InsightsCache, insightsCacheKey, insightsFromModel, type MarketInsights } from './agent.js';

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
