// Lógica pura de las ofertas, sin red ni runtime del contrato: cómo se lee
// una condición en palabras y en qué situación está cada oferta para el
// cliente. Lo que el cliente lee aquí es exactamente lo que demostrará al
// aplicar, y nada más.
import type { CampaignJSON, ConditionJSON, RewardJSON } from '../../contract/offer.ts';
import {
  CATEGORY_LABELS, COLORS, COLOR_LABELS, SIZE_SCALES, STORE_RULES, SUBCATEGORY_INDEX, SUBCATEGORY_LABELS,
  type ColorName, type Lang, type StoreRuleName,
} from './api.ts';
import { SIZE_OPTIONS, SUBCAT_TO_CATEGORY, formatEUR, sizeKindOf, sizeLabel } from './catalog.ts';
import type { Coupon } from './coupons.ts';
import { T } from './i18n.ts';

/** Subcategoría con su categoría: "Calzado" existe en Moda y en Deportes. */
export function subcategoryName(index: number, lang: Lang): string {
  const sub = SUBCATEGORY_INDEX[index] ?? 'other';
  const category = SUBCAT_TO_CATEGORY[sub] ?? 'other';
  return sub === 'other' ? CATEGORY_LABELS[lang].other : `${SUBCATEGORY_LABELS[lang][sub]} (${CATEGORY_LABELS[lang][category]})`;
}

/**
 * Los requisitos de una condición, uno por frase, en el orden en que se
 * piensan: qué, cómo, cuánto, cuándo y dónde. Sin requisitos, una sola
 * frase: vale cualquier compra verificada.
 */
export function describeCondition(c: ConditionJSON, lang: Lang): string[] {
  const t = T[lang];
  const clauses: string[] = [];
  if (c.subcategory !== undefined) clauses.push(t.offerClauseBought(subcategoryName(c.subcategory, lang)));
  if (c.color !== undefined) clauses.push(t.offerClauseColor(COLOR_LABELS[lang][COLORS[c.color] ?? 'none']));
  if (c.size) clauses.push(sizeClause(c.size, lang));
  if (c.minAmount !== undefined) clauses.push(t.offerClauseAmount(formatEUR(Number(c.minAmount), lang)));
  if (c.purchasedAfter !== undefined) {
    const since = new Date(Number(c.purchasedAfter)).toLocaleDateString(t.locale, { day: 'numeric', month: 'long', year: 'numeric' });
    clauses.push(t.offerClauseSince(since));
  }
  const where = { any: null, same: t.offerClauseSameStore, other: t.offerClauseOtherStore }[STORE_RULES[c.store ?? 0] ?? 'any'];
  if (where) clauses.push(where);
  return clauses.length > 0 ? clauses : [t.offerClauseAny];
}

/** El rango de tallas en palabras; un rango de una sola talla se dice como una talla. */
function sizeClause(size: NonNullable<ConditionJSON['size']>, lang: Lang): string {
  const t = T[lang];
  const kind = SIZE_SCALES[size.scale] === 'shoe' ? 'shoe' : 'apparel';
  const [min, max] = [sizeLabel(kind, size.min), sizeLabel(kind, size.max)];
  return min === max ? t.offerClauseSizeOne(kind, min) : t.offerClauseSizeRange(kind, min, max);
}

/**
 * En qué punto está una oferta para este cliente:
 * - `redeemed`: ya canjeó su cupón.
 * - `coupon`: aplicó y tiene el cupón sin canjear.
 * - `eligible`: tiene una compra con la señal publicada que cumple; puede aplicar.
 * - `publishFirst`: una compra suya cumple, pero aún no ha publicado su señal.
 * - `expired`: la oferta caducó sin que aplicara.
 * - `notYet`: ninguna compra suya cumple.
 */
export type OfferStatus = 'redeemed' | 'coupon' | 'eligible' | 'publishFirst' | 'expired' | 'notYet';

export function offerStatus(
  campaign: CampaignJSON,
  facts: { coupon?: Coupon; meetsPublished: boolean; meetsPending: boolean; now: number },
): OfferStatus {
  if (facts.coupon?.redeemedAt) return 'redeemed';
  if (facts.coupon) return 'coupon';
  const expiry = Number(campaign.expiry);
  if (expiry > 0 && expiry < facts.now) return 'expired';
  if (facts.meetsPublished) return 'eligible';
  return facts.meetsPending ? 'publishFirst' : 'notYet';
}

// Las ofertas en las que el cliente puede hacer algo, primero.
const STATUS_ORDER: OfferStatus[] = ['coupon', 'eligible', 'publishFirst', 'notYet', 'redeemed', 'expired'];

/** Ordena por lo accionable que es cada oferta; dentro de cada grupo, la más nueva primero. */
export function sortOffers<O extends { campaign: CampaignJSON; status: OfferStatus }>(offers: readonly O[]): O[] {
  return [...offers].sort((a, b) =>
    (STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status)) || (Number(b.campaign.id) - Number(a.campaign.id)),
  );
}

