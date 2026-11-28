import { describe, expect, it } from 'vitest';
import { SUBCATEGORY_INDEX, type History } from './api.ts';
import {
  audienceFor, catalogActivity, expiryOf, filterOffers, flowOf, hubFigures, offerCategory, reviewableReceipt, sortCatalog,
  type CatalogCampaign, type CatalogOffer, type CatalogSnapshot,
} from './offerCatalog.ts';
import { sortOffers, type OfferStatus } from './offers.ts';

const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);

const campaign = (id: string, extra: Partial<CatalogCampaign> = {}): CatalogCampaign =>
  ({ id, store: 'aa', reward: {}, discount: 10, expiry: '0', applications: 0, ...extra });
const offer = (id: string, status: OfferStatus = 'notYet', extra: Partial<CatalogCampaign> = {}): CatalogOffer =>
  ({ campaign: campaign(id, extra), status });
const ids = (list: readonly CatalogOffer[]) => list.map(o => o.campaign.id);

describe('la categoría de lo que ofrece una oferta (offerCategory)', () => {
  it('de toda la tienda, ninguna', () => {
    expect(offerCategory({ reward: {} })).toBeNull();
  });

  it('la de su subcategoría', () => {
    expect(offerCategory({ reward: { subcategory: sub('shoes') } })).toBe('fashion');
    expect(offerCategory({ reward: { subcategory: sub('footwear') } })).toBe('sports');
    expect(offerCategory({ reward: { subcategory: sub('groceries') } })).toBe('food');
  });

  it('una posición fuera de rango no tiene categoría', () => {
    expect(offerCategory({ reward: { subcategory: 999 } })).toBeNull();
  });
});

describe('los filtros del catálogo (filterOffers)', () => {
  const none = { fit: 'all', category: null, storeKey: null } as const;
  const wholeStore = offer('1', 'notYet');
  const fashion = offer('2', 'eligible', { reward: { subcategory: sub('shoes') } });
  const sports = offer('3', 'coupon', { reward: { subcategory: sub('footwear') }, store: 'bb' });
  const all = [wholeStore, fashion, sports, offer('4', 'publishFirst'), offer('5', 'redeemed'), offer('6', 'expired')];

  it('sin ofertas, nada', () => {
    expect(filterOffers([], none)).toEqual([]);
  });

  it('sin filtros, todas y en el mismo orden', () => {
    expect(ids(filterOffers(all, none))).toEqual(['1', '2', '3', '4', '5', '6']);
  });

  it('una oferta de toda la tienda sale igual con un filtro de categoría', () => {
    expect(ids(filterOffers(all, { ...none, category: 'fashion' }))).toEqual(['1', '2', '4', '5', '6']);
    expect(ids(filterOffers(all, { ...none, category: 'sports' }))).toEqual(['1', '3', '4', '5', '6']);
  });

  it('"las que cumples" son las elegibles y las que falta publicar', () => {
    expect(ids(filterOffers(all, { ...none, fit: 'met' }))).toEqual(['2', '4']);
  });

  it('"con cupón" son las que dieron cupón, canjeado o no', () => {
    expect(ids(filterOffers(all, { ...none, fit: 'coupon' }))).toEqual(['3', '5']);
  });

  it('el filtro de tienda compara por clave', () => {
    expect(ids(filterOffers(all, { ...none, storeKey: 'bb' }))).toEqual(['3']);
    expect(filterOffers(all, { ...none, storeKey: 'zz' })).toEqual([]);
  });

  it('los filtros se suman', () => {
    expect(ids(filterOffers(all, { fit: 'met', category: 'sports', storeKey: 'aa' }))).toEqual(['4']);
  });
});

describe('el orden del catálogo (sortCatalog)', () => {
  const list = [
    offer('1', 'notYet', { applications: 5, discount: 10 }),
    offer('2', 'coupon', { applications: 9, discount: 30 }),
    offer('3', 'eligible', { applications: 5, discount: 30 }),
    offer('4', 'redeemed', { applications: 0, discount: 10 }),
  ];

  it('"para ti" es el orden de sortOffers', () => {
    expect(sortCatalog(list, 'you')).toEqual(sortOffers(list));
    expect(ids(sortCatalog(list, 'you'))).toEqual(['2', '3', '1', '4']);
  });

  it('por solicitudes, y a igualdad la más nueva primero', () => {
    expect(ids(sortCatalog(list, 'apps'))).toEqual(['2', '3', '1', '4']);
  });

  it('por descuento, y a igualdad la más nueva primero', () => {
    expect(ids(sortCatalog(list, 'discount'))).toEqual(['3', '2', '4', '1']);
  });

  it('por novedad, el id mayor primero (numérico, no de texto)', () => {
    expect(ids(sortCatalog([offer('9'), offer('10'), offer('2')], 'new'))).toEqual(['10', '9', '2']);
  });

  it('no modifica la lista original', () => {
    const before = ids(list);
    sortCatalog(list, 'new');
    expect(ids(list)).toEqual(before);
  });
});

