import { describe, expect, it } from 'vitest';
import type { CampaignJSON } from '../../contract/offer.ts';
import { COLORS, SIZE_SCALES, STORE_RULES, SUBCATEGORY_INDEX, type Counts } from './api.ts';
import type { Coupon } from './coupons.ts';
import {
  averageStars, clauseParts, conditionClauses, conditionFromForm, describeCondition, describeReward, describeRewardShort, EMPTY_OFFER_FORM, latestSignalSubcategory, offerFormFromMarket,
  offerDraftFromProposal, offerStatus, purchasedAfterFor, rewardFromForm, sortOffers, trendingSubcategories,
  storeName,
  subcategoryName, monthWindow, weekWindow, type OfferForm,
} from './offers.ts';

const FOOTWEAR = SUBCATEGORY_INDEX.indexOf('footwear');
const SHOE = SIZE_SCALES.indexOf('shoe');
const APPAREL = SIZE_SCALES.indexOf('apparel');
const HOUR = 3_600_000;

describe('una condición, en palabras', () => {
  it('sin requisitos, vale cualquier compra verificada', () => {
    expect(describeCondition({}, 'es')).toEqual(['Una compra verificada, la que sea']);
  });

  it('cada requisito es una frase, en orden: qué, cómo, cuánto, cuándo y dónde', () => {
    const clauses = describeCondition({
      subcategory: FOOTWEAR,
      color: COLORS.indexOf('blue'),
      size: { scale: SHOE, min: 41, max: 43 },
      minAmount: '5000',
      purchasedAfter: String(Date.UTC(2026, 7, 14, 12)),
      store: STORE_RULES.indexOf('other'),
    }, 'es', Date.UTC(2025, 10, 28));
    expect(clauses).toEqual([
      'Compraste calzado (deportes)',
      'Color: azul',
      'Talla de calzado entre 41 y 43',
      expect.stringMatching(/^Gastaste 50,00\s€ o más$/),
      'Comprado desde el 14 de agosto de 2026',
      'Comprado en otra tienda',
    ]);
  });

  it('la talla de ropa se dice con su letra, y un rango de una sola talla no es un rango', () => {
    expect(describeCondition({ size: { scale: APPAREL, min: 2, max: 4 } }, 'es')[0]).toBe('Talla entre S y L');
    expect(describeCondition({ size: { scale: APPAREL, min: 3, max: 3 } }, 'es')[0]).toBe('Talla M');
    expect(describeCondition({ size: { scale: SHOE, min: 42, max: 42 } }, 'en')[0]).toBe('Shoe size 42');
  });

  it('"en esta tienda" y "en cualquier tienda" no son lo mismo', () => {
    expect(describeCondition({ store: STORE_RULES.indexOf('same') }, 'es')).toEqual(['Comprado en esta tienda']);
    expect(describeCondition({ store: STORE_RULES.indexOf('any') }, 'es')).toEqual(['Una compra verificada, la que sea']);
  });

  it('con algún requisito, "en cualquier tienda" se dice, con regla o sin ella', () => {
    const any = STORE_RULES.indexOf('any');
    expect(describeCondition({ subcategory: FOOTWEAR, store: any }, 'es')[1]).toBe('Comprado en cualquier tienda');
    expect(describeCondition({ color: 2 }, 'en')).toEqual(['Colour: white', 'Bought at any store']);
  });

  it('lo comprado, sin la categoría, salvo si otra subcategoría se llama igual', () => {
    const tops = SUBCATEGORY_INDEX.indexOf('tops');
    expect(describeCondition({ subcategory: tops }, 'es')[0]).toBe('Compraste camisetas');
    expect(describeCondition({ subcategory: tops }, 'en')[0]).toBe('You bought tops');
    expect(describeCondition({ subcategory: SUBCATEGORY_INDEX.indexOf('shoes') }, 'es')[0]).toBe('Compraste calzado (moda)');
    expect(describeCondition({ subcategory: FOOTWEAR }, 'en')[0]).toBe('You bought footwear');
  });

  describe('la fecha de la compra', () => {
    // Sábado 28-11-2026 a mediodía en España; el lunes de esa semana es el 23.
    const NOW = Date.UTC(2026, 10, 28, 11);
    const since = (purchasedAfter: string | number, lang: 'es' | 'en' = 'es', now = NOW) =>
      describeCondition({ purchasedAfter: String(purchasedAfter) }, lang, now)[0];

    it('desde el día 1 del mes a las 00:00 (UTC+1) es «este mes»', () => {
      expect(monthWindow(NOW)).toEqual({ purchasedAfter: String(Date.UTC(2026, 10, 1) - HOUR), expiry: String(Date.UTC(2026, 11, 1) - HOUR - 1) });
      expect(since(monthWindow(NOW).purchasedAfter)).toBe('Comprado este mes');
      expect(since(monthWindow(NOW).purchasedAfter, 'en')).toBe('Bought this month');
    });

    it('desde el lunes a las 00:00 (UTC+1) es «esta semana», y caduca el domingo a las 23:59:59', () => {
      expect(weekWindow(NOW)).toEqual({ purchasedAfter: String(Date.UTC(2026, 10, 23) - HOUR), expiry: String(Date.UTC(2026, 10, 30) - HOUR - 1) });
      expect(since(weekWindow(NOW).purchasedAfter)).toBe('Comprado esta semana');
      expect(since(weekWindow(NOW).purchasedAfter, 'en')).toBe('Bought this week');
    });

    it('el domingo sigue siendo la misma semana y el lunes empieza otra', () => {
      const sunday = Date.UTC(2026, 10, 29, 22, 30);
      expect(weekWindow(sunday)).toEqual(weekWindow(NOW));
      const monday = Date.UTC(2026, 10, 29, 23, 30);
      expect(weekWindow(monday).purchasedAfter).toBe(String(Date.UTC(2026, 10, 30) - HOUR));
    });

    it('el último día del mes a las 23:30 en España sigue siendo ese mes', () => {
      expect(monthWindow(Date.UTC(2026, 10, 30, 22, 30))).toEqual(monthWindow(NOW));
      expect(monthWindow(Date.UTC(2026, 10, 30, 23, 30)).purchasedAfter).toBe(String(Date.UTC(2026, 11, 1) - HOUR));
    });

    it('la ventana de otro mes u otra semana ya no es «este mes» ni «esta semana»: se dice la fecha', () => {
      const lastMonth = monthWindow(Date.UTC(2026, 9, 15)).purchasedAfter;
      expect(since(lastMonth)).toMatch(/^Comprado desde el \d+ de (septiembre|octubre)$/);
    });

    it('la fecha lleva el año solo si no es el de ahora', () => {
      expect(since(Date.UTC(2026, 7, 14, 12))).toBe('Comprado desde el 14 de agosto');
      expect(since(Date.UTC(2025, 7, 14, 12))).toBe('Comprado desde el 14 de agosto de 2025');
    });
  });

  it('el calzado de moda y el de deporte no se confunden', () => {
    expect(subcategoryName(SUBCATEGORY_INDEX.indexOf('shoes'), 'es')).toBe('Calzado (Moda)');
    expect(subcategoryName(FOOTWEAR, 'es')).toBe('Calzado (Deportes)');
    expect(subcategoryName(SUBCATEGORY_INDEX.indexOf('other'), 'es')).toBe('Otros');
  });
});

