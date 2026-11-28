// Lógica pura del catálogo de ofertas del Mercado (components/offers): qué
// sección, oferta, filtros y orden están elegidos, y el borrador de oferta
// que llega de fuera (la «Demanda sin oferta» del laboratorio o la propuesta
// del agente). Todo va en la URL, para poder enlazar una vista concreta, y
// convive con los parámetros del laboratorio: `cat` es el mismo a propósito
// (quien filtra «Moda» allí y cambia de pilar ve las ofertas de moda); `view`,
// `tab`, `range` y `cmp` no se tocan. Sin red ni React.
import { CATEGORIES, COLORS, STORE_RULES, SUBCATEGORY_INDEX, type Category, type ColorName, type StoreRuleName } from './api.ts';
import { PILLAR_PARAM } from './marketPillars.ts';
import { EMPTY_OFFER_FORM, EMPTY_REWARD_FORM, type OfferDraft } from './offers.ts';
import type { StoreId } from './rewards.ts';

/** Las secciones: el catálogo (por defecto), los cupones del cliente, el directorio de tiendas y la mesa de la tienda. */
export const HUB_SECTIONS = ['catalog', 'mine', 'stores', 'store'] as const;
export type HubSection = typeof HUB_SECTIONS[number];

/** Filtro «Para ti»: todas, las que cumple (con la señal publicada o pendiente) o las que ya dieron cupón. */
export const FITS = ['all', 'met', 'coupon'] as const;
export type Fit = typeof FITS[number];

/** Orden del catálogo: lo accionable primero, más solicitudes, mayor descuento o las más nuevas. */
export const CATALOG_SORTS = ['you', 'apps', 'discount', 'new'] as const;
export type CatalogSort = typeof CATALOG_SORTS[number];

export const LIST_MODES = ['cards', 'table'] as const;
export type ListMode = typeof LIST_MODES[number];

const STORE_IDS = ['a', 'b', 'c', 'd', 'e'] as const satisfies readonly StoreId[];

export type HubState = {
  section: HubSection;
  /** La oferta con la ficha abierta (su id), o null. */
  offer: string | null;
  fit: Fit;
  /** Categoría de lo que ofrece; las ofertas de toda la tienda salen en todas. */
  category: Category | null;
  /** Solo las ofertas de esta tienda. */
  store: StoreId | null;
  sort: CatalogSort;
  list: ListMode;
};

export const DEFAULT_HUB: HubState = {
  section: 'catalog', offer: null, fit: 'all', category: null, store: null, sort: 'you', list: 'cards',
};

// Nombres de los parámetros (/market?view=offers&section=mine&offer=3...).
const PARAM = {
  section: 'section', offer: 'offer', fit: 'fit', category: 'cat', store: 'store', sort: 'sort', list: 'list',
} as const;

// El borrador de oferta que rellena el formulario de Mi tienda.
const DRAFT = { bought: 'bought', where: 'where', offered: 'offered', offeredColor: 'offeredColor', discount: 'discount' } as const;

function oneOf<T extends string>(list: readonly T[], value: string | null): T | null {
  return value !== null && (list as readonly string[]).includes(value) ? value as T : null;
}

/** Un id de oferta: un número entero sin signo, como los da el contrato. */
function offerId(value: string | null): string | null {
  return value !== null && /^\d{1,12}$/.test(value) ? String(Number(value)) : null;
}

/** Lo elegido, leído de la URL; lo que falte o no se entienda, por defecto. */
export function hubFromParams(params: URLSearchParams): HubState {
  return {
    section: oneOf(HUB_SECTIONS, params.get(PARAM.section)) ?? DEFAULT_HUB.section,
    offer: offerId(params.get(PARAM.offer)),
    fit: oneOf(FITS, params.get(PARAM.fit)) ?? DEFAULT_HUB.fit,
    category: oneOf(CATEGORIES, params.get(PARAM.category)),
    store: oneOf(STORE_IDS, params.get(PARAM.store)),
    sort: oneOf(CATALOG_SORTS, params.get(PARAM.sort)) ?? DEFAULT_HUB.sort,
    list: oneOf(LIST_MODES, params.get(PARAM.list)) ?? DEFAULT_HUB.list,
  };
}

/**
 * Los parámetros con un cambio aplicado: solo se escribe lo que no va por
 * defecto, y lo demás de la URL (el pilar, los filtros del laboratorio, un
 * borrador) se conserva.
 */
