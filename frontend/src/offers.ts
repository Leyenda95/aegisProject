// Lógica pura de las ofertas, sin red ni runtime del contrato: cómo se lee
// una condición en palabras y en qué situación está cada oferta para el
// cliente. Lo que el cliente lee aquí es exactamente lo que demostrará al
// aplicar, y nada más.
import type { CampaignJSON, ConditionJSON, RewardJSON } from '../../contract/offer.ts';
import { DAY_MS, TIME_OFFSET_MS } from '../../contract/signal.ts';
import {
  CATEGORY_LABELS, COLORS, COLOR_LABELS, SIZE_SCALES, STORE_RULES, SUBCATEGORY_INDEX, SUBCATEGORY_LABELS,
  type AegisState, type ColorName, type Counts, type History, type Lang, type OfferProposal, type StoreRuleName,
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
 * Lo que compró el cliente, para el requisito «Compraste ...»: la
 * subcategoría sola. Solo si otra subcategoría se llama igual en ese idioma
 * («Calzado» de Moda y de Deportes) lleva la categoría, para no confundirlas.
 */
export function boughtName(index: number, lang: Lang): string {
  const sub = SUBCATEGORY_INDEX[index] ?? 'other';
  const label = SUBCATEGORY_LABELS[lang][sub] ?? CATEGORY_LABELS[lang].other;
  const shared = SUBCATEGORY_INDEX.some(other => other !== sub && SUBCATEGORY_LABELS[lang][other] === label);
  return shared ? subcategoryName(index, lang) : label;
}

// El contrato cuenta los días en hora fija UTC+1 (ver contract/signal.ts):
// las ventanas de las ofertas, también.
const DAY = Number(DAY_MS);
const OFFSET = Number(TIME_OFFSET_MS);

/** Una ventana de tiempo de una oferta: desde cuándo vale la compra y cuándo caduca la oferta (ms). */
export type OfferWindow = { purchasedAfter: string; expiry: string };

/** El día de `now` en UTC+1: sus 00:00 en ms y una fecha UTC con su año, mes, día y día de la semana. */
function dayOf(now: number): { start: number; date: Date } {
  const day = Math.floor((now + OFFSET) / DAY);
  return { start: day * DAY - OFFSET, date: new Date(day * DAY) };
}

/** «Este mes»: desde las 00:00 del día 1 hasta el último instante del mes, en UTC+1. */
export function monthWindow(now: number): OfferWindow {
  const { date } = dayOf(now);
  const [year, month] = [date.getUTCFullYear(), date.getUTCMonth()];
  const start = Date.UTC(year, month, 1) - OFFSET;
  const next = Date.UTC(year, month + 1, 1) - OFFSET;
  return { purchasedAfter: String(start), expiry: String(next - 1) };
}

/** «Esta semana»: desde el lunes a las 00:00 hasta el domingo a las 23:59:59, en UTC+1. */
export function weekWindow(now: number): OfferWindow {
  const { start, date } = dayOf(now);
  const monday = start - ((date.getUTCDay() + 6) % 7) * DAY;
  return { purchasedAfter: String(monday), expiry: String(monday + 7 * DAY - 1) };
}

/**
 * El requisito de fecha en palabras: «Comprado esta semana» o «Comprado este
 * mes» si empieza justo cuando empieza la semana o el mes de `now`; si no,
 * la fecha, sin el año cuando es el de `now`.
 */
function sinceText(purchasedAfter: string, now: number, lang: Lang): string {
  const t = T[lang];
  if (purchasedAfter === weekWindow(now).purchasedAfter) return t.offerClauseThisWeek;
  if (purchasedAfter === monthWindow(now).purchasedAfter) return t.offerClauseThisMonth;
  const date = new Date(Number(purchasedAfter));
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return t.offerClauseSince(date.toLocaleDateString(t.locale, { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) }));
}

/** Qué pide un requisito de una condición; `any` es la condición vacía (vale cualquier compra verificada). */
export type ClauseKind = 'subcategory' | 'color' | 'size' | 'amount' | 'since' | 'store' | 'any';

/** Un requisito, con la condición que pide solo eso (para marcarlo uno a uno, ver clauseChecks en proofs.ts). */
export type ClausePart = { kind: ClauseKind; condition: ConditionJSON };

/** Un requisito con su frase. */
export type Clause = ClausePart & { text: string };

/**
 * Los requisitos de una condición, en el orden en que se piensan: qué,
 * cómo, cuánto, cuándo y dónde. Dónde sale siempre, también «en cualquier
 * tienda». Sin requisitos, uno solo: vale cualquier compra verificada.
 */