const campaign = (id: string, expiry = '0'): CampaignJSON => ({ id, store: 'aa', condition: {}, reward: {}, discount: 10, expiry, applications: 0 });
const coupon = (extra: Partial<Coupon> = {}): Coupon =>
  ({ campaignId: '0', key: 'k', store: 'aa', discount: 10, receiptNonce: 'n', appliedAt: 1, ...extra });

describe('en qué punto está una oferta para el cliente', () => {
  const none = { meetsPublished: false, meetsPending: false, now: 1000 };

  it.each([
    ['ya canjeó su cupón', { ...none, coupon: coupon({ redeemedAt: 5 }) }, 'redeemed'],
    ['tiene el cupón sin canjear', { ...none, coupon: coupon() }, 'coupon'],
    ['una compra con la señal publicada cumple', { ...none, meetsPublished: true }, 'eligible'],
    ['cumple una compra cuya señal aún no ha publicado', { ...none, meetsPending: true }, 'publishFirst'],
    ['si cumplen las dos, puede aplicar ya', { ...none, meetsPublished: true, meetsPending: true }, 'eligible'],
    ['ninguna compra cumple', none, 'notYet'],
  ] as const)('%s', (_name, facts, expected) => {
    expect(offerStatus(campaign('0'), facts)).toBe(expected);
  });

  it('una oferta caducada ya no admite solicitudes, pero el cupón obtenido se conserva', () => {
    const expired = campaign('0', '999');
    expect(offerStatus(expired, { ...none, meetsPublished: true })).toBe('expired');
    expect(offerStatus(expired, { ...none, coupon: coupon() })).toBe('coupon');
    expect(offerStatus(campaign('0', '1001'), { ...none, meetsPublished: true })).toBe('eligible');
  });
});

