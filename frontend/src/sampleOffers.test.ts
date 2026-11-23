import { describe, expect, it } from 'vitest';
import { STORE_RULES } from './api.ts';
import { describeCondition, describeReward, storeName } from './offers.ts';
import type { StoreId } from './rewards.ts';
import { sampleOffers } from './sampleOffers.ts';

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