export function clauseParts(c: ConditionJSON): ClausePart[] {
  const parts: ClausePart[] = [];
  if (c.subcategory !== undefined) parts.push({ kind: 'subcategory', condition: { subcategory: c.subcategory } });
  if (c.color !== undefined) parts.push({ kind: 'color', condition: { color: c.color } });
  if (c.size) parts.push({ kind: 'size', condition: { size: c.size } });
  if (c.minAmount !== undefined) parts.push({ kind: 'amount', condition: { minAmount: c.minAmount } });
  if (c.purchasedAfter !== undefined) parts.push({ kind: 'since', condition: { purchasedAfter: c.purchasedAfter } });
  const rule = STORE_RULES[c.store ?? 0];
  if (rule && rule !== 'any') parts.push({ kind: 'store', condition: { store: c.store } });
  if (parts.length === 0) return [{ kind: 'any', condition: {} }];
  if (rule === 'any') parts.push({ kind: 'store', condition: { store: STORE_RULES.indexOf('any') } });
  return parts;
}

/** La frase de un requisito; la fecha se dice respecto a `now` («este mes», «esta semana»). */
function clauseText({ condition: c, kind }: ClausePart, lang: Lang, now: number): string {
  const t = T[lang];
  switch (kind) {
    case 'subcategory': return t.offerClauseBought(boughtName(c.subcategory!, lang));
    case 'color': return t.offerClauseColor(COLOR_LABELS[lang][COLORS[c.color!] ?? 'none']);
    case 'size': return sizeClause(c.size!, lang);
    case 'amount': return t.offerClauseAmount(formatEUR(Number(c.minAmount), lang));
    case 'since': return sinceText(c.purchasedAfter!, now, lang);
    case 'store': {
      const rule = STORE_RULES[c.store ?? 0];
      return rule === 'same' ? t.offerClauseSameStore : rule === 'other' ? t.offerClauseOtherStore : t.offerClauseAnyStore;
    }
    case 'any': return t.offerClauseAny;
  }
}

/** Los requisitos de una condición, cada uno con su frase (ver clauseParts). */
export function conditionClauses(c: ConditionJSON, lang: Lang, now = Date.now()): Clause[] {
  return clauseParts(c).map(part => ({ ...part, text: clauseText(part, lang, now) }));
}