describe('el orden de las ofertas', () => {
  it('primero donde hay algo que hacer; dentro de cada grupo, la más nueva', () => {
    const offers = [
      { campaign: campaign('1'), status: 'notYet' as const },
      { campaign: campaign('2'), status: 'redeemed' as const },
      { campaign: campaign('3'), status: 'eligible' as const },
      { campaign: campaign('4'), status: 'coupon' as const },
      { campaign: campaign('5'), status: 'eligible' as const },
    ];
    expect(sortOffers(offers).map(o => o.campaign.id)).toEqual(['4', '5', '3', '1', '2']);
  });
});

describe('la nota de una tienda', () => {
  it('es la media con un decimal', () => {
    expect(averageStars({ reviews: 3, stars: 14 }, 'es')).toBe('4,7');
    expect(averageStars({ reviews: 2, stars: 8 }, 'en')).toBe('4.0');
  });

  it('sin reseñas no hay nota', () => {
    expect(averageStars({ reviews: 0, stars: 0 }, 'es')).toBeNull();
    expect(averageStars(undefined, 'es')).toBeNull();
  });
});

describe('la antigüedad de una compra', () => {
  it('"en los últimos 90 días" es una fecha fija: la de hoy menos 90 días', () => {
    const now = Date.UTC(2026, 10, 12);
    expect(purchasedAfterFor(90, now)).toBe(String(Date.UTC(2026, 7, 14)));
  });
});

