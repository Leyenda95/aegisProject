import { describe, expect, it } from 'vitest';
import type { CampaignJSON } from '../../contract/offer.ts';
import type { ReceiptJSON } from '../../contract/receipt.ts';
import { COLORS, SIZE_SCALES, STORE_RULES, SUBCATEGORY_INDEX } from './api.ts';
import { DEFAULT_SIZE, PRODUCTS, type Product } from './catalog.ts';
import { clauseParts, describeCondition, describeReward, monthWindow, storeName, weekWindow } from './offers.ts';
import { firstMeeting } from './proofs.ts';
import type { StoreId } from './rewards.ts';
import { isRetiredSampleOffer, missingSampleOffers, sampleOffers, withoutRetiredOffers, type SampleOffer } from './sampleOffers.ts';

// Sábado 28-11-2026 a mediodía en España.
const NOW = Date.UTC(2026, 10, 28, 11);
const IDS: StoreId[] = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q'];
const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);
const color = (name: (typeof COLORS)[number]) => COLORS.indexOf(name);

describe('ofertas de muestra', () => {
  const offers = sampleOffers(NOW);
  const month = monthWindow(NOW);
  const week = weekWindow(NOW);

  it('son unas cincuenta, y las publican las diecisiete tiendas de la demo, cada una al menos dos', () => {
    expect(offers.length).toBeGreaterThanOrEqual(45);
    expect(offers.length).toBeLessThanOrEqual(55);
    expect(new Set(offers.map(o => o.store))).toEqual(new Set(IDS));
    for (const id of IDS) expect(offers.filter(o => o.store === id).length, id).toBeGreaterThanOrEqual(2);
  });

  it('no hay dos iguales: misma tienda, condición, premio, descuento y ventana', () => {
    const keys = offers.map(o => JSON.stringify([o.store, o.condition, o.reward, o.discount, o.expiry]));
    expect(new Set(keys).size).toBe(offers.length);
  });

  it('descuentan entre un 5 y un 25 %', () => {
    for (const offer of offers) {
      expect(offer.discount).toBeGreaterThanOrEqual(5);
      expect(offer.discount).toBeLessThanOrEqual(25);
    }
  });

  it('ninguna vale para cualquier compra ni pide comprar "en otra tienda"', () => {
    for (const offer of offers) {
      expect(clauseParts(offer.condition).map(p => p.kind)).not.toContain('any');
      expect(offer.condition.store).not.toBe(STORE_RULES.indexOf('other'));
    }
  });

  it('las de la caja premian a sus clientes; las demás, a quien compró en cualquier tienda', () => {
    for (const offer of offers) {
      expect(offer.condition.store).toBe(offer.store === 'a' ? STORE_RULES.indexOf('same') : undefined);
    }
  });

  it('todas valen para compras de este mes o de esta semana, y caducan cuando acaba', () => {
    for (const offer of offers) {
      const window = offer.condition.purchasedAfter === month.purchasedAfter ? month : week;
      expect(offer.condition.purchasedAfter).toBe(window.purchasedAfter);
      expect(offer.expiry).toBe(window.expiry);
    }
    // Casi todas del mes: las de la semana hay que volver a publicarlas cada lunes.
    const weekly = offers.filter(o => o.expiry === week.expiry).length;
    expect(weekly).toBeGreaterThan(5);
    expect(offers.filter(o => o.expiry === month.expiry).length).toBeGreaterThan(weekly * 3);
  });

  it('todas piden más de un requisito, y las de otra tienda dicen que vale cualquiera', () => {
    for (const offer of offers) {
      const kinds = clauseParts(offer.condition).map(p => p.kind);
      expect(kinds.filter(k => k !== 'store').length).toBeGreaterThanOrEqual(2);
      expect(kinds).toContain('store');
    }
  });

  it('incluye las dos del autor: La Percha y Calzados Marina', () => {
    expect(offers).toContainEqual({
      store: 'e', condition: { subcategory: sub('tops'), color: color('white'), purchasedAfter: month.purchasedAfter },
      reward: { subcategory: sub('outerwear') }, discount: 20, expiry: month.expiry,
    });
    expect(offers).toContainEqual({
      store: 'd', condition: { subcategory: sub('clothing'), purchasedAfter: week.purchasedAfter },
      reward: { subcategory: sub('footwear') }, discount: 15, expiry: week.expiry,
    });
  });

  it('cada una se lee en palabras, con un descuento válido', () => {
    for (const offer of offers) {
      expect(describeCondition(offer.condition, 'es', NOW).length).toBeGreaterThan(1);
      expect(describeReward(offer.reward, 'es')).not.toBe('');
      expect(offer.discount).toBeGreaterThan(0);
      expect(offer.discount).toBeLessThanOrEqual(100);
      if (offer.condition.subcategory !== undefined) expect(offer.condition.subcategory).toBeGreaterThanOrEqual(0);
      if (offer.reward.subcategory !== undefined) expect(offer.reward.subcategory).toBeGreaterThanOrEqual(0);
      if (offer.condition.color !== undefined) expect(offer.condition.color).toBeGreaterThan(0);
    }
  });
});

