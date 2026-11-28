import { describe, expect, it } from 'vitest';
import { hasId, publicSetsFromJSON, redeemedCampaigns } from './publicSets.ts';

const A = 'ab'.repeat(32);
const B = 'cd'.repeat(32);

describe('publicSetsFromJSON', () => {
  it('lee los tres conjuntos en minúsculas', () => {
    const sets = publicSetsFromJSON({ usedReceipts: [A.toUpperCase()], coupons: [A, B], redeemedCoupons: [B] });
    expect([...sets.usedReceipts]).toEqual([A]);
    expect([...sets.coupons]).toEqual([A, B]);
    expect([...sets.redeemedCoupons]).toEqual([B]);
  });

  it('lo que no es una lista de textos cuenta como vacío', () => {
    const sets = publicSetsFromJSON({ usedReceipts: 'x', coupons: [1, A], redeemedCoupons: null });
    expect(sets.usedReceipts.size).toBe(0);
    expect([...sets.coupons]).toEqual([A]);
    expect(sets.redeemedCoupons.size).toBe(0);
    expect(publicSetsFromJSON(null).coupons.size).toBe(0);
  });
});

describe('hasId', () => {
  it('compara sin distinguir mayúsculas', () => {
    const sets = publicSetsFromJSON({ usedReceipts: [A] });
    expect(hasId(sets.usedReceipts, A.toUpperCase())).toBe(true);
    expect(hasId(sets.usedReceipts, B)).toBe(false);
  });
});

describe('redeemedCampaigns', () => {
  it('devuelve las campañas de los cupones abiertos ya canjeados', () => {
    const sets = publicSetsFromJSON({ coupons: [A, B], redeemedCoupons: [B] });
    expect(redeemedCampaigns([{ campaignId: '1', couponId: A }, { campaignId: '2', couponId: B }], sets)).toEqual(['2']);
    expect(redeemedCampaigns([], sets)).toEqual([]);
  });
});