export function withHub(params: URLSearchParams, patch: Partial<HubState>): URLSearchParams {
  const next = new URLSearchParams(params);
  const state = { ...hubFromParams(params), ...patch };
  const put = (key: string, value: string | null, fallback: string | null) =>
    (value === null || value === fallback ? next.delete(key) : next.set(key, value));
  put(PARAM.section, state.section, DEFAULT_HUB.section);
  put(PARAM.offer, state.offer, null);
  put(PARAM.fit, state.fit, DEFAULT_HUB.fit);
  put(PARAM.category, state.category, null);
  put(PARAM.store, state.store, null);
  put(PARAM.sort, state.sort, DEFAULT_HUB.sort);
  put(PARAM.list, state.list, DEFAULT_HUB.list);
  return next;
}

/**
 * Lo que trae un enlace para rellenar el formulario de Mi tienda:
 * subcategorías y color por nombre ('' es cualquiera o toda la tienda). El
 * color de lo ofrecido solo cuenta con una subcategoría ofrecida.
 */
export type DraftLink = { bought?: string; where?: StoreRuleName; offered?: string; offeredColor?: ColorName; discount?: number };

// Subcategorías por las que una oferta puede preguntar o que puede premiar.
const OFFERABLE = SUBCATEGORY_INDEX.filter(sub => sub !== 'other');

/**
 * El borrador que trae la URL, o null si no trae ninguno. Lo que no se
 * entienda se ignora (una subcategoría que no existe, un descuento fuera de
 * 1 a 100), y lo que falte va como en el formulario vacío.
 */
export function draftFromParams(params: URLSearchParams): OfferDraft | null {
  const bought = oneOf(OFFERABLE, params.get(DRAFT.bought));
  const offered = oneOf(OFFERABLE, params.get(DRAFT.offered));
  // Un color que no existe, «sin color» o un color sin subcategoría ofrecida se ignoran.
  const color = offered === null ? null : oneOf(COLORS.filter(c => c !== 'none'), params.get(DRAFT.offeredColor));
  const where = oneOf(STORE_RULES, params.get(DRAFT.where));
  const raw = Number(params.get(DRAFT.discount));
  const discount = Number.isInteger(raw) && raw >= 1 && raw <= 100 ? raw : null;
  if (bought === null && offered === null && where === null && discount === null) return null;
  return {
    form: { ...EMPTY_OFFER_FORM, subcategory: bought ?? '', where: where ?? EMPTY_OFFER_FORM.where },
    offered: { ...EMPTY_REWARD_FORM, subcategory: offered ?? '', color: color ?? '' },
    discount: discount ?? 15,
  };
}

/** Los parámetros sin el borrador: una vez volcado en el formulario, no se vuelve a volcar. */
export function withoutDraft(params: URLSearchParams): URLSearchParams {
  const next = new URLSearchParams(params);
  for (const key of Object.values(DRAFT)) next.delete(key);
  return next;
}

/**
 * Un enlace al catálogo de ofertas del Mercado (/market?view=offers...),
 * con la vista y, si se quiere, el borrador de Mi tienda. Desde el
 * laboratorio, la ficha de una oferta o el informe del agente.
 */
export function offersHref(patch: Partial<HubState> = {}, draft?: DraftLink): string {
  const params = withHub(new URLSearchParams([[PILLAR_PARAM, 'offers']]), patch);
  if (draft) {
    if (draft.bought) params.set(DRAFT.bought, draft.bought);
    if (draft.where && draft.where !== 'any') params.set(DRAFT.where, draft.where);
    if (draft.offered) params.set(DRAFT.offered, draft.offered);
    if (draft.offered && draft.offeredColor) params.set(DRAFT.offeredColor, draft.offeredColor);
    if (draft.discount !== undefined) params.set(DRAFT.discount, String(draft.discount));
  }
  return `/market?${params.toString()}`;
}

/** El borrador de un enlace, a partir del que ya rellena el formulario (la propuesta del agente). */
export function draftLink(draft: OfferDraft): DraftLink {
  return {
    bought: draft.form.subcategory || undefined,
    where: draft.form.where,
    offered: draft.offered.subcategory || undefined,
    offeredColor: (draft.offered.subcategory && draft.offered.color) || undefined,
    discount: draft.discount,
  };
}