describe('las cifras de arriba (hubFigures)', () => {
  const now = 1000;

  it('sin nada, todo a cero', () => {
    expect(hubFigures([], [], now)).toEqual({ active: 0, publishing: 0, applications: 0, reviews: 0, forYou: 0 });
  });

  it('las caducadas no cuentan como activas ni para las tiendas que publican', () => {
    const offers = [
      offer('1', 'notYet', { store: 'aa', applications: 2 }),
      offer('2', 'notYet', { store: 'aa', expiry: '2000', applications: 1 }),
      offer('3', 'expired', { store: 'bb', expiry: '500', applications: 4 }),
    ];
    const figures = hubFigures(offers, [], now);
    expect(figures.active).toBe(2);
    expect(figures.publishing).toBe(1);
    // las solicitudes sí cuentan de todas: ya emitieron cupón
    expect(figures.applications).toBe(7);
  });

  it('las tiendas distintas con oferta activa se cuentan una vez', () => {
    const offers = [offer('1', 'notYet', { store: 'aa' }), offer('2', 'notYet', { store: 'bb' }), offer('3', 'notYet', { store: 'aa' })];
    expect(hubFigures(offers, [], now).publishing).toBe(2);
  });

  it('suma las reseñas de las tiendas, también las que no tienen', () => {
    expect(hubFigures([], [{ reviews: 3 }, { reviews: 0 }, { reviews: 2 }], now).reviews).toBe(5);
  });

  it('"para ti" son las elegibles y las que tienen cupón', () => {
    const offers = ['notYet', 'eligible', 'coupon', 'publishFirst', 'redeemed', 'expired'].map((s, i) => offer(String(i), s as OfferStatus));
    expect(hubFigures(offers, [], now).forYou).toBe(2);
  });
});

describe('cuándo caduca una oferta (expiryOf)', () => {
  it('los milisegundos, o null si no caduca o no es un número', () => {
    expect(expiryOf('1700000000000')).toBe(1_700_000_000_000);
    expect(expiryOf('0')).toBeNull();
    expect(expiryOf('-5')).toBeNull();
    expect(expiryOf('abc')).toBeNull();
    expect(expiryOf('')).toBeNull();
  });
});

describe('a cuánta compra llega una condición (audienceFor)', () => {
  type Period = Pick<History, 'totals' | 'demo'>;
  const history = (current: Record<string, string>, previous: Record<string, string> | null = null, demo = { current: '0', previous: '0' }): Period =>
    ({ totals: { current, previous }, demo }) as Period;
  const form = (subcategory = '', minAmount = '') => ({ subcategory, minAmount });

  const current = {
    totalSignals: '100', signalsShoes: '40',
    ticketsUnder20: '5', tickets20to50: '10', tickets50to100: '20', tickets100to300: '30', ticketsOver300: '40',
  };
  const previous = {
    totalSignals: '50', signalsShoes: '20',
    ticketsUnder20: '5', tickets20to50: '10', tickets50to100: '10', tickets100to300: '10', ticketsOver300: '10',
  };

  it('sin historial, null', () => {
    expect(audienceFor(form('shoes'), undefined)).toBeNull();
  });

  it('con subcategoría, sus unidades y la variación del contador (exacto)', () => {
    expect(audienceFor(form('shoes'), history(current, previous))).toEqual({
      metric: 'units', value: 40, change: 1, source: 'signals*', estimated: false,
    });
  });

  it('con subcategoría, manda sobre el importe', () => {
    expect(audienceFor(form('shoes', '500'), history(current))?.metric).toBe('units');
  });

  it('con solo importe mínimo, suma los tramos desde el primero cuyo suelo es el importe o más (estimado)', () => {
    // 50 empieza el tramo de 50 a 100: 20 + 30 + 40
    expect(audienceFor(form('', '50'), history(current))).toEqual({
      metric: 'signals', value: 90, change: null, source: 'tickets*', estimated: true,
    });
    // 60 no empieza ningún tramo: el primero con suelo >= 60 es el de 100
    expect(audienceFor(form('', '60'), history(current))?.value).toBe(70);
    // 10 hasta 20: desde el tramo de 20 a 50
    expect(audienceFor(form('', '10'), history(current))?.value).toBe(100);
  });

  it('el importe admite coma decimal', () => {
    expect(audienceFor(form('', '49,90'), history(current))?.value).toBe(90);
  });

  it('un importe por encima del último suelo cuenta solo el último tramo', () => {
    expect(audienceFor(form('', '1000'), history(current))?.value).toBe(40);
  });

  it('con importe y periodo comparable, la variación de la suma de tramos', () => {
    // ahora 90, antes 30
    expect(audienceFor(form('', '50'), history(current, previous))?.change).toBe(2);
  });

  it('sin importe usable ni subcategoría, las unidades de todo el mercado', () => {
    for (const minAmount of ['', '0', '-3', 'abc']) {
      expect(audienceFor(form('', minAmount), history(current, previous))).toEqual({
        metric: 'units', value: 100, change: 1, source: 'totalSignals', estimated: false,
      });
    }
  });

  it('sin periodo comparable, la variación es null', () => {
    expect(audienceFor(form('shoes'), history(current))?.change).toBeNull();
    expect(audienceFor(form('', '50'), history(current))?.change).toBeNull();
    expect(audienceFor(form(), history(current))?.change).toBeNull();
    // una carga de demo en alguno de los dos periodos tampoco compara
    const withDemo = history(current, previous, { current: '3', previous: '0' });
    expect(audienceFor(form('shoes'), withDemo)?.change).toBeNull();
    expect(audienceFor(form('', '50'), withDemo)?.change).toBeNull();
  });

  it('si antes era cero, la variación es null', () => {
    expect(audienceFor(form('', '50'), history(current, { ...previous, tickets50to100: '0', tickets100to300: '0', ticketsOver300: '0' }))?.change).toBeNull();
  });

  it('un contador que falta cuenta como cero', () => {
    expect(audienceFor(form('shoes'), history({}))?.value).toBe(0);
  });
});

