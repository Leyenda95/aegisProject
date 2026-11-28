import { describe, expect, it } from 'vitest';
import { EMPTY_OFFER_FORM, EMPTY_REWARD_FORM } from './offers.ts';
import {
  DEFAULT_HUB, draftFromParams, draftLink, hubFromParams, offersHref, withHub, withoutDraft, type HubState,
} from './offersHub.ts';

const params = (query: string) => new URLSearchParams(query);

describe('lo elegido en la URL (hubFromParams)', () => {
  it('sin parámetros, todo por defecto', () => {
    expect(hubFromParams(params(''))).toEqual(DEFAULT_HUB);
  });

  it('lee cada parámetro válido', () => {
    expect(hubFromParams(params('section=mine&offer=12&fit=met&cat=fashion&store=c&sort=discount&list=table'))).toEqual({
      section: 'mine', offer: '12', fit: 'met', category: 'fashion', store: 'c', sort: 'discount', list: 'table',
    });
  });

  it('los valores que no se entienden vuelven al valor por defecto', () => {
    expect(hubFromParams(params('section=x&offer=abc&fit=none&cat=cars&store=z&sort=price&list=grid'))).toEqual(DEFAULT_HUB);
  });

  it('un id de oferta es un entero sin signo: sin decimales, sin signo ni demasiado largo', () => {
    expect(hubFromParams(params('offer=-1')).offer).toBeNull();
    expect(hubFromParams(params('offer=1.5')).offer).toBeNull();
    expect(hubFromParams(params('offer=')).offer).toBeNull();
    expect(hubFromParams(params('offer=1234567890123')).offer).toBeNull();
  });

  it('el id se normaliza sin ceros a la izquierda', () => {
    expect(hubFromParams(params('offer=007')).offer).toBe('7');
    expect(hubFromParams(params('offer=0')).offer).toBe('0');
  });

  it('solo valen las tiendas de la a a la e', () => {
    for (const id of ['a', 'b', 'c', 'd', 'e']) expect(hubFromParams(params(`store=${id}`)).store).toBe(id);
    expect(hubFromParams(params('store=f')).store).toBeNull();
    expect(hubFromParams(params('store=A')).store).toBeNull();
  });
});

describe('escribir un cambio en la URL (withHub)', () => {
  it('solo escribe lo que no va por defecto', () => {
    expect(withHub(params(''), {}).toString()).toBe('');
    expect(withHub(params(''), { section: 'mine', sort: 'new' }).toString()).toBe('section=mine&sort=new');
    expect(withHub(params(''), { section: 'catalog', fit: 'all', sort: 'you', list: 'cards' }).toString()).toBe('');
  });

  it('volver al valor por defecto borra el parámetro', () => {
    const next = withHub(params('section=mine&fit=met&offer=3'), { section: 'catalog', fit: 'all', offer: null });
    expect(next.toString()).toBe('');
  });

  it('ida y vuelta: lo escrito se lee igual', () => {
    const state: HubState = { section: 'stores', offer: '9', fit: 'coupon', category: 'sports', store: 'e', sort: 'apps', list: 'table' };
    expect(hubFromParams(withHub(params(''), state))).toEqual(state);
    expect(hubFromParams(withHub(params(''), DEFAULT_HUB))).toEqual(DEFAULT_HUB);
  });

  it('un cambio parcial conserva lo ya elegido', () => {
    const next = withHub(params('fit=met&cat=food'), { sort: 'new' });
    expect(hubFromParams(next)).toEqual({ ...DEFAULT_HUB, fit: 'met', category: 'food', sort: 'new' });
  });

  it('no pisa el pilar, la pestaña, el periodo, la comparación ni el borrador', () => {
    const url = params('view=offers&tab=sectors&range=30d&cmp=prev&bought=shoes&where=other&offered=tops&discount=20');
    const next = withHub(url, { section: 'mine', offer: '4', fit: 'met', category: 'fashion', store: 'a', sort: 'apps', list: 'table' });
    for (const key of ['view', 'tab', 'range', 'cmp', 'bought', 'where', 'offered', 'discount']) {
      expect(next.get(key)).toBe(url.get(key));
    }
    expect(next.get('section')).toBe('mine');
  });

  it('no modifica los parámetros de entrada', () => {
    const url = params('section=mine');
    withHub(url, { section: 'catalog' });
    expect(url.toString()).toBe('section=mine');
  });

  it('la categoría usa el parámetro cat, el mismo del laboratorio', () => {
    expect(withHub(params(''), { category: 'home' }).get('cat')).toBe('home');
  });
});