describe('con lo que se compra en la caja de la demo se cumplen', () => {
  const STORE_A = 'a1'.repeat(32);
  const keyOf = (id: StoreId) => (id === 'a' ? STORE_A : `${id}${id}`.repeat(32));
  const offers = sampleOffers(NOW);
  const asCampaign = (offer: SampleOffer, i: number): CampaignJSON =>
    ({ id: String(i), store: keyOf(offer.store), condition: offer.condition, reward: offer.reward, discount: offer.discount, expiry: offer.expiry, applications: 0 });

  /** Una unidad del producto, sellada ahora por la tienda de la caja, con la talla que sale por defecto. */
  const bought = (product: Product, at = NOW): ReceiptJSON => ({
    store: STORE_A, timestamp: String(at), nonce: '01'.repeat(32),
    lines: [{
      subcategory: sub(product.subcategory), color: color(product.color ?? 'none'),
      sizeScale: product.sizeKind ? SIZE_SCALES.indexOf(product.sizeKind) : 0, size: product.sizeKind ? DEFAULT_SIZE[product.sizeKind] : 0,
      qty: 1, amount: String(product.priceCents),
    }],
  });
  const meetsWith = (offer: SampleOffer, i: number) =>
    PRODUCTS.filter(p => firstMeeting([bought(p)], asCampaign(offer, i)) !== null).map(p => p.id);

  it('todas: cada una con algún producto de la caja', () => {
    offers.forEach((offer, i) => expect(meetsWith(offer, i), `oferta ${i} de ${offer.store}`).not.toEqual([]));
  });

  it('las de los comentarios, con su producto', () => {
    const find = (store: StoreId, reward: string) =>
      offers.findIndex(o => o.store === store && o.reward.subcategory === sub(reward));
    const cases: [StoreId, string, string][] = [
      ['e', 'outerwear', 'camiseta-algodon'],
      ['d', 'footwear', 'mallas-running'],
      ['d', 'footwear', 'camiseta-tecnica'],
      ['c', 'clothing', 'zapatillas-running'],
      ['i', 'equipment', 'botas-trekking'],
      ['f', 'audio', 'smartphone-61'],
      ['g', 'cafes', 'supermercado'],
      ['e', 'tops', 'vaqueros-slim'],
      ['j', 'accessories', 'zapatillas-urbanas'],
      ['k', 'restaurant', 'cafeteria'],
      ['l', 'fastfood', 'mando-inalambrico'],
      ['m', 'localshops', 'supermercado'],
      ['n', 'tablet', 'smartphone-61'],
      ['o', 'camera', 'smartphone-plus'],
      ['p', 'appliances', 'silla-escritorio'],
      ['q', 'groceries', 'tienda-local'],
    ];
    for (const [store, reward, product] of cases) {
      const i = find(store, reward);
      expect(meetsWith(offers[i]!, i), `${store} -> ${reward}`).toContain(product);
    }
  });

  it('las de la caja, solo si se compró en ella', () => {
    const i = offers.findIndex(o => o.store === 'a' && o.condition.minAmount === '5000');
    const elsewhere = { ...asCampaign(offers[i]!, i), store: 'b2'.repeat(32) };
    const phone = PRODUCTS.find(p => p.id === 'smartphone-61')!;
    expect(firstMeeting([bought(phone)], asCampaign(offers[i]!, i))).not.toBeNull();
    expect(firstMeeting([bought(phone)], elsewhere)).toBeNull();
  });

  it('una compra de antes de la ventana no cumple', () => {
    const i = offers.findIndex(o => o.store === 'e' && o.reward.subcategory === sub('outerwear'));
    const tee = PRODUCTS.find(p => p.id === 'camiseta-algodon')!;
    const lastMonth = Date.UTC(2026, 9, 30, 12);
    expect(firstMeeting([bought(tee, lastMonth)], asCampaign(offers[i]!, i))).toBeNull();
  });
});

