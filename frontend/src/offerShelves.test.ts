import { describe, expect, it } from 'vitest';
import { SUBCATEGORY_INDEX } from './api.ts';
import type { CatalogCampaign, CatalogOffer } from './offerCatalog.ts';
import type { OfferStatus } from './offers.ts';
import {
  catalogShelves, chosenShelf, cornerTag, featuredOffer, inLastDays, missingClauses, newestIds, topOffers, visibleShelves,
} from './offerShelves.ts';

const DAY = 86_400_000;
const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);

const offer = (id: string, status: OfferStatus = 'notYet', extra: Partial<CatalogCampaign> = {}): CatalogOffer =>
  ({ campaign: { id, store: 'aa', reward: {}, discount: 10, expiry: '0', applications: 0, ...extra }, status });
const ids = (list: readonly CatalogOffer[]) => list.map(o => o.campaign.id);

describe('las más pedidas (topOffers)', () => {
  it('de más a menos solicitudes y, a igualdad, la más nueva', () => {
    const list = [offer('1', 'notYet', { applications: 3 }), offer('2', 'notYet', { applications: 9 }), offer('3', 'notYet', { applications: 3 })];
    expect(ids(topOffers(list))).toEqual(['2', '3', '1']);
  });

  it('sin solicitudes no entran', () => {
    expect(ids(topOffers([offer('1'), offer('2', 'notYet', { applications: 1 })]))).toEqual(['2']);
  });

  it('como mucho diez', () => {
    const list = Array.from({ length: 14 }, (_, i) => offer(String(i), 'notYet', { applications: i + 1 }));
    const top = topOffers(list);
    expect(top).toHaveLength(10);
    expect(top[0].campaign.id).toBe('13');
  });

  it('no modifica la lista original', () => {
    const list = [offer('1', 'notYet', { applications: 1 }), offer('2', 'notYet', { applications: 5 })];
    topOffers(list);
    expect(ids(list)).toEqual(['1', '2']);
  });
});

describe('las filas del catálogo (catalogShelves)', () => {
  const shoes = offer('1', 'eligible', { reward: { subcategory: sub('shoes') }, applications: 2 });
  const tops = offer('2', 'notYet', { reward: { subcategory: sub('tops') } });
  const footwear = offer('3', 'coupon', { reward: { subcategory: sub('footwear') }, applications: 5 });
  const whole = offer('4', 'publishFirst');
  const redeemed = offer('5', 'redeemed', { reward: { subcategory: sub('groceries') } });
  const all = [shoes, tops, footwear, whole, redeemed];

  it('sin ofertas, ninguna fila', () => {
    expect(catalogShelves([], true)).toEqual([]);
  });

  it('«Para ti», las más pedidas, una por categoría en su orden y al final las de toda la tienda', () => {
    const shelves = catalogShelves(all, true);
    expect(shelves.map(s => s.id)).toEqual(['forYou', 'top', 'fashion', 'food', 'sports', 'whole']);
    expect(ids(shelves[1].offers)).toEqual(['3', '1']);
    expect(ids(shelves[2].offers)).toEqual(['1', '2']);
    expect(ids(shelves[5].offers)).toEqual(['4']);
  });

  it('«Para ti» lleva lo accionable en el orden del móvil, y esas ofertas salen también en su categoría', () => {
    const [forYou, ...rest] = catalogShelves(all, true);
    expect(ids(forYou.offers)).toEqual(['3', '1', '4']);
    expect(rest.find(s => s.id === 'sports')?.offers).toEqual([footwear]);
  });

  it('sin el dispositivo al día, no hay «Para ti»', () => {
    expect(catalogShelves(all, false).map(s => s.id)).toEqual(['top', 'fashion', 'food', 'sports', 'whole']);
  });

  it('sin nada accionable ni solicitudes, solo las de categoría', () => {
    expect(catalogShelves([tops, redeemed], true).map(s => s.id)).toEqual(['fashion', 'food']);
  });

  it('cada fila de categoría conserva el orden en que llegan', () => {
    const fashion = catalogShelves([tops, shoes], false).find(s => s.id === 'fashion');
    expect(ids(fashion?.offers ?? [])).toEqual(['2', '1']);
  });
});

describe('la fila de cada pastilla (chosenShelf, visibleShelves)', () => {
  const shelves = catalogShelves([offer('1', 'notYet', { applications: 1 }), offer('2', 'notYet', { reward: { subcategory: sub('decor') } })], false);

  it('la fila suelta manda sobre la categoría; sin ninguna, todas', () => {
    expect(chosenShelf('top', 'home')).toBe('top');
    expect(chosenShelf(null, 'home')).toBe('home');
    expect(chosenShelf(null, null)).toBeNull();
  });

  it('«Todas» enseña todas; una pastilla, solo su fila', () => {
    expect(visibleShelves(shelves, null).map(s => s.id)).toEqual(['top', 'home', 'whole']);
    expect(visibleShelves(shelves, 'home').map(s => s.id)).toEqual(['home']);
    expect(visibleShelves(shelves, 'sports')).toEqual([]);
  });
});

