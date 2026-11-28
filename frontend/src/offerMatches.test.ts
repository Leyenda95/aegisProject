import { describe, expect, it } from 'vitest';
import type { CampaignJSON } from '../../contract/offer.ts';
import type { ReceiptJSON } from '../../contract/receipt.ts';
import { STORE_RULES, SUBCATEGORY_INDEX } from './api.ts';
import type { Coupon } from './coupons.ts';
import { coversAll, matchOffers, offerChecks, offersWithStatus, previousIfSameVault, type Matches } from './offerMatches.ts';
import { clauseParts } from './offers.ts';
import type { VaultEntry } from './vault.ts';

const STORE_A = 'aa'.repeat(32);
const STORE_B = 'bb'.repeat(32);
const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);

const receipt = (nonce: string, subcategory: string): ReceiptJSON => ({
  store: STORE_A, timestamp: '1700000000000', nonce: nonce.repeat(32),
  lines: [{ subcategory: sub(subcategory), color: 0, sizeScale: 0, size: 0, qty: 1, amount: '4900' }],
});

const entry = (r: ReceiptJSON, published: boolean): VaultEntry =>
  ({ receipt: r, receivedAt: 1, ...(published ? { publishedAt: 2 } : {}) });

const campaign = (id: string, condition: CampaignJSON['condition']): CampaignJSON =>
  ({ id, store: STORE_B, condition, reward: {}, discount: 15, expiry: '0', applications: 0 });

describe('qué ofertas cumple el cliente (matchOffers)', () => {
  const trousers = receipt('01', 'bottoms');
  const trainers = receipt('02', 'footwear');
  const forTrousers = campaign('0', { subcategory: sub('bottoms') });
  const forTrainers = campaign('1', { subcategory: sub('footwear') });
  const forTops = campaign('2', { subcategory: sub('tops') });

  it('sin ofertas o sin tickets no calcula nada', async () => {
    expect(await matchOffers([], [entry(trousers, true)])).toEqual({});
    expect(await matchOffers([forTrousers], [])).toEqual({});
  });

  it('separa la compra con la señal publicada de la pendiente', async () => {
    const matches = await matchOffers([forTrousers, forTrainers, forTops], [entry(trousers, true), entry(trainers, false)]);
    expect(matches['0']).toEqual({ published: trousers, pending: null });
    expect(matches['1']).toEqual({ published: null, pending: trainers });
    expect(matches['2']).toEqual({ published: null, pending: null });
  });

  it('"en otra tienda" no la cumple una compra en la tienda que publica la oferta', async () => {
    const elsewhere = { subcategory: sub('bottoms'), store: STORE_RULES.indexOf('other') };
    expect((await matchOffers([campaign('0', elsewhere)], [entry(trousers, true)]))['0'].published).toBe(trousers);
    const sameStore = { ...campaign('0', elsewhere), store: STORE_A };
    expect((await matchOffers([sameStore], [entry(trousers, true)]))['0'].published).toBeNull();
  });
});

describe('el estado de cada oferta para el cliente (offersWithStatus)', () => {
  const trousers = receipt('01', 'bottoms');
  const forTrousers = campaign('0', { subcategory: sub('bottoms') });
  const coupon = (campaignId: string, redeemedAt?: number): Coupon => ({
    campaignId, key: 'k', store: STORE_B, discount: 15, receiptNonce: trousers.nonce, appliedAt: 1,
    ...(redeemedAt ? { redeemedAt } : {}),
  });

  it('una oferta a la que ya aplicó sale con su cupón, no como "la cumples"', async () => {
    const matches = await matchOffers([forTrousers], [entry(trousers, true)]);
    const [open] = offersWithStatus([forTrousers], matches, [], 0);
    expect(open.status).toBe('eligible');
    expect(open.receipt?.nonce).toBe(trousers.nonce);
    expect(offersWithStatus([forTrousers], matches, [coupon('0')], 0)[0].coupon?.campaignId).toBe('0');
    expect(offersWithStatus([forTrousers], matches, [coupon('0')], 0)[0].status).toBe('coupon');
    expect(offersWithStatus([forTrousers], matches, [coupon('0', 5)], 0)[0].status).toBe('redeemed');
  });

  it('sin cálculo aún, ninguna oferta se da por cumplida; el cupón de otra oferta no cuenta', () => {
    expect(offersWithStatus([forTrousers], undefined, [coupon('9')], 0)[0].status).toBe('notYet');
  });
});

describe('qué requisitos de una oferta cumple el cliente (offerChecks)', () => {
  const condition = { subcategory: sub('bottoms'), minAmount: '4000' };

  it('sin tickets, ningún requisito, con la longitud de los requisitos de la oferta', async () => {
    expect(await offerChecks(campaign('0', condition), [])).toEqual([false, false, false]);
    expect(await offerChecks(campaign('0', {}), [])).toEqual([false]);
    expect((await offerChecks(campaign('0', condition), [])).length).toBe(clauseParts(condition).length);
  });

  it('con tickets, usa la línea que más se acerca, publicada o no', async () => {
    const trousers = receipt('01', 'bottoms');
    const trainers = receipt('02', 'footwear');
    expect(await offerChecks(campaign('0', condition), [entry(trainers, true), entry(trousers, false)])).toEqual([true, true, true]);
  });

  it('marca solo lo que cumple la mejor línea', async () => {
    const cheap: ReceiptJSON = { ...receipt('01', 'bottoms'), lines: [{ ...receipt('01', 'bottoms').lines[0], amount: '1000' }] };
    expect(await offerChecks(campaign('0', condition), [entry(cheap, true)])).toEqual([true, false, true]);
  });

  it('una oferta sin requisitos se cumple con cualquier ticket', async () => {
    expect(await offerChecks(campaign('0', {}), [entry(receipt('01', 'footwear'), false)])).toEqual([true]);
  });
});

describe('el resultado anterior mientras cambia la lista de ofertas', () => {
  const previous: Matches = { '0': { published: null, pending: null } };

  it('se conserva si los tickets son los mismos, no si cambiaron', () => {
    expect(previousIfSameVault(previous, ['offer-matches', '0', 'v1'], 'v1')).toBe(previous);
    expect(previousIfSameVault(previous, ['offer-matches', '0', 'v1'], 'v2')).toBeUndefined();
    expect(previousIfSameVault(undefined, undefined, 'v1')).toBeUndefined();
  });

  it('solo cuenta como completo si cubre todas las ofertas de la lista', () => {
    const first = campaign('0', { subcategory: sub('bottoms') });
    const added = campaign('1', { subcategory: sub('footwear') });
    expect(coversAll([first], previous)).toBe(true);
    expect(coversAll([first, added], previous)).toBe(false);
    expect(coversAll([], undefined)).toBe(false);
  });
});