describe('la condición que sale del formulario de la tienda', () => {
  const NOW = Date.UTC(2026, 10, 12);

  it('el formulario vacío no exige nada', () => {
    expect(conditionFromForm(EMPTY_OFFER_FORM, NOW)).toEqual({});
  });

  it('el ejemplo del diseño: calzado deportivo, talla 41 a 43, comprado en otra tienda', () => {
    const form: OfferForm = { ...EMPTY_OFFER_FORM, subcategory: 'footwear', sizeMin: 41, sizeMax: 43, where: 'other' };
    expect(conditionFromForm(form, NOW)).toEqual({
      subcategory: FOOTWEAR, size: { scale: SHOE, min: 41, max: 43 }, store: STORE_RULES.indexOf('other'),
    });
  });

  it('un rango con un solo lado llega hasta el extremo de la escala, y si se cruzan se ordenan', () => {
    const shoes = { ...EMPTY_OFFER_FORM, subcategory: 'footwear' };
    expect(conditionFromForm({ ...shoes, sizeMin: 44 }, NOW).size).toEqual({ scale: SHOE, min: 44, max: 47 });
    expect(conditionFromForm({ ...shoes, sizeMax: 38 }, NOW).size).toEqual({ scale: SHOE, min: 36, max: 38 });
    expect(conditionFromForm({ ...shoes, sizeMin: 45, sizeMax: 40 }, NOW).size).toEqual({ scale: SHOE, min: 40, max: 45 });
  });

  it('la talla no cuenta si la subcategoría no tiene tallas', () => {
    expect(conditionFromForm({ ...EMPTY_OFFER_FORM, subcategory: 'cafes', sizeMin: 2, sizeMax: 4 }, NOW)).toEqual({
      subcategory: SUBCATEGORY_INDEX.indexOf('cafes'),
    });
  });

  it('el importe se escribe en euros, con coma o con punto, y viaja en céntimos', () => {
    expect(conditionFromForm({ ...EMPTY_OFFER_FORM, minAmount: '49,90' }, NOW).minAmount).toBe('4990');
    expect(conditionFromForm({ ...EMPTY_OFFER_FORM, minAmount: '50' }, NOW).minAmount).toBe('5000');
    expect(conditionFromForm({ ...EMPTY_OFFER_FORM, minAmount: 'abc' }, NOW).minAmount).toBeUndefined();
    expect(conditionFromForm({ ...EMPTY_OFFER_FORM, minAmount: '0' }, NOW).minAmount).toBeUndefined();
  });

  it('color y antigüedad', () => {
    const condition = conditionFromForm({ ...EMPTY_OFFER_FORM, color: 'blue', days: 90 }, NOW);
    expect(condition).toEqual({ color: COLORS.indexOf('blue'), purchasedAfter: String(Date.UTC(2026, 7, 14)) });
  });
});

describe('el nombre de una tienda', () => {
  const stores = [{ id: 'a' as const, publicKey: 'aa' }, { id: 'b' as const, publicKey: 'bb' }];

  it('las de la demo tienen nombre; las demás, un código', () => {
    expect(storeName('aa', stores, 'es')).toBe('Galerías Robles');
    expect(storeName('bb', stores, 'es')).toBe('Bazar Olmo');
    expect(storeName('c0ffee1234', stores, 'es')).toBe('Tienda C0FFEE');
  });
});

describe('la oferta que propone la demo, leída del mercado público', () => {
  it('sin señales, el formulario vacío', () => {
    expect(offerFormFromMarket([])).toEqual(EMPTY_OFFER_FORM);
  });

  it('con una señal, busca a quien compró lo de su línea de más unidades, en otra tienda', () => {
    const form = offerFormFromMarket([{ delta: { signalsFootwear: '1', signalsTops: '2', totalSignals: '1' } }]);
    expect(form).toEqual({ ...EMPTY_OFFER_FORM, subcategory: 'tops', where: 'other' });
  });

  it('la última señal manda; se saltan la carga de demo y las que solo traen "otros"', () => {
    const recent = [
      { delta: { isSeeded: '1', signalsMobile: '500', totalSignals: '500' } },
      { delta: { signalsOther: '3', totalSignals: '1' } },
      { delta: { signalsFootwear: '1', totalSignals: '1' } },
      { delta: { signalsTops: '4', totalSignals: '1' } },
    ];
    expect(latestSignalSubcategory(recent)).toBe('footwear');
    expect(latestSignalSubcategory(recent.slice(0, 2))).toBeNull();
  });
});