/** Los requisitos de una condición, uno por frase (ver conditionClauses). */
export function describeCondition(c: ConditionJSON, lang: Lang, now = Date.now()): string[] {
  return conditionClauses(c, lang, now).map(clause => clause.text);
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
export function sortOffers<O extends { campaign: { id: string }; status: OfferStatus }>(offers: readonly O[]): O[] {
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
  stores: readonly { id: import('./rewards.ts').StoreId; publicKey: string }[],
  lang: Lang,
): string {
  const t = T[lang];
  const known = stores.find(s => s.publicKey === publicKey);
  if (!known) return t.storeNameOther(publicKey.slice(0, 6).toUpperCase());
  const names = {
    a: t.storeNameA, b: t.storeNameB, c: t.storeNameC, d: t.storeNameD, e: t.storeNameE,
    f: t.storeNameF, g: t.storeNameG, h: t.storeNameH, i: t.storeNameI, j: t.storeNameJ,
    k: t.storeNameK, l: t.storeNameL, m: t.storeNameM, n: t.storeNameN, o: t.storeNameO,
    p: t.storeNameP, q: t.storeNameQ,
  };
  return names[known.id];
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

/**
 * Lo que ofrece, en corto, para la tarjeta del catálogo: como describeReward
 * pero sin la categoría entre paréntesis («En abrigos»); la tarjeta ya lleva
 * la foto de lo que ofrece.
 */
export function describeRewardShort(r: RewardJSON, lang: Lang): string {
  const t = T[lang];
  const sub = r.subcategory === undefined ? undefined : SUBCATEGORY_INDEX[r.subcategory];
  if (sub === undefined) return t.offerRewardWhole;
  const color = r.color === undefined ? null : COLOR_LABELS[lang][COLORS[r.color] ?? 'none'];
  const label = sub === 'other' ? CATEGORY_LABELS[lang].other : SUBCATEGORY_LABELS[lang][sub];
  return t.offerRewardOn(label, color);
}

/** El rango de tallas del formulario, si la subcategoría tiene tallas y se ha elegido algún lado. */
function sizeRange(form: OfferForm): ConditionJSON['size'] {
  const kind = sizeKindOf(form.subcategory);
  if (!kind || (form.sizeMin === null && form.sizeMax === null)) return undefined;
  const options = SIZE_OPTIONS[kind];
  const bounds = [form.sizeMin ?? options[0], form.sizeMax ?? options[options.length - 1]];
  return { scale: SIZE_SCALES.indexOf(kind), min: Math.min(...bounds), max: Math.max(...bounds) };
}

// Subcategorías por las que una oferta puede preguntar: "otros" no dice nada de nadie.
const OFFER_SUBCATEGORIES = SUBCATEGORY_INDEX.filter(sub => sub !== 'other');

/** Contador público de una subcategoría ('footwear' -> 'signalsFootwear'). */
function subcategoryCounter(sub: string): keyof AegisState {
  return ('signals' + sub[0].toUpperCase() + sub.slice(1)) as keyof AegisState;
}

/**
 * La subcategoría de la última señal pública (las transacciones llegan de la
 * más nueva a la más vieja): la de más unidades de esa señal. Se saltan las
 * cargas de datos de demo y las señales que solo traen "otros".
 */
export function latestSignalSubcategory(recent: readonly { delta: Counts }[]): string | null {
  for (const { delta } of recent) {
    if (Number(delta.isSeeded ?? 0) > 0) continue;
    let best: string | null = null;
    let bestQty = 0;
    for (const sub of OFFER_SUBCATEGORIES) {
      const qty = Number(delta[subcategoryCounter(sub)] ?? 0);
      if (qty > bestQty) [best, bestQty] = [sub, qty];
    }
    if (best) return best;
  }
  return null;
}

/**
 * El formulario que propone la demo a la tienda que quiere clientes nuevos,
 * leído del mercado público: quien compró lo de la última señal, en otra
 * tienda. Sin señales, el formulario vacío.
 */
export function offerFormFromMarket(recent: readonly { delta: Counts }[]): OfferForm {
  const subcategory = latestSignalSubcategory(recent);
  return subcategory ? { ...EMPTY_OFFER_FORM, subcategory, where: 'other' } : EMPTY_OFFER_FORM;
}

/** Todo lo que rellena la tienda al crear una oferta: qué pide, qué ofrece y cuánto. */
export type OfferDraft = { form: OfferForm; offered: RewardForm; discount: number };

/**
 * El formulario que sale de la oferta que propone el agente (OfferProposal,
 * ya validada en el backend). Se vuelve a comprobar aquí, por si el backend
 * es de otra versión: con cualquier cosa que el formulario no sepa mostrar
 * (otro requisito, una posición fuera de rango, un descuento imposible)
 * devuelve null y el formulario no cambia.
 */
export function offerDraftFromProposal(proposal: OfferProposal | undefined): OfferDraft | null {
  if (!proposal) return null;
  const { discount } = proposal;
  const condition = proposal.condition ?? {};
  const reward = proposal.reward ?? {};
  if (!Number.isInteger(discount) || discount < 1 || discount > 100) return null;
  if (Object.keys(condition).some(k => k !== 'subcategory' && k !== 'store')) return null;
  if (Object.keys(reward).some(k => k !== 'subcategory' && k !== 'color')) return null;

  const offerable = (index: number | undefined): string | null | undefined => {
    if (index === undefined) return '';
    const sub = SUBCATEGORY_INDEX[index];
    return sub && sub !== 'other' ? sub : null;
  };
  const bought = offerable(condition.subcategory);
  const offered = offerable(reward.subcategory);
  const where = STORE_RULES[condition.store ?? 0];
  const color = reward.color === undefined ? '' : COLORS[reward.color];
  if (bought === null || offered === null || !where || color === undefined || color === 'none' || (color && !offered)) return null;

  return {
    form: { ...EMPTY_OFFER_FORM, subcategory: bought ?? '', where },
    offered: { subcategory: offered ?? '', color },
    discount,
  };
}

/**
 * Las subcategorías que más suben en un periodo (GET /history), de más a
 * menos. Si el periodo se puede comparar con el anterior (mismo criterio que
 * periodFigures: sin carga de datos de demo en ninguno de los dos), las que
 * tienen más señales que en el anterior, por lo que han subido. Si no, lo
 * único que se sabe es lo que ha subido cada contador dentro del periodo:
 * las que tienen alguna señal, por cuántas.
 */
export function trendingSubcategories(history: Pick<History, 'totals' | 'demo'> | undefined, limit = 4): string[] {
  if (!history) return [];
  const { current, previous } = history.totals;
  const comparable = previous !== null && Number(history.demo?.current ?? 0) === 0 && Number(history.demo?.previous ?? 0) === 0;
  return OFFER_SUBCATEGORIES
    .map(sub => {
      const now = Number(current[subcategoryCounter(sub)] ?? 0);
      const before = comparable ? Number(previous?.[subcategoryCounter(sub)] ?? 0) : 0;
      return { sub, rise: now - before, now };
    })
    .filter(s => s.rise > 0)
    .sort((a, b) => (b.rise - a.rise) || (b.now - a.now))
    .slice(0, limit)
    .map(s => s.sub);
}