/** Nota media de una tienda con un decimal, o null si aún no tiene reseñas. */
export function averageStars(store: { reviews: number; stars: number } | undefined, lang: Lang): string | null {
  if (!store || store.reviews === 0) return null;
  return (store.stars / store.reviews).toLocaleString(T[lang].locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

/** Días de antigüedad que ofrece el formulario de campaña -> fecha desde la que vale la compra. */
export function purchasedAfterFor(days: number, now: number): string {
  return String(now - days * 86_400_000);
}

/** Nombre de una tienda a partir de su clave pública: las de la demo tienen nombre; las demás, un código. */
export function storeName(
  publicKey: string,
  stores: readonly { id: 'a' | 'b'; publicKey: string }[],
  lang: Lang,
): string {
  const t = T[lang];
  const known = stores.find(s => s.publicKey === publicKey);
  if (!known) return t.storeNameOther(publicKey.slice(0, 6).toUpperCase());
  return known.id === 'a' ? t.storeNameA : t.storeNameB;
}

/** Lo que la tienda rellena al crear una oferta. Vacío o 0 significa "sin ese requisito". */
export type OfferForm = {
  /** Nombre de la subcategoría; '' = cualquier cosa. */
  subcategory: string;
  color: ColorName | '';
  /** Tallas del rango, en la escala de la subcategoría; null = sin límite por ese lado. */
  sizeMin: number | null;
  sizeMax: number | null;
  /** Importe mínimo en euros, como lo escribe la tienda ("50", "49,90"). */
  minAmount: string;
  /** Antigüedad máxima de la compra en días; 0 = en cualquier momento. */
  days: number;
  where: StoreRuleName;
};

export const EMPTY_OFFER_FORM: OfferForm = { subcategory: '', color: '', sizeMin: null, sizeMax: null, minAmount: '', days: 0, where: 'any' };

/**
 * La condición que sale del formulario. El rango de tallas solo cuenta si la
 * subcategoría tiene tallas; un lado sin elegir llega hasta el extremo de la
 * escala y, si los dos se cruzan, se ordenan.
 */
export function conditionFromForm(form: OfferForm, now: number): ConditionJSON {
  const condition: ConditionJSON = {};
  if (form.subcategory) condition.subcategory = SUBCATEGORY_INDEX.indexOf(form.subcategory);
  if (form.color) condition.color = COLORS.indexOf(form.color);
  const size = sizeRange(form);
  if (size) condition.size = size;
  const cents = Math.round(Number(form.minAmount.replace(',', '.')) * 100);
  if (cents > 0) condition.minAmount = String(cents);
  if (form.days > 0) condition.purchasedAfter = purchasedAfterFor(form.days, now);
  if (form.where !== 'any') condition.store = STORE_RULES.indexOf(form.where);
  return condition;
}

/** Lo que ofrece la tienda en el formulario: subcategoría ('' es toda la tienda) y color ('' es cualquiera). */
export type RewardForm = { subcategory: string; color: ColorName | '' };

export const EMPTY_REWARD_FORM: RewardForm = { subcategory: '', color: '' };

/** Lo ofrecido, para el contrato. Sin subcategoría es toda la tienda, y entonces el color no cuenta. */
export function rewardFromForm(form: RewardForm): RewardJSON {
  if (!form.subcategory) return {};
  return {
    subcategory: SUBCATEGORY_INDEX.indexOf(form.subcategory),
    ...(form.color ? { color: COLORS.indexOf(form.color) } : {}),
  };
}

/** Lo que ofrece una campaña, en palabras: «En abrigos de color negro», «En toda la tienda». */
export function describeReward(r: RewardJSON, lang: Lang): string {
  const t = T[lang];
  if (r.subcategory === undefined) return t.offerRewardWhole;
  const color = r.color === undefined ? null : COLOR_LABELS[lang][COLORS[r.color] ?? 'none'];
  return t.offerRewardOn(subcategoryName(r.subcategory, lang), color);
}

/** El rango de tallas del formulario, si la subcategoría tiene tallas y se ha elegido algún lado. */
function sizeRange(form: OfferForm): ConditionJSON['size'] {
  const kind = sizeKindOf(form.subcategory);
  if (!kind || (form.sizeMin === null && form.sizeMax === null)) return undefined;
  const options = SIZE_OPTIONS[kind];
  const bounds = [form.sizeMin ?? options[0], form.sizeMax ?? options[options.length - 1]];
  return { scale: SIZE_SCALES.indexOf(kind), min: Math.min(...bounds), max: Math.max(...bounds) };
}

/**
 * El formulario que propone la demo a la tienda que quiere clientes nuevos:
 * quien compró lo mismo que lleva ese recibo (su línea de más importe), en
 * otra tienda. Sin recibo, el formulario vacío.
 */
export function offerFormFor(receipt: { lines: readonly { subcategory: number }[] } | undefined): OfferForm {
  const subcategory = receipt ? SUBCATEGORY_INDEX[receipt.lines[0]?.subcategory ?? -1] : undefined;
  return subcategory && subcategory !== 'other' ? { ...EMPTY_OFFER_FORM, subcategory, where: 'other' } : EMPTY_OFFER_FORM;
}


/**
 * Ofertas de muestra que publica la tienda b al cargar los datos de partida
 * (/setup), para que la pestaña Ofertas no empiece vacía. Cruzan productos:
 * zapatos a quien compró pantalones en los últimos 30 días, ropa deportiva a
 * quien compró zapatillas de deporte y un abrigo negro a quien compró
 * camisetas blancas, en cualquier tienda.
 */
export function sampleOffers(now: number): { store: 'b'; condition: ConditionJSON; reward: RewardJSON; discount: number }[] {
  const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);
  return [
    // Zapatos para quien compró pantalones en los últimos 30 días.
    { store: 'b', condition: { subcategory: sub('bottoms'), purchasedAfter: purchasedAfterFor(30, now) }, reward: { subcategory: sub('shoes') }, discount: 15 },
    // Ropa deportiva para quien compró zapatillas de deporte.
    { store: 'b', condition: { subcategory: sub('footwear') }, reward: { subcategory: sub('clothing') }, discount: 10 },
    // Un abrigo negro para quien compró camisetas blancas.
    { store: 'b', condition: { subcategory: sub('tops'), color: COLORS.indexOf('white') }, reward: { subcategory: sub('outerwear'), color: COLORS.indexOf('black') }, discount: 20 },
  ];
}