describe('el nombre de las diecisiete tiendas', () => {
  const stores = IDS.map(id => ({ id, publicKey: `${id}${id}` }));

  it('cada tienda de la demo tiene el suyo', () => {
    expect(IDS.map(id => storeName(`${id}${id}`, stores, 'es'))).toEqual([
      'Galerías Robles', 'Bazar Olmo', 'Deportes Cierzo', 'Calzados Marina', 'La Percha',
      'Electrónica Faro', 'Café Albada', 'Ferretería Nogal', 'Montaña Moncayo', 'Complementos Brisa',
      'Casa Leria', 'Bocado Express', 'Mercado Almendro', 'Informática Teide', 'Foto Lumen',
      'Electrodomésticos Sauce', 'Super Avellano',
    ]);
  });
});

describe('las ofertas de muestra que faltan por publicar', () => {
  const stores = IDS.map(id => ({ id, publicKey: `${id}${id}`.repeat(32) }));
  const offers = sampleOffers(NOW);
  // Una oferta de muestra tal y como la devuelve GET /campaigns tras publicarla.
  const published = (i: number, changes: Record<string, unknown> = {}) => {
    const o = offers[i]!;
    return {
      store: stores.find(s => s.id === o.store)!.publicKey, condition: o.condition, reward: o.reward, discount: o.discount, expiry: o.expiry,
      ...changes,
    };
  };

  it('sin nada publicado faltan todas, en su orden', () => {
    expect(missingSampleOffers(offers, [], stores, NOW)).toEqual(offers);
  });

  it('con todas publicadas no falta ninguna, también unos días después dentro de la misma semana', () => {
    const all = offers.map((_, i) => published(i));
    expect(missingSampleOffers(offers, all, stores, NOW)).toEqual([]);
    const sunday = NOW + 86_400_000;
    expect(missingSampleOffers(sampleOffers(sunday), all, stores, sunday)).toEqual([]);
  });

  it('al empezar otra semana faltan las de la semana; al empezar otro mes, todas', () => {
    const all = offers.map((_, i) => published(i));
    const monday = Date.UTC(2026, 10, 30, 11);
    const weekly = sampleOffers(monday).filter(o => o.expiry === weekWindow(monday).expiry);
    expect(missingSampleOffers(sampleOffers(monday), all, stores, monday)).toEqual(weekly);
    const december = Date.UTC(2026, 11, 2, 11);
    expect(missingSampleOffers(sampleOffers(december), all, stores, december)).toEqual(sampleOffers(december));
  });

  it('una publicada con otra ventana o ya caducada no cuenta', () => {
    const other = published(0, { condition: { ...offers[0]!.condition, purchasedAfter: '1' } });
    expect(missingSampleOffers(offers, [other], stores, NOW)).toContainEqual(offers[0]);
    expect(missingSampleOffers(offers, [published(0, { expiry: '0' })], stores, NOW)).toContainEqual(offers[0]);
    const after = Number(offers[0]!.expiry) + 1;
    expect(missingSampleOffers(offers, [published(0)], stores, after)).toContainEqual(offers[0]);
  });

  it('las ofertas de los visitantes no cuentan: la carga sigue por las de muestra que faltan', () => {
    const visitor = { store: stores[0]!.publicKey, condition: {}, reward: {}, discount: 30, expiry: '0' };
    const result = missingSampleOffers(offers, [visitor, visitor, visitor, published(0)], stores, NOW);
    expect(result).toEqual(offers.slice(1));
  });

  it('una oferta de otra tienda, con otro descuento o con otro premio no cuenta como la de muestra', () => {
    const other = stores.find(s => s.id === 'e')!.publicKey;
    expect(missingSampleOffers(offers, [published(0, { store: other })], stores, NOW)).toContainEqual(offers[0]);
    expect(missingSampleOffers(offers, [published(0, { discount: 11 })], stores, NOW)).toContainEqual(offers[0]);
    expect(missingSampleOffers(offers, [published(1, { reward: {} })], stores, NOW)).toContainEqual(offers[1]);
  });

  it('una publicada cubre una sola de muestra', () => {
    const twice = [offers[0]!, offers[0]!];
    expect(missingSampleOffers(twice, [published(0)], stores, NOW)).toEqual([offers[0]]);
  });

  it('el orden de los campos de la condición no importa, y "en cualquier tienda" explícito es lo mismo que sin regla', () => {
    const i = offers.findIndex(o => o.store !== 'a');
    const { subcategory, ...rest } = offers[i]!.condition;
    const reordered = published(i, { condition: { ...rest, store: STORE_RULES.indexOf('any'), subcategory } });
    expect(missingSampleOffers(offers, [reordered], stores, NOW)).not.toContainEqual(offers[i]);
  });
});