describe('la compra con la que reseñar una tienda (reviewableReceipt)', () => {
  const entry = (store: string, nonce: string, extra: { publishedAt?: number; reviewStars?: number } = {}) =>
    ({ receipt: { store, nonce }, ...extra });

  it('sin compra en esa tienda, null', () => {
    expect(reviewableReceipt([], 'aa')).toBeNull();
    expect(reviewableReceipt([entry('bb', '1', { publishedAt: 1 })], 'aa')).toBeNull();
  });

  it('con la señal sin publicar, null', () => {
    expect(reviewableReceipt([entry('aa', '1')], 'aa')).toBeNull();
  });

  it('con una ya reseñada, null (aunque la reseña sea de 0 estrellas)', () => {
    expect(reviewableReceipt([entry('aa', '1', { publishedAt: 1, reviewStars: 4 })], 'aa')).toBeNull();
    expect(reviewableReceipt([entry('aa', '1', { publishedAt: 1, reviewStars: 0 })], 'aa')).toBeNull();
  });

  it('devuelve la primera publicada y sin reseñar de esa tienda', () => {
    const wanted = entry('aa', '3', { publishedAt: 5 });
    const list = [
      entry('bb', '0', { publishedAt: 1 }),
      entry('aa', '1'),
      entry('aa', '2', { publishedAt: 1, reviewStars: 5 }),
      wanted,
      entry('aa', '4', { publishedAt: 9 }),
    ];
    expect(reviewableReceipt(list, 'aa')).toBe(wanted);
  });
});

describe('el recorrido de una oferta (flowOf)', () => {
  const none = { possible: false, given: false };

  it('sin cumplirla aún, toca comprar; caducada, nada', () => {
    expect(flowOf('notYet', none)).toEqual({ done: 0, now: 'purchase' });
    expect(flowOf('publishFirst', none)).toEqual({ done: 0, now: 'purchase' });
    expect(flowOf('expired', none)).toEqual({ done: 0, now: null });
  });

  it('elegible: lleva la compra y toca la prueba', () => {
    expect(flowOf('eligible', none)).toEqual({ done: 1, now: 'proof' });
  });

  it('con cupón: toca canjear', () => {
    expect(flowOf('coupon', none)).toEqual({ done: 3, now: 'redeem' });
  });

  it('canjeada: toca la reseña si hay compra con la que darla', () => {
    expect(flowOf('redeemed', { possible: true, given: false })).toEqual({ done: 4, now: 'review' });
  });

  it('canjeada sin compra para reseñar: acabó si ya la dio, y si no, no queda nada que hacer', () => {
    expect(flowOf('redeemed', { possible: false, given: true })).toEqual({ done: 5, now: null });
    expect(flowOf('redeemed', { possible: false, given: false })).toEqual({ done: 4, now: null });
  });

  it('el estado de la reseña no cambia los demás pasos', () => {
    for (const status of ['notYet', 'eligible', 'coupon', 'expired'] as const) {
      expect(flowOf(status, { possible: true, given: true })).toEqual(flowOf(status, none));
    }
  });
});