describe('lo que más sube en el mercado público', () => {
  const period = (current: Counts, previous: Counts | null, demo = { current: '0', previous: '0' as string | null }) =>
    ({ totals: { current, previous }, demo });

  it('sin historial o sin señales, nada', () => {
    expect(trendingSubcategories(undefined)).toEqual([]);
    expect(trendingSubcategories(period({}, {}))).toEqual([]);
  });

  it('con periodo anterior comparable, las que más han subido frente a él', () => {
    const history = period(
      { signalsTops: '10', signalsFootwear: '4', signalsMobile: '3', signalsOther: '50' },
      { signalsTops: '9', signalsFootwear: '1', signalsMobile: '5' },
    );
    expect(trendingSubcategories(history)).toEqual(['footwear', 'tops']);
  });

  it('con periodo anterior no comparable (carga de demo o sin anterior), por señales del periodo', () => {
    const current = { signalsTops: '10', signalsFootwear: '4', signalsMobile: '30' };
    const previous = { signalsMobile: '100' };
    expect(trendingSubcategories(period(current, previous, { current: '500', previous: '0' }))).toEqual(['mobile', 'tops', 'footwear']);
    expect(trendingSubcategories(period(current, null, { current: '0', previous: null }))).toEqual(['mobile', 'tops', 'footwear']);
  });

  it('se queda con las primeras', () => {
    const history = period({ signalsTops: '3', signalsFootwear: '2', signalsMobile: '1' }, null);
    expect(trendingSubcategories(history, 2)).toEqual(['tops', 'footwear']);
  });
});

describe('lo que ofrece una campaña', () => {
  it('sin subcategoría es toda la tienda, y el color no cuenta', () => {
    expect(rewardFromForm({ subcategory: '', color: 'black' })).toEqual({});
    expect(describeReward({}, 'es')).toBe('En toda la tienda');
  });

  it('una subcategoría con su color, en palabras', () => {
    const reward = rewardFromForm({ subcategory: 'outerwear', color: 'black' });
    expect(reward).toEqual({ subcategory: SUBCATEGORY_INDEX.indexOf('outerwear'), color: COLORS.indexOf('black') });
    expect(describeReward(reward, 'es')).toBe('En abrigos (moda) de color negro');
    expect(describeReward(reward, 'en')).toBe('On outerwear (fashion) in black');
  });

  it('en corto, para la tarjeta del catálogo: sin la categoría', () => {
    const reward = rewardFromForm({ subcategory: 'outerwear', color: 'black' });
    expect(describeRewardShort(reward, 'es')).toBe('En abrigos de color negro');
    expect(describeRewardShort(reward, 'en')).toBe('On outerwear in black');
    expect(describeRewardShort({ subcategory: SUBCATEGORY_INDEX.indexOf('shoes') }, 'es')).toBe('En calzado');
    expect(describeRewardShort({}, 'es')).toBe('En toda la tienda');
    expect(describeRewardShort({ subcategory: 999 }, 'es')).toBe('En toda la tienda');
  });
});

describe('la oferta que propone el agente, en el formulario', () => {
  const SHOES = SUBCATEGORY_INDEX.indexOf('shoes');
  const DECOR = SUBCATEGORY_INDEX.indexOf('decor');
  const OTHER = STORE_RULES.indexOf('other');

  it('rellena qué pide, dónde, qué ofrece y el descuento; lo demás queda vacío', () => {
    expect(offerDraftFromProposal({ condition: { subcategory: SHOES, store: OTHER }, reward: { subcategory: DECOR }, discount: 15 })).toEqual({
      form: { ...EMPTY_OFFER_FORM, subcategory: 'shoes', where: 'other' },
      offered: { subcategory: 'decor', color: '' },
      discount: 15,
    });
  });

  it('sin requisitos es cualquier compra en cualquier tienda, para toda la tienda', () => {
    expect(offerDraftFromProposal({ condition: {}, reward: {}, discount: 5 })).toEqual({
      form: EMPTY_OFFER_FORM, offered: { subcategory: '', color: '' }, discount: 5,
    });
  });

  it('sin propuesta no hay nada que rellenar', () => {
    expect(offerDraftFromProposal(undefined)).toBeNull();
  });

  it.each([
    ['un descuento fuera de rango', { condition: {}, reward: {}, discount: 0 }],
    ['un descuento con decimales', { condition: {}, reward: {}, discount: 12.5 }],
    ['una subcategoría que no existe', { condition: { subcategory: 999 }, reward: {}, discount: 10 }],
    ['"otros" como condición', { condition: { subcategory: SUBCATEGORY_INDEX.indexOf('other') }, reward: {}, discount: 10 }],
    ['una regla de tienda que no existe', { condition: { store: 7 }, reward: {}, discount: 10 }],
    ['un requisito que el formulario no muestra', { condition: { minAmount: '5000' }, reward: {}, discount: 10 }],
    ['un color sin subcategoría ofrecida', { condition: {}, reward: { color: COLORS.indexOf('black') }, discount: 10 }],
  ])('con %s devuelve null y el formulario no cambia', (_, proposal) => {
    expect(offerDraftFromProposal(proposal)).toBeNull();
  });
});

