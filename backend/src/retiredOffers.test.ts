import { describe, expect, it } from 'vitest';
import { isRetiredOffer } from './retiredOffers.js';

const keyOf = (id: string) => `KEY-${id}`;
const offer = { store: 'key-b', condition: { subcategory: 20, store: 2 }, reward: { subcategory: 22 }, discount: 15, expiry: '0' };

describe('ofertas de muestra de antes (isRetiredOffer)', () => {
  it('reconoce una por su tienda, condición, premio y descuento, sin caducidad', () => {
    expect(isRetiredOffer(offer, keyOf)).toBe(true);
    expect(isRetiredOffer({ ...offer, condition: { ...offer.condition, purchasedAfter: '1' } }, keyOf)).toBe(false);
    // La de la tienda d pedía comprar desde una fecha: basta con que la tenga.
    expect(isRetiredOffer({ store: 'KEY-d', condition: { subcategory: 8, store: 2, purchasedAfter: '123' }, reward: { subcategory: 6 }, discount: 15, expiry: '0' }, keyOf)).toBe(true);
  });

  it('una con caducidad, de otra tienda o con otro descuento no lo es', () => {
    expect(isRetiredOffer({ ...offer, expiry: '1' }, keyOf)).toBe(false);
    expect(isRetiredOffer({ ...offer, store: 'KEY-a' }, keyOf)).toBe(false);
    expect(isRetiredOffer({ ...offer, discount: 10 }, keyOf)).toBe(false);
    expect(isRetiredOffer(offer, () => '')).toBe(false);
  });
});
