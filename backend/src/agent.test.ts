import { afterEach, describe, expect, it, vi } from 'vitest';
import { Subcategory, StoreRule } from '../../contract/managed/aegis/contract/index.js';
import { insightsFromModel } from './agent.js';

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