describe('los requisitos de una condición, uno a uno (clauseParts y conditionClauses)', () => {
  const full = {
    subcategory: FOOTWEAR,
    color: COLORS.indexOf('blue'),
    size: { scale: SHOE, min: 41, max: 43 },
    minAmount: '5000',
    purchasedAfter: '1786708800000',
    store: STORE_RULES.indexOf('other'),
  };

  it('cada requisito lleva su tipo y la condición que pide solo eso, en orden', () => {
    expect(clauseParts(full)).toEqual([
      { kind: 'subcategory', condition: { subcategory: FOOTWEAR } },
      { kind: 'color', condition: { color: COLORS.indexOf('blue') } },
      { kind: 'size', condition: { size: { scale: SHOE, min: 41, max: 43 } } },
      { kind: 'amount', condition: { minAmount: '5000' } },
      { kind: 'since', condition: { purchasedAfter: '1786708800000' } },
      { kind: 'store', condition: { store: STORE_RULES.indexOf('other') } },
    ]);
  });

  it('solo salen los requisitos que la condición pide', () => {
    expect(clauseParts({ color: 3, minAmount: '100' }).map(p => p.kind)).toEqual(['color', 'amount', 'store']);
  });

  it('una subcategoría en la posición 0 sigue siendo un requisito', () => {
    expect(clauseParts({ subcategory: 0 })[0]).toEqual({ kind: 'subcategory', condition: { subcategory: 0 } });
  });

  it('sin requisitos, uno solo de tipo any con la condición vacía', () => {
    expect(clauseParts({})).toEqual([{ kind: 'any', condition: {} }]);
  });

  it('"en cualquier tienda" solo no es un requisito; con otros, sale el último', () => {
    const any = STORE_RULES.indexOf('any');
    expect(clauseParts({ store: any })).toEqual([{ kind: 'any', condition: {} }]);
    expect(clauseParts({ subcategory: FOOTWEAR, store: any })).toEqual([
      { kind: 'subcategory', condition: { subcategory: FOOTWEAR } }, { kind: 'store', condition: { store: any } },
    ]);
    expect(clauseParts({ subcategory: FOOTWEAR }).map(p => p.kind)).toEqual(['subcategory', 'store']);
  });

  it('"en esta tienda" sí lo genera', () => {
    expect(clauseParts({ store: STORE_RULES.indexOf('same') })).toEqual([{ kind: 'store', condition: { store: STORE_RULES.indexOf('same') } }]);
  });

  it('conditionClauses añade la frase a cada requisito, con el mismo tipo y condición', () => {
    const clauses = conditionClauses(full, 'es');
    expect(clauses.map(({ kind, condition }) => ({ kind, condition }))).toEqual(clauseParts(full));
    expect(clauses[0].text).toBe('Compraste calzado (deportes)');
    expect(clauses[1].text).toBe('Color: azul');
    expect(clauses[5].text).toBe('Comprado en otra tienda');
  });

  it('describeCondition sigue siendo las frases de conditionClauses', () => {
    for (const condition of [{}, full, { color: 2 }, { store: STORE_RULES.indexOf('same') }]) {
      for (const lang of ['es', 'en'] as const) {
        expect(describeCondition(condition, lang)).toEqual(conditionClauses(condition, lang).map(c => c.text));
      }
    }
  });
});
