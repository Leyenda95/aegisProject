import { describe, expect, it } from 'vitest';
import { SUBCATEGORY_INDEX } from './api.ts';
import {
  demandGap, isActive, offersBySubcategory, storeRows, topOffers, worthAnOffer,
  type CampaignLike,
} from './demand.ts';
import type { CategoryRow, SubcategoryRow } from './sectors.ts';

const NOW = 1_000;

function camp(id: string, over: Partial<CampaignLike> = {}): CampaignLike {
  return { id, store: 's1', reward: { subcategory: 6 }, discount: 10, expiry: '0', applications: 0, ...over };
}

function sub(subcategory: string, change: number | null, units = 10): SubcategoryRow {
  return { field: 'signalsShoes', units, share: 0, change, byRange: {}, subcategory, category: 'fashion' };
}

function cat(subs: SubcategoryRow[]): CategoryRow {
  return { field: 'signalsFashion', units: 0, share: 0, change: null, byRange: {}, category: 'fashion', subcategories: subs };
}

describe('oferta activa (isActive)', () => {
  it('"0" no caduca; si no, cuenta que caduque después de ahora', () => {
    expect(isActive({ expiry: '0' }, NOW)).toBe(true);
    expect(isActive({ expiry: '1001' }, NOW)).toBe(true);
    expect(isActive({ expiry: '1000' }, NOW)).toBe(false);
    expect(isActive({ expiry: '5' }, NOW)).toBe(false);
  });
});

describe('ofertas por subcategoría (offersBySubcategory)', () => {
  it('el índice 6 es shoes', () => {
    expect(SUBCATEGORY_INDEX[6]).toBe('shoes');
  });

  it('cuenta las activas y se salta caducadas y las de toda la tienda', () => {
    const out = offersBySubcategory([
      camp('1'),
      camp('2', { expiry: '2000' }),
      camp('3', { expiry: '500' }),
      camp('4', { reward: {} }),
      camp('5', { reward: { subcategory: 7 } }),
    ], NOW);
    expect(out).toEqual({ shoes: 2, tops: 1 });
  });

  it('un índice desconocido no cuenta', () => {
    expect(offersBySubcategory([camp('1', { reward: { subcategory: 999 } })], NOW)).toEqual({});
  });
});

describe('demanda sin oferta (demandGap)', () => {
  const rows = [cat([
    sub('shoes', 0.2), sub('tops', 0.5), sub('bottoms', null), sub('other', 0.9), sub('accessories', 0.1),
  ])];

  it('excluye "other" y las filas sin variación', () => {
    const names = demandGap(rows, {}).map(r => r.subcategory);
    expect(names).not.toContain('other');
    expect(names).not.toContain('bottoms');
  });

  it('primero las que tienen menos ofertas y, entre ellas, las que más suben', () => {
    const out = demandGap(rows, { tops: 2, shoes: 1 });
    expect(out.map(r => [r.subcategory, r.offers])).toEqual([['accessories', 0], ['shoes', 1], ['tops', 2]]);
    expect(demandGap(rows, {}).map(r => r.subcategory)).toEqual(['tops', 'shoes', 'accessories']);
  });

  it('respeta el límite y junta varias categorías', () => {
    const more = [...rows, { ...cat([{ ...sub('mobile', 0.3), category: 'electronics' as const }]), category: 'electronics' as const }];
    expect(demandGap(more, {}, 2).map(r => r.subcategory)).toEqual(['tops', 'mobile']);
    expect(demandGap(more, {}).length).toBe(4);
  });
});

describe('merece una oferta (worthAnOffer)', () => {
  it('solo sin ofertas y con una subida de más del 3 %', () => {
    expect(worthAnOffer({ offers: 0, change: 0.04 })).toBe(true);
    expect(worthAnOffer({ offers: 0, change: 0.03 })).toBe(false);
    expect(worthAnOffer({ offers: 0, change: -0.2 })).toBe(false);
    expect(worthAnOffer({ offers: 0, change: null })).toBe(false);
    expect(worthAnOffer({ offers: 1, change: 0.5 })).toBe(false);
  });
});

describe('ofertas más solicitadas (topOffers)', () => {
  it('de más a menos solicitudes y, a igualdad, el id mayor primero', () => {
    const list = [camp('1', { applications: 5 }), camp('2', { applications: 9 }), camp('3', { applications: 5 }), camp('10', { applications: 5 })];
    expect(topOffers(list).map(c => c.id)).toEqual(['2', '10', '3', '1']);
  });

  it('respeta el límite y no toca la lista original', () => {
    const list = [camp('1', { applications: 1 }), camp('2', { applications: 2 }), camp('3', { applications: 3 })];
    expect(topOffers(list, 2).map(c => c.id)).toEqual(['3', '2']);
    expect(list.map(c => c.id)).toEqual(['1', '2', '3']);
  });
});

describe('una fila por tienda (storeRows)', () => {
  it('incluye las conocidas sin ofertas y las desconocidas con ofertas, por solicitudes', () => {
    const out = storeRows(
      [camp('1', { store: 'known', applications: 3 }), camp('2', { store: 'known', applications: 2 }), camp('3', { store: 'ghost', applications: 7 })],
      [{ publicKey: 'known', reviews: 4, stars: 18 }, { publicKey: 'idle', reviews: 2, stars: 9 }],
    );
    expect(out).toEqual([
      { store: 'ghost', offers: 1, applications: 7, reviews: 0, stars: 0 },
      { store: 'known', offers: 2, applications: 5, reviews: 4, stars: 18 },
      { store: 'idle', offers: 0, applications: 0, reviews: 2, stars: 9 },
    ]);
  });

  it('a igualdad de solicitudes, más reseñas primero', () => {
    const out = storeRows([], [{ publicKey: 'x', reviews: 1, stars: 5 }, { publicKey: 'y', reviews: 3, stars: 9 }]);
    expect(out.map(r => r.store)).toEqual(['y', 'x']);
  });
});
