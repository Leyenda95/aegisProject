import { describe, expect, it } from 'vitest';
import { STORE_RULES } from './api.ts';
import { describeCondition, describeReward, storeName } from './offers.ts';
import type { StoreId } from './rewards.ts';
import { missingSampleOffers, sampleOffers } from './sampleOffers.ts';

const NOW = Date.UTC(2026, 10, 23);
const IDS: StoreId[] = ['a', 'b', 'c', 'd', 'e'];

describe('ofertas de muestra', () => {
  const offers = sampleOffers(NOW);

  it('las publican las cinco tiendas de la demo', () => {
    expect(new Set(offers.map(o => o.store))).toEqual(new Set(IDS));
  });

  it('hay una que pide solo una compra verificada en otra tienda, y no es de la caja', () => {
    const open = offers.filter(o => JSON.stringify(o.condition) === JSON.stringify({ store: STORE_RULES.indexOf('other') }));
    expect(open).toHaveLength(1);
    expect(open[0]!.store).not.toBe('a');
  });

  it('cada una se lee en palabras, con un descuento válido', () => {
    for (const offer of offers) {
      expect(describeCondition(offer.condition, 'es').length).toBeGreaterThan(0);
      expect(describeReward(offer.reward, 'es')).not.toBe('');
      expect(offer.discount).toBeGreaterThan(0);
      expect(offer.discount).toBeLessThanOrEqual(100);
      if (offer.condition.subcategory !== undefined) expect(offer.condition.subcategory).toBeGreaterThanOrEqual(0);
      if (offer.reward.subcategory !== undefined) expect(offer.reward.subcategory).toBeGreaterThanOrEqual(0);
      if (offer.condition.color !== undefined) expect(offer.condition.color).toBeGreaterThan(0);
    }
  });
});

describe('el nombre de las cinco tiendas', () => {
  const stores = IDS.map(id => ({ id, publicKey: `${id}${id}` }));

  it('cada tienda de la demo tiene el suyo', () => {
    expect(IDS.map(id => storeName(`${id}${id}`, stores, 'es'))).toEqual([
      'Galerías Robles', 'Bazar Olmo', 'Deportes Cierzo', 'Calzados Marina', 'La Percha',
    ]);
  });
});

describe('las ofertas de muestra que faltan por publicar', () => {
  const stores = IDS.map(id => ({ id, publicKey: `${id}${id}`.repeat(32) }));
  const offers = sampleOffers(NOW);
  // Una oferta de muestra tal y como la devuelve GET /campaigns tras publicarla.
  const published = (i: number, changes: Record<string, unknown> = {}) => {
    const o = offers[i]!;
    return { store: stores.find(s => s.id === o.store)!.publicKey, condition: o.condition, reward: o.reward, discount: o.discount, ...changes };
  };

  it('sin nada publicado faltan todas, en su orden', () => {
    expect(missingSampleOffers(offers, [], stores)).toEqual(offers);
  });

  it('con todas publicadas no falta ninguna, también si la fecha de purchasedAfter es la de otra carga', () => {
    const all = offers.map((_, i) => published(i));
    const later = sampleOffers(NOW + 5 * 86_400_000);
    expect(missingSampleOffers(later, all, stores)).toEqual([]);
  });

  it('las ofertas de los visitantes no cuentan: la carga sigue por las de muestra que faltan', () => {
    const visitor = { store: stores[0]!.publicKey, condition: {}, reward: {}, discount: 30 };
    const result = missingSampleOffers(offers, [visitor, visitor, visitor, published(0)], stores);
    expect(result).toEqual(offers.slice(1));
  });

  it('una oferta de otra tienda, con otro descuento o con otro premio no cuenta como la de muestra', () => {
    const other = stores.find(s => s.id === 'e')!.publicKey;
    expect(missingSampleOffers(offers, [published(0, { store: other })], stores)).toContainEqual(offers[0]);
    expect(missingSampleOffers(offers, [published(0, { discount: 11 })], stores)).toContainEqual(offers[0]);
    expect(missingSampleOffers(offers, [published(1, { reward: {} })], stores)).toContainEqual(offers[1]);
  });

  it('una publicada cubre una sola de muestra', () => {
    const twice = [offers[0]!, offers[0]!];
    expect(missingSampleOffers(twice, [published(0)], stores)).toEqual([offers[0]]);
  });

  it('el orden de los campos de la condición no importa', () => {
    const i = offers.findIndex(o => o.condition.subcategory !== undefined && o.condition.store !== undefined);
    const { subcategory, ...rest } = offers[i]!.condition;
    const reordered = published(i, { condition: { ...rest, subcategory } });
    expect(missingSampleOffers(offers, [reordered], stores)).not.toContainEqual(offers[i]);
  });
});