describe('el borrador de oferta de la URL (draftFromParams)', () => {
  it('sin nada de borrador, null', () => {
    expect(draftFromParams(params(''))).toBeNull();
    expect(draftFromParams(params('view=offers&section=mine&fit=met'))).toBeNull();
  });

  it('con todos los campos, rellena el formulario', () => {
    expect(draftFromParams(params('bought=shoes&where=other&offered=tops&discount=25'))).toEqual({
      form: { ...EMPTY_OFFER_FORM, subcategory: 'shoes', where: 'other' },
      offered: { ...EMPTY_REWARD_FORM, subcategory: 'tops' },
      discount: 25,
    });
  });

  it('con un solo campo, lo demás va como en el formulario vacío y el descuento es 15', () => {
    expect(draftFromParams(params('bought=footwear'))).toEqual({
      form: { ...EMPTY_OFFER_FORM, subcategory: 'footwear' },
      offered: EMPTY_REWARD_FORM,
      discount: 15,
    });
    expect(draftFromParams(params('offered=decor'))?.offered.subcategory).toBe('decor');
    expect(draftFromParams(params('where=same'))?.form.where).toBe('same');
  });

  it('una subcategoría que no existe o es "other" se ignora', () => {
    expect(draftFromParams(params('bought=cars&offered=other'))).toBeNull();
    expect(draftFromParams(params('bought=other&discount=20'))?.form.subcategory).toBe('');
    expect(draftFromParams(params('offered=nope&bought=tops'))?.offered.subcategory).toBe('');
  });

  it('un descuento fuera de 1 a 100 o no entero se ignora (y por sí solo no hace borrador)', () => {
    for (const bad of ['0', '101', '-5', '12.5', 'abc', '']) {
      expect(draftFromParams(params(`discount=${bad}`))).toBeNull();
      expect(draftFromParams(params(`bought=tops&discount=${bad}`))?.discount).toBe(15);
    }
    expect(draftFromParams(params('discount=1'))?.discount).toBe(1);
    expect(draftFromParams(params('discount=100'))?.discount).toBe(100);
  });

  it('un where desconocido se ignora', () => {
    expect(draftFromParams(params('where=anywhere'))).toBeNull();
    expect(draftFromParams(params('bought=tops&where=anywhere'))?.form.where).toBe(EMPTY_OFFER_FORM.where);
  });

  it('el color de lo ofrecido, solo si existe, no es «sin color» y hay subcategoría ofrecida', () => {
    expect(draftFromParams(params('offered=tops&offeredColor=red'))?.offered).toEqual({ subcategory: 'tops', color: 'red' });
    expect(draftFromParams(params('offered=tops&offeredColor=mauve'))?.offered.color).toBe('');
    expect(draftFromParams(params('offered=tops&offeredColor=none'))?.offered.color).toBe('');
    expect(draftFromParams(params('bought=tops&offeredColor=red'))?.offered).toEqual(EMPTY_REWARD_FORM);
    expect(draftFromParams(params('offeredColor=red'))).toBeNull();
  });
});

describe('quitar el borrador (withoutDraft)', () => {
  it('borra los parámetros del borrador y deja el resto', () => {
    const next = withoutDraft(params('view=offers&section=mine&bought=tops&where=other&offered=shoes&offeredColor=red&discount=30'));
    expect(next.toString()).toBe('view=offers&section=mine');
    expect(draftFromParams(next)).toBeNull();
  });

  it('no modifica la entrada', () => {
    const url = params('bought=tops');
    withoutDraft(url);
    expect(url.get('bought')).toBe('tops');
  });
});

describe('enlaces al catálogo (offersHref)', () => {
  it('empieza por /market?view=offers', () => {
    expect(offersHref()).toBe('/market?view=offers');
    expect(offersHref({ section: 'mine' }).startsWith('/market?view=offers')).toBe(true);
  });

  it('lleva solo lo que no va por defecto', () => {
    const url = params(offersHref({ section: 'store', offer: '3', sort: 'new', fit: 'all' }).split('?')[1]);
    expect(url.get('view')).toBe('offers');
    expect(hubFromParams(url)).toEqual({ ...DEFAULT_HUB, section: 'store', offer: '3', sort: 'new' });
    expect(url.has('fit')).toBe(false);
  });

  it('con borrador, lo escribe', () => {
    const url = params(offersHref({ section: 'store' }, { bought: 'tops', where: 'other', offered: 'shoes', discount: 20 }).split('?')[1]);
    expect(draftFromParams(url)).toEqual({
      form: { ...EMPTY_OFFER_FORM, subcategory: 'tops', where: 'other' },
      offered: { ...EMPTY_REWARD_FORM, subcategory: 'shoes' },
      discount: 20,
    });
    expect(url.get('section')).toBe('store');
  });

  it('el where "any" no se escribe, ni los campos vacíos', () => {
    const url = params(offersHref({}, { bought: '', where: 'any', offered: '' }).split('?')[1]);
    expect(url.has('where')).toBe(false);
    expect(url.has('bought')).toBe(false);
    expect(url.has('offered')).toBe(false);
  });
});

describe('el enlace de un borrador (draftLink)', () => {
  it('traduce el borrador del formulario a un enlace y vuelve igual', () => {
    const draft = {
      form: { ...EMPTY_OFFER_FORM, subcategory: 'tops', where: 'other' as const },
      offered: { ...EMPTY_REWARD_FORM, subcategory: 'shoes' },
      discount: 40,
    };
    expect(draftLink(draft)).toEqual({ bought: 'tops', where: 'other', offered: 'shoes', discount: 40 });
    const url = params(offersHref({}, draftLink(draft)).split('?')[1]);
    expect(draftFromParams(url)).toEqual(draft);
  });

  it('lleva el color de lo ofrecido (la propuesta del agente llega entera)', () => {
    const draft = {
      form: { ...EMPTY_OFFER_FORM, subcategory: 'tops' },
      offered: { subcategory: 'shoes', color: 'blue' as const },
      discount: 20,
    };
    expect(draftLink(draft).offeredColor).toBe('blue');
    const url = params(offersHref({ section: 'store' }, draftLink(draft)).split('?')[1]);
    expect(url.get('offeredColor')).toBe('blue');
    expect(draftFromParams(url)).toEqual(draft);
    // Sin subcategoría ofrecida (toda la tienda), el color no cuenta.
    expect(draftLink({ ...draft, offered: { subcategory: '', color: 'blue' } }).offeredColor).toBeUndefined();
  });

  it('las subcategorías vacías quedan sin definir', () => {
    const link = draftLink({ form: EMPTY_OFFER_FORM, offered: EMPTY_REWARD_FORM, discount: 15 });
    expect(link.bought).toBeUndefined();
    expect(link.offered).toBeUndefined();
    expect(link.where).toBe('any');
    expect(link.discount).toBe(15);
  });
});