describe('lo que ha pasado entre dos lecturas (catalogActivity)', () => {
  const snapshot = (extra: Partial<CatalogSnapshot> = {}): CatalogSnapshot => ({ campaigns: [], stores: [], redeemed: null, ...extra });
  const c = (id: string, applications: number, store = 'aa') => ({ id, store, applications });
  const s = (publicKey: string, reviews: number, stars: number) => ({ publicKey, reviews, stars });

  it('la primera lectura no tiene con qué compararse: sin eventos', () => {
    expect(catalogActivity(null, snapshot({ campaigns: [c('1', 3)] }))).toEqual([]);
  });

  it('dos lecturas iguales, sin eventos', () => {
    const same = snapshot({ campaigns: [c('1', 2)], stores: [s('aa', 1, 4)], redeemed: 1 });
    expect(catalogActivity(same, same)).toEqual([]);
  });

  it('una oferta nueva sin solicitudes es solo una publicación', () => {
    expect(catalogActivity(snapshot(), snapshot({ campaigns: [c('1', 0, 'bb')] }))).toEqual([
      { kind: 'publish', campaignId: '1', store: 'bb' },
    ]);
  });

  it('una oferta nueva que ya trae solicitudes, publicación y solicitudes', () => {
    expect(catalogActivity(snapshot(), snapshot({ campaigns: [c('1', 3, 'bb')] }))).toEqual([
      { kind: 'publish', campaignId: '1', store: 'bb' },
      { kind: 'apply', campaignId: '1', store: 'bb', count: 3 },
    ]);
  });

  it('varias solicitudes a la vez se agrupan en un solo evento con su cuenta', () => {
    expect(catalogActivity(snapshot({ campaigns: [c('1', 2)] }), snapshot({ campaigns: [c('1', 5)] }))).toEqual([
      { kind: 'apply', campaignId: '1', store: 'aa', count: 3 },
    ]);
  });

  it('cada oferta con solicitudes nuevas da su evento', () => {
    const events = catalogActivity(
      snapshot({ campaigns: [c('1', 0), c('2', 1)] }),
      snapshot({ campaigns: [c('1', 1), c('2', 1), c('3', 0)] }),
    );
    expect(events).toEqual([
      { kind: 'apply', campaignId: '1', store: 'aa', count: 1 },
      { kind: 'publish', campaignId: '3', store: 'aa' },
    ]);
  });

  it('una oferta que desaparece no genera nada', () => {
    expect(catalogActivity(snapshot({ campaigns: [c('1', 1)] }), snapshot())).toEqual([]);
  });

  it('los canjes solo se cuentan si se conocen en las dos lecturas', () => {
    expect(catalogActivity(snapshot({ redeemed: 2 }), snapshot({ redeemed: 5 }))).toEqual([{ kind: 'redeem', count: 3 }]);
    expect(catalogActivity(snapshot({ redeemed: null }), snapshot({ redeemed: 5 }))).toEqual([]);
    expect(catalogActivity(snapshot({ redeemed: 2 }), snapshot({ redeemed: null }))).toEqual([]);
    expect(catalogActivity(snapshot({ redeemed: 5 }), snapshot({ redeemed: 5 }))).toEqual([]);
  });

  it('las reseñas nuevas de una tienda, con sus estrellas', () => {
    const events = catalogActivity(
      snapshot({ stores: [s('aa', 2, 7), s('bb', 1, 5)] }),
      snapshot({ stores: [s('aa', 4, 15), s('bb', 1, 5)] }),
    );
    expect(events).toEqual([{ kind: 'review', store: 'aa', count: 2, stars: 8 }]);
  });

  it('una tienda que no estaba en la lectura anterior no da reseñas', () => {
    expect(catalogActivity(snapshot(), snapshot({ stores: [s('aa', 3, 12)] }))).toEqual([]);
  });

  it('varios tipos de evento a la vez, en el orden: ofertas, canjes, reseñas', () => {
    const events = catalogActivity(
      snapshot({ campaigns: [c('1', 0)], stores: [s('aa', 0, 0)], redeemed: 0 }),
      snapshot({ campaigns: [c('1', 2)], stores: [s('aa', 1, 5)], redeemed: 1 }),
    );
    expect(events.map(e => e.kind)).toEqual(['apply', 'redeem', 'review']);
  });
});
