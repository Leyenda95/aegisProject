// Lógica pura del catálogo de ofertas del Mercado (components/offers): la
// categoría de una oferta, a cuánta compra verificada llega una condición,
// en qué paso del recorrido está una oferta para este cliente y qué ha
// cambiado entre dos lecturas del catálogo. Sin red ni React.
import { AMOUNT_FIELDS, SUBCATEGORY_INDEX, type AegisState, type Category, type History } from './api.ts';
import { SUBCAT_TO_CATEGORY } from './catalog.ts';
import type { OfferForm, OfferStatus } from './offers.ts';
import { comparable, counterChange, subcategoryField } from './sectors.ts';

/** Lo que hace falta de una oferta publicada (ver CampaignJSON en contract/offer.ts). */
export type CatalogCampaign = {
  id: string;
  store: string;
  reward: { subcategory?: number };
  discount: number;
  expiry: string;
  applications: number;
};

export type CatalogOffer<C extends CatalogCampaign = CatalogCampaign> = { campaign: C; status: OfferStatus };

/** La categoría de lo que ofrece una oferta, o null si es de toda la tienda. */
export function offerCategory(campaign: Pick<CatalogCampaign, 'reward'>): Category | null {
  const sub = campaign.reward.subcategory === undefined ? undefined : SUBCATEGORY_INDEX[campaign.reward.subcategory];
  return sub ? SUBCAT_TO_CATEGORY[sub] ?? null : null;
}

/** Cuándo caduca una oferta (milisegundos), o null si no caduca. */
export function expiryOf(expiry: string): number | null {
  const ms = Number(expiry);
  return Number.isFinite(ms) && ms > 0 ? ms : null;
}

// Límite inferior de cada tramo de importe (euros), en el orden de AMOUNT_FIELDS.
const BAND_FLOORS = [0, 20, 50, 100, 300];

export type Audience = {
  /** Lo que se cuenta: unidades de una subcategoría o de todo el mercado, o señales con un ticket de cierto importe. */
  metric: 'units' | 'signals';
  value: number;
  change: number | null;
  /** El contador del que sale, para el pie «Fuente». */
  source: string;
  /** Aproximación: el tramo es del ticket entero y la condición mira una línea. */
  estimated: boolean;
};

/**
 * A cuánta compra verificada llega una condición en el periodo, con lo que
 * publican los contadores. Con subcategoría, sus unidades (exacto). Solo con
 * importe mínimo, las señales con un ticket desde el primer tramo que
 * empieza en ese importe o más (estimado). Sin nada, las unidades de todo el
 * mercado (exacto). Son unidades o señales, no personas: la señal no dice
 * color, talla ni tienda, así que esos requisitos no se pueden contar.
 */
export function audienceFor(form: Pick<OfferForm, 'subcategory' | 'minAmount'>, history: Pick<History, 'totals' | 'demo'> | undefined): Audience | null {
  if (!history) return null;
  const current = history.totals.current;
  const read = (field: keyof AegisState) => Number(current[field] ?? 0);
  if (form.subcategory) {
    const field = subcategoryField(form.subcategory);
    return { metric: 'units', value: read(field), change: counterChange(history, field), source: 'signals*', estimated: false };
  }
  const min = Number(form.minAmount.replace(',', '.'));
  if (Number.isFinite(min) && min > 0) {
    const first = BAND_FLOORS.findIndex(floor => floor >= min);
    const fields = AMOUNT_FIELDS.slice(first === -1 ? AMOUNT_FIELDS.length - 1 : first);
    const value = fields.reduce((sum, f) => sum + read(f), 0);
    const before = history.totals.previous ? fields.reduce((sum, f) => sum + Number(history.totals.previous?.[f] ?? 0), 0) : 0;
    const change = !comparable(history) || before === 0 ? null : (value - before) / before;
    return { metric: 'signals', value, change, source: 'tickets*', estimated: true };
  }
  return { metric: 'units', value: read('totalSignals'), change: counterChange(history, 'totalSignals'), source: 'totalSignals', estimated: false };
}

/** Lo que hace falta de un ticket del dispositivo (ver VaultEntry en vault.ts). */
export type EntryLike = { receipt: { store: string; nonce: string }; publishedAt?: number; reviewStars?: number };

/**
 * La compra con la que este cliente puede reseñar una tienda: hecha allí,
 * con la señal publicada (el crédito ya está en cadena) y sin reseña. La
 * reseña va con una compra, no con el cupón: un cupón canjeado no basta.
 */