describe('la oferta de arriba (featuredOffer)', () => {
  const now = 1000;

  it('sin ofertas, ninguna', () => {
    expect(featuredOffer([], true, now)).toBeNull();
  });

  it('con el dispositivo al día, la primera para este cliente', () => {
    const list = [offer('1', 'notYet', { discount: 50 }), offer('2', 'eligible', { discount: 5 }), offer('3', 'coupon')];
    expect(featuredOffer(list, true, now)).toEqual({ offer: list[2], forYou: true });
  });

  it('sin nada para él, la de mayor descuento entre las vigentes', () => {
    const list = [offer('1', 'notYet', { discount: 20 }), offer('2', 'expired', { discount: 60, expiry: '500' }), offer('3', 'notYet', { discount: 30, expiry: '2000' })];
    expect(featuredOffer(list, true, now)).toEqual({ offer: list[2], forYou: false });
  });

  it('a igual descuento, la más nueva', () => {
    const list = [offer('7', 'notYet', { discount: 20 }), offer('9', 'notYet', { discount: 20 }), offer('8', 'notYet', { discount: 20 })];
    expect(featuredOffer(list, false, now)?.offer.campaign.id).toBe('9');
  });

  it('sin el dispositivo al día no mira el estado: aún no se sabe', () => {
    const list = [offer('1', 'eligible', { discount: 5 }), offer('2', 'notYet', { discount: 40 })];
    expect(featuredOffer(list, false, now)).toEqual({ offer: list[1], forYou: false });
  });

  it('todas caducadas, ninguna', () => {
    expect(featuredOffer([offer('1', 'expired', { expiry: '500' })], true, now)).toBeNull();
  });
});

describe('las más nuevas y los últimos días (newestIds, inLastDays)', () => {
  it('los tres ids más altos, por número y no por texto', () => {
    expect(newestIds([offer('9'), offer('10'), offer('2'), offer('11')])).toEqual(new Set(['11', '10', '9']));
  });

  it('últimos días: vigente y caduca en cinco días o menos', () => {
    const now = 100 * DAY;
    expect(inLastDays(String(now + 5 * DAY), now)).toBe(true);
    expect(inLastDays(String(now + 6 * DAY), now)).toBe(false);
    expect(inLastDays(String(now - 1), now)).toBe(false);
    expect(inLastDays('0', now)).toBe(false);
  });
});

describe('la etiqueta de la esquina (cornerTag)', () => {
  const now = 100 * DAY;
  const facts = { ready: true, now, top: new Set(['1']), newest: new Set(['1', '2']) };

  it('el cupón listo va antes que nada', () => {
    expect(cornerTag(offer('1', 'coupon', { expiry: String(now + DAY) }), 'fashion', facts)).toBe('coupon');
  });

  it('después, los últimos días', () => {
    expect(cornerTag(offer('1', 'notYet', { expiry: String(now + DAY) }), 'fashion', facts)).toBe('lastDays');
  });

  it('«Top 10» salvo en la fila de las más pedidas, donde pasa a la siguiente', () => {
    expect(cornerTag(offer('1'), 'fashion', facts)).toBe('top');
    expect(cornerTag(offer('1'), 'top', facts)).toBe('new');
  });

  it('«Para ti» salvo en su fila y en la destacada', () => {
    const mine = offer('5', 'eligible');
    expect(cornerTag(mine, 'whole', facts)).toBe('forYou');
    expect(cornerTag(mine, 'forYou', facts)).toBeNull();
    expect(cornerTag(mine, 'hero', facts)).toBeNull();
  });

  it('sin el dispositivo al día, nada que dependa del estado', () => {
    const waiting = { ...facts, ready: false };
    expect(cornerTag(offer('5', 'coupon'), 'whole', waiting)).toBeNull();
    expect(cornerTag(offer('5', 'eligible'), 'whole', waiting)).toBeNull();
  });

  it('una caducada no está en sus últimos días', () => {
    expect(cornerTag(offer('7', 'expired', { expiry: String(now - DAY) }), 'home', facts)).toBeNull();
  });
});

describe('lo que falta (missingClauses)', () => {
  it('los requisitos sin cumplir, en su orden', () => {
    expect(missingClauses(['a', 'b', 'c'], [true, false, false])).toEqual(['b', 'c']);
  });

  it('sin comprobaciones aún, ninguno', () => {
    expect(missingClauses(['a'], undefined)).toEqual([]);
  });
});
