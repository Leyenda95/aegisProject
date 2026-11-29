// Las seis ofertas de muestra de antes, publicadas en el contrato de Preprod
// sin caducidad, que no se pueden borrar: el catálogo no las enseña (ver
// withoutRetiredOffers en frontend/src/sampleOffers.ts, de donde sale esta
// lista). El mercado generado tampoco las cuenta: las ofertas activas de las
// cifras son las que enseña el catálogo.
import type { CampaignJSON, ConditionJSON, RewardJSON } from '../../contract/offer.js';
import type { StoreId } from './contract.js';

/** Regla de tienda de una condición (STORE_RULES en el frontend): 1 la misma tienda, 2 otra. */
const SAME = 1;
const OTHER = 2;
/** Subcategorías y colores por su posición en el contrato. */
const SUB = { shoes: 6, tops: 7, bottoms: 8, outerwear: 10, clothing: 17, footwear: 18, furniture: 20, decor: 22 } as const;
const WHITE = 2;

const RETIRED: readonly { store: StoreId; condition: ConditionJSON; reward: RewardJSON; discount: number; since?: true }[] = [
  { store: 'b', condition: { store: OTHER }, reward: {}, discount: 10 },
  { store: 'b', condition: { subcategory: SUB.furniture, store: OTHER }, reward: { subcategory: SUB.decor }, discount: 15 },
  { store: 'e', condition: { subcategory: SUB.tops, color: WHITE, store: OTHER }, reward: { subcategory: SUB.outerwear }, discount: 20 },
  { store: 'd', condition: { subcategory: SUB.bottoms, store: OTHER }, since: true, reward: { subcategory: SUB.shoes }, discount: 15 },
  { store: 'c', condition: { subcategory: SUB.footwear, store: OTHER }, reward: { subcategory: SUB.clothing }, discount: 10 },
  { store: 'a', condition: { minAmount: '5000', store: SAME }, reward: {}, discount: 5 },
];

const conditionShape = (c: ConditionJSON) => JSON.stringify([
  c.subcategory ?? null, c.color ?? null, c.size ? [c.size.scale, c.size.min, c.size.max] : null, c.minAmount ?? null, c.store ?? 0,
]);
const rewardShape = (r: RewardJSON) => JSON.stringify([r.subcategory ?? null, r.color ?? null]);

/** ¿Es una de las ofertas de muestra de antes? `keyOf` da la clave pública (hex) de una tienda de demo. */
export function isRetiredOffer(campaign: Pick<CampaignJSON, 'store' | 'condition' | 'reward' | 'discount' | 'expiry'>, keyOf: (id: StoreId) => string): boolean {
  if (campaign.expiry !== '0') return false;
  const { purchasedAfter, ...condition } = campaign.condition;
  return RETIRED.some((old) => keyOf(old.store).toLowerCase() === campaign.store.toLowerCase()
    && (purchasedAfter !== undefined) === (old.since === true)
    && conditionShape(condition) === conditionShape(old.condition)
    && rewardShape(campaign.reward) === rewardShape(old.reward)
    && campaign.discount === old.discount);
}