export function reviewableReceipt<E extends EntryLike>(entries: readonly E[], storeKey: string): E | null {
  return entries.find(e => e.receipt.store === storeKey && e.publishedAt && e.reviewStars === undefined) ?? null;
}

/** Los cinco pasos del recorrido de una oferta, en orden. */
export const FLOW_STEPS = ['purchase', 'proof', 'coupon', 'redeem', 'review'] as const;
export type FlowStep = typeof FLOW_STEPS[number];

/**
 * En qué punto del recorrido está una oferta para este cliente: cuántos
 * pasos lleva hechos y cuál toca ahora (o null si ninguno: aún no la cumple,
 * caducó o ya no queda nada que hacer). Tras el canje, la reseña toca si hay
 * una compra en esa tienda con la que darla, y cuenta como hecha si ya la dio.
 */
export function flowOf(status: OfferStatus, review: { possible: boolean; given: boolean }): { done: number; now: FlowStep | null } {
  switch (status) {
    case 'notYet':
    case 'publishFirst':
    case 'expired': return { done: 0, now: status === 'expired' ? null : 'purchase' };
    case 'eligible': return { done: 1, now: 'proof' };
    case 'coupon': return { done: 3, now: 'redeem' };
    case 'redeemed':
      if (review.possible) return { done: 4, now: 'review' };
      return review.given ? { done: 5, now: null } : { done: 4, now: null };
  }
}

/**
 * Una lectura del catálogo: las ofertas con sus solicitudes, las reseñas de
 * cada tienda y, si se sabe, los cupones canjeados (los de la cadena). Con el
 * mercado generado, `applicationsOnChain` son las solicitudes de la cadena
 * solas (ver CampaignJSON en rewards.ts).
 */
export type CatalogSnapshot = {
  campaigns: readonly (Pick<CatalogCampaign, 'id' | 'store' | 'applications'> & { applicationsOnChain?: number })[];
  stores: readonly { publicKey: string; reviews: number; stars: number }[];
  redeemed: number | null;
};

/** Lo que ha pasado entre dos lecturas. `count` agrupa varias solicitudes o canjes; `stars`, las de las reseñas nuevas. */
export type CatalogEvent =
  | { kind: 'publish'; campaignId: string; store: string }
  | { kind: 'apply'; campaignId: string; store: string; count: number }
  | { kind: 'redeem'; count: number }
  | { kind: 'review'; store: string; count: number; stars: number };

/** Las solicitudes de una oferta que han entrado en la cadena, sin el extra generado. */
export const chainApplications = (c: CatalogSnapshot['campaigns'][number]) => c.applicationsOnChain ?? c.applications;

/**
 * Los eventos entre dos lecturas seguidas del catálogo: ofertas nuevas,
 * solicitudes de cada oferta, cupones canjeados (sin saber de qué oferta: el
 * identificador del cupón no lo dice) y reseñas de cada tienda. La primera
 * lectura no tiene con qué compararse: sin eventos. De nadie se sabe quién es.
 * Las solicitudes, solo las de la cadena: el extra generado aparece de golpe
 * cuando el backend termina de cargar su base y no es nada que acabe de pasar.
 */
export function catalogActivity(before: CatalogSnapshot | null, after: CatalogSnapshot): CatalogEvent[] {
  if (!before) return [];
  const events: CatalogEvent[] = [];
  const known = new Map(before.campaigns.map(c => [c.id, c]));
  for (const c of after.campaigns) {
    const old = known.get(c.id);
    const now = chainApplications(c);
    if (!old) {
      events.push({ kind: 'publish', campaignId: c.id, store: c.store });
      if (now > 0) events.push({ kind: 'apply', campaignId: c.id, store: c.store, count: now });
    } else if (now > chainApplications(old)) {
      events.push({ kind: 'apply', campaignId: c.id, store: c.store, count: now - chainApplications(old) });
    }
  }
  if (before.redeemed !== null && after.redeemed !== null && after.redeemed > before.redeemed) {
    events.push({ kind: 'redeem', count: after.redeemed - before.redeemed });
  }
  for (const s of after.stores) {
    const old = before.stores.find(x => x.publicKey === s.publicKey);
    if (old && s.reviews > old.reviews) {
      events.push({ kind: 'review', store: s.publicKey, count: s.reviews - old.reviews, stars: s.stars - old.stars });
    }
  }
  return events;
}