describe('las ofertas de muestra de antes, que siguen en el contrato', () => {
  const stores = IDS.map(id => ({ id, publicKey: `${id}${id}`.repeat(32) }));
  const key = (id: StoreId) => stores.find(s => s.id === id)!.publicKey;
  const OTHER = STORE_RULES.indexOf('other');
  // Las seis tal y como las devuelve GET /campaigns (la de Calzados Marina, con la fecha de su carga).
  const old = [
    { id: '0', store: key('b'), condition: { store: OTHER }, reward: {}, discount: 10, expiry: '0', applications: 4 },
    { id: '1', store: key('b'), condition: { subcategory: sub('furniture'), store: OTHER }, reward: { subcategory: sub('decor') }, discount: 15, expiry: '0', applications: 0 },
    { id: '2', store: key('e'), condition: { subcategory: sub('tops'), color: color('white'), store: OTHER }, reward: { subcategory: sub('outerwear') }, discount: 20, expiry: '0', applications: 1 },
    { id: '3', store: key('d'), condition: { subcategory: sub('bottoms'), purchasedAfter: '1792540800000', store: OTHER }, reward: { subcategory: sub('shoes') }, discount: 15, expiry: '0', applications: 0 },
    { id: '4', store: key('c'), condition: { subcategory: sub('footwear'), store: OTHER }, reward: { subcategory: sub('clothing') }, discount: 10, expiry: '0', applications: 2 },
    { id: '5', store: key('a'), condition: { minAmount: '5000', store: STORE_RULES.indexOf('same') }, reward: {}, discount: 5, expiry: '0', applications: 3 },
  ];

  it('se reconocen las seis', () => {
    for (const campaign of old) expect(isRetiredSampleOffer(campaign, stores), campaign.id).toBe(true);
  });

  it('el catálogo no las enseña, pero sí las nuevas y las de los visitantes', () => {
    const fresh = sampleOffers(NOW).map((o, i) => ({ id: String(10 + i), store: key(o.store), condition: o.condition, reward: o.reward, discount: o.discount, expiry: o.expiry, applications: 0 }));
    const visitor = { id: '40', store: key('a'), condition: { subcategory: sub('tops') }, reward: {}, discount: 30, expiry: '0', applications: 0 };
    expect(withoutRetiredOffers([...old, ...fresh, visitor], stores)).toEqual([...fresh, visitor]);
  });

  it('con otra tienda, otro descuento, caducidad o requisito, ya no es de las de antes', () => {
    expect(isRetiredSampleOffer({ ...old[0]!, store: key('a') }, stores)).toBe(false);
    expect(isRetiredSampleOffer({ ...old[1]!, discount: 16 }, stores)).toBe(false);
    expect(isRetiredSampleOffer({ ...old[4]!, expiry: '1800000000000' }, stores)).toBe(false);
    expect(isRetiredSampleOffer({ ...old[2]!, condition: { ...old[2]!.condition, purchasedAfter: '1' } }, stores)).toBe(false);
    expect(isRetiredSampleOffer({ ...old[3]!, condition: { subcategory: sub('bottoms'), store: OTHER } }, stores)).toBe(false);
  });

  it('si el cliente tiene un cupón de una de ellas, esa sigue saliendo', () => {
    expect(withoutRetiredOffers(old, stores, ['2']).map(c => c.id)).toEqual(['2']);
  });
});
