// Recompensas con prueba de compra: lo que la web le pide al backend para
// ver las ofertas de las tiendas, crear una, aplicar con una compra
// verificada, canjear el cupón y reseñar (ver docs/perfiles-anonimos.md).
//
// Mismo reparto que en lace.ts: el backend construye y prueba cada
// transacción; la paga el patrocinio o, si no hay, la wallet conectada.
import type { CampaignJSON as ChainCampaignJSON, ConditionJSON, RewardJSON } from '../../contract/offer.ts';
import { API_BASE, type Lang } from './api.ts';
import { requestError, retryIfOvertaken } from './backendError.ts';
import { customerSecret } from './customer.ts';
import { T } from './i18n.ts';
import {
  payIfNotSponsored, payLocallyProven, pollUntil, sealedPart, type ConnectedAPI, type ReceiptJSON,
} from './lace.ts';
import { hasId, publicSetsFromJSON, type PublicSets } from './publicSets.ts';
import { setupAuthHeader } from './setupToken.ts';

export type { ConditionJSON, RewardJSON };

/**
 * Una oferta como la sirve GET /campaigns: la del contrato y, si el historial
 * ya lo sabe, cuándo se publicó (ms). Con el mercado generado (solo en
 * Preprod), `applications` lleva además un extra de solicitudes generadas y
 * `applicationsOnChain` son las de la cadena solas.
 */
export type CampaignJSON = ChainCampaignJSON & { publishedAt?: number; applicationsOnChain?: number };

/** ¿Llevan estas ofertas solicitudes generadas? Entonces sus solicitudes no salen solo del contrato. */
export function withGenerated(campaigns: readonly CampaignJSON[]): boolean {
  return campaigns.some(c => c.applicationsOnChain !== undefined);
}

/**
 * Las diecisiete tiendas de la demo (ver STORE_IDS en el backend): `a` es la de la
 * caja; las demás publican ofertas para llegar a clientes nuevos.
 */
export type StoreId =
  | 'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h' | 'i' | 'j'
  | 'k' | 'l' | 'm' | 'n' | 'o' | 'p' | 'q';
export type DemoStore = {
  id: StoreId;
  /** Clave pública, en hex: es lo que lleva una campaña y un recibo. */
  publicKey: string;
  registered: boolean;
  reviews: number;
  /** Suma de las estrellas de todas sus reseñas. */
  stars: number;
};

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${API_BASE}${path}`);
  if (!r.ok) throw new Error(`Request failed (${r.status})`);
  return r.json() as Promise<T>;
}

async function postJson<T>(path: string, body: unknown, headers: Record<string, string> = {}): Promise<T> {
  const r = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw await requestError(r, `Backend error ${r.status}`);
  return r.json() as Promise<T>;
}

export async function getStores(): Promise<DemoStore[]> {
  return (await getJson<{ stores: DemoStore[] }>('/stores')).stores;
}

/** Las ofertas publicadas, la más nueva primero. */
export async function getCampaigns(): Promise<CampaignJSON[]> {
  return (await getJson<{ campaigns: CampaignJSON[] }>('/campaigns')).campaigns;
}

/** Clave de TanStack Query de la descarga de los conjuntos públicos, la misma para todas las comprobaciones. */
export const PUBLIC_SETS_KEY = ['public-sets'] as const;

// Cuánto se reutiliza una descarga de GET /public-sets: las esperas de
// pollUntil (cada 1,5 s) y el sondeo de los cupones que coinciden en ese
// rato comparten una sola petición.
const PUBLIC_SETS_FRESH_MS = 1_000;
let lastPublicSets: { at: number; sets: Promise<PublicSets> } | null = null;

/**
 * Los conjuntos públicos del contrato (anuladores de señales, cupones
 * emitidos y canjeados), enteros. La petición no lleva nada del cliente: si
 * su señal o su cupón está, lo mira el dispositivo (ver publicSets.ts).
 */
export function getPublicSets(): Promise<PublicSets> {
  const now = Date.now();
  if (lastPublicSets && now - lastPublicSets.at < PUBLIC_SETS_FRESH_MS) return lastPublicSets.sets;
  const sets = getJson<unknown>('/public-sets').then(publicSetsFromJSON);
  const entry = { at: now, sets };
  lastPublicSets = entry;
  sets.catch(() => { if (lastPublicSets === entry) lastPublicSets = null; });
  return sets;
}

/** Si el cupón de esa llave está emitido y si ya se canjeó, mirado en el dispositivo. */
async function couponStatus(campaignId: string, key: string): Promise<{ issued: boolean; redeemed: boolean }> {
  const [{ couponIdOf }, sets] = await Promise.all([import('./proofs.ts'), getPublicSets()]);
  const id = couponIdOf(campaignId, key);
  return { issued: hasId(sets.coupons, id), redeemed: hasId(sets.redeemedCoupons, id) };
}

/** Para las esperas: un fallo de red cuenta como "todavía no", y pollUntil vuelve a probar. */
async function orFalse(check: () => Promise<boolean>): Promise<boolean> {
  try {
    return await check();
  } catch {
    return false;
  }
}

type Built = { sponsored?: boolean; tx?: string };

/**
 * Dónde se genera la prueba de una llamada del cliente. Con `localProof`, en
 * su equipo: ni el recibo ni el secreto llegan al backend (ver localProver.ts).
 * Sin él, los recibe el backend para probar, y no los guarda.
 */
export type ProofOptions = {
  localProof?: boolean;
  /** Hay patrocinio disponible para pagar la comisión. */
  sponsored?: boolean;
  contractAddress?: string | null;
  /** La transacción ya está enviada y solo falta verla confirmada. */
  onWaiting?: () => void;
};

/**
 * Prueba una llamada del cliente donde este haya elegido y la paga. Devuelve
 * true si la pagó el patrocinio. Probada en su equipo, si otra transacción se
 * adelanta, se vuelve a probar una vez sin avisar; si vuelve a pasar, falla
 * con `failText`, el error de siempre de esa acción.
 */
async function proveAndPay(
  lace: ConnectedAPI | null,
  lang: Lang,
  { localProof = false, sponsored = false, contractAddress = null }: ProofOptions,
  local: (prover: typeof import('./localProver.ts'), contractAddress: string) => Promise<string>,
  remote: () => Promise<Built>,
  failText: string,
): Promise<boolean> {
  if (!localProof) return payIfNotSponsored(lace, await remote(), lang);
  if (!contractAddress) throw new Error('Contract not deployed yet');
  const address = contractAddress;
  const prover = await import('./localProver.ts');
  // Cada prueba pide antes el estado del contrato (ver proveLocally).
  return retryIfOvertaken(async () => payLocallyProven(lace, await local(prover, address), sponsored, lang), failText);
}

/**
 * El crédito de una compra entra en el contrato con su señal. Hasta que esa
 * transacción se confirma no se puede demostrar nada con ella: se espera aquí,
 * en vez de dejar que la prueba falle por haber ido demasiado deprisa.
 */
async function untilCredited(receipt: ReceiptJSON, lang: Lang): Promise<void> {
  const { nullifierOf } = await import('./proofs.ts');
  const nullifier = nullifierOf(sealedPart(receipt));
  await pollUntil(() => orFalse(async () => hasId((await getPublicSets()).usedReceipts, nullifier)), lang);
}

/**
 * Una tienda de la demo publica una oferta. No resuelve hasta que la campaña
 * aparece en el contrato, y devuelve la lista ya con ella. `setupToken`: el
 * token de configuración, que el backend pide para las tiendas c, d y e
 * (solo las usa /setup, ver setupToken.ts).
 */
export async function createCampaign(
  lace: ConnectedAPI | null,
  /** `expiry`: caducidad en ms desde 1970, en texto; sin ella, no caduca. */
  offer: { store: StoreId; condition: ConditionJSON; reward: RewardJSON; discount: number; expiry?: string },
  lang: Lang,
  onWaiting?: () => void,
  setupToken: string | null = null,
): Promise<CampaignJSON[]> {
  const before = (await getCampaigns()).length;
  const built = await postJson<Built>('/campaigns', { ...offer, sponsor: lace === null }, setupAuthHeader(setupToken));
  await payIfNotSponsored(lace, built, lang);
  onWaiting?.();
  let campaigns: CampaignJSON[] = [];
  await pollUntil(async () => (campaigns = await getCampaigns()).length > before, lang);
  return campaigns;
}

/**
 * El cliente aplica a una oferta con una compra suya que la cumple. La prueba
 * dice "tengo una compra verificada que cumple" y nada más. No resuelve hasta
 * que el cupón está emitido, y devuelve su llave.
 *
 * Se puede repetir sin miedo: si el cupón ya estaba emitido (la página se
 * cerró a medias, o se borró el cupón del dispositivo), no se prueba ni se
 * paga nada, solo se devuelve la llave.
 */
export async function applyToOffer(
  lace: ConnectedAPI | null,
  campaignId: string,
  receipt: ReceiptJSON,
  lang: Lang,
  options: ProofOptions = {},
): Promise<string> {
  const { couponKey } = await import('./proofs.ts');
  const key = couponKey(customerSecret(), campaignId);
  if ((await couponStatus(campaignId, key)).issued) return key;

  await untilCredited(receipt, lang);
  await proveAndPay(
    lace, lang, options,
    (prover, address) => prover.proveApplyLocally(campaignId, sealedPart(receipt), customerSecret(), address),
    () => postJson<Built>('/build-tx/apply', {
      campaignId, receipt: sealedPart(receipt), customerSecret: customerSecret(), sponsor: lace === null,
    }),
    T[lang].offerError,
  );
  options.onWaiting?.();
  await pollUntil(() => orFalse(async () => (await couponStatus(campaignId, key)).issued), lang);
  return key;
}

/** La tienda de la campaña canjea un cupón con la llave que le enseña el cliente. No resuelve hasta verlo canjeado. */
export async function redeemCoupon(
  lace: ConnectedAPI | null,
  campaignId: string,
  key: string,
  lang: Lang,
  onWaiting?: () => void,
): Promise<void> {
  const built = await postJson<Built>('/redeem-coupon', { campaignId, key, sponsor: lace === null });
  await payIfNotSponsored(lace, built, lang);
  onWaiting?.();
  await pollUntil(() => orFalse(async () => (await couponStatus(campaignId, key)).redeemed), lang);
}

/**
 * Reseña verificada: el cliente puntúa a la tienda demostrando que compró
 * allí, sin decir qué compra ni quién es. No resuelve hasta que la tienda
 * tiene una reseña más.
 */
export async function reviewStore(
  lace: ConnectedAPI | null,
  receipt: ReceiptJSON,
  stars: number,
  lang: Lang,
  options: ProofOptions = {},
): Promise<void> {
  const reviewsOf = async () => (await getStores()).find(s => s.publicKey === receipt.store)?.reviews ?? 0;
  const before = await reviewsOf();
  await untilCredited(receipt, lang);
  await proveAndPay(
    lace, lang, options,
    (prover, address) => prover.proveReviewLocally(stars, sealedPart(receipt), customerSecret(), address),
    () => postJson<Built>('/build-tx/review', {
      store: receipt.store, stars, receipt: sealedPart(receipt), customerSecret: customerSecret(), sponsor: lace === null,
    }),
    T[lang].reviewError,
  );
  options.onWaiting?.();
  await pollUntil(async () => (await reviewsOf()) > before, lang);
}

// El código que lleva el QR de un cupón: la campaña y la llave que solo
// puede calcular el cliente. Quien lo lee puede canjearlo, así que solo se
// enseña en la tienda.
const COUPON_PREFIX = 'AEGC1:';

export function couponCode(campaignId: string, key: string): string {
  return `${COUPON_PREFIX}${campaignId}:${key}`;
}

export function parseCouponCode(code: string): { campaignId: string; key: string } | null {
  const match = /^AEGC1:(\d+):([0-9a-f]{64})$/.exec(code.trim());
  return match ? { campaignId: match[1], key: match[2] } : null;
}
