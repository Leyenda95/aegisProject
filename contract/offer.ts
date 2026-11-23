/**
 * Condiciones y campañas con la forma que espera el contrato, y su versión
 * en JSON (la que sirve el backend y pinta la web).
 *
 * Solo importa TIPOS del contrato compilado (ver receipt.ts).
 */
import type { Campaign, Color, Condition, Reward, SizeScale, StoreRule, Subcategory } from './managed/aegis/contract/index.js';
import { fromHex, NO_COLOR, NO_SIZE, toHex } from './receipt.js';

// Valores del enum StoreRule del contrato (ver nota en receipt.ts).
export const ANY_STORE = 0 as StoreRule;
export const SAME_STORE = 1 as StoreRule;
export const OTHER_STORE = 2 as StoreRule;

/** Requisitos de una condición tal y como los piensa una tienda; lo que no se indica no se exige. */
export type ConditionInput = {
  subcategory?: Subcategory;
  color?: Color;
  size?: { scale: SizeScale; min: bigint; max: bigint };
  minAmount?: bigint;
  purchasedAfter?: bigint;
  store?: StoreRule;
};

export function buildCondition(input: ConditionInput = {}): Condition {
  return {
    subcategory: { is_some: input.subcategory !== undefined, value: input.subcategory ?? (0 as Subcategory) },
    color: { is_some: input.color !== undefined, value: input.color ?? NO_COLOR },
    sizeScale: input.size?.scale ?? NO_SIZE,
    sizeMin: input.size?.min ?? 0n,
    sizeMax: input.size?.max ?? 0n,
    minAmount: input.minAmount ?? 0n,
    purchasedAfter: input.purchasedAfter ?? 0n,
    store: input.store ?? ANY_STORE,
  };
}

/** La lectura inversa: qué exige una condición leída del contrato. */
export function readCondition(c: Condition): ConditionInput {
  return {
    ...(c.subcategory.is_some ? { subcategory: c.subcategory.value } : {}),
    ...(c.color.is_some ? { color: c.color.value } : {}),
    ...(c.sizeScale !== NO_SIZE ? { size: { scale: c.sizeScale, min: c.sizeMin, max: c.sizeMax } } : {}),
    ...(c.minAmount > 0n ? { minAmount: c.minAmount } : {}),
    ...(c.purchasedAfter > 0n ? { purchasedAfter: c.purchasedAfter } : {}),
    ...(c.store !== ANY_STORE ? { store: c.store } : {}),
  };
}

/** Condición apta para JSON: mismos campos opcionales; enums como número y enteros grandes como texto. */
export type ConditionJSON = {
  subcategory?: number;
  color?: number;
  size?: { scale: number; min: number; max: number };
  /** Céntimos. */
  minAmount?: string;
  /** Milisegundos desde 1970, como el timestamp del recibo. */
  purchasedAfter?: string;
  store?: number;
};

export function conditionToJSON(c: Condition): ConditionJSON {
  const input = readCondition(c);
  return {
    ...(input.subcategory !== undefined ? { subcategory: Number(input.subcategory) } : {}),
    ...(input.color !== undefined ? { color: Number(input.color) } : {}),
    ...(input.size ? { size: { scale: Number(input.size.scale), min: Number(input.size.min), max: Number(input.size.max) } } : {}),
    ...(input.minAmount !== undefined ? { minAmount: input.minAmount.toString() } : {}),
    ...(input.purchasedAfter !== undefined ? { purchasedAfter: input.purchasedAfter.toString() } : {}),
    ...(input.store !== undefined ? { store: Number(input.store) } : {}),
  };
}

export function conditionFromJSON(j: ConditionJSON): Condition {
  return buildCondition({
    ...(j.subcategory !== undefined ? { subcategory: j.subcategory as Subcategory } : {}),
    ...(j.color !== undefined ? { color: j.color as Color } : {}),
    ...(j.size ? { size: { scale: j.size.scale as SizeScale, min: BigInt(j.size.min), max: BigInt(j.size.max) } } : {}),
    ...(j.minAmount !== undefined ? { minAmount: BigInt(j.minAmount) } : {}),
    ...(j.purchasedAfter !== undefined ? { purchasedAfter: BigInt(j.purchasedAfter) } : {}),
    ...(j.store !== undefined ? { store: j.store as StoreRule } : {}),
  });
}

/** Lo que ofrece una campaña: una subcategoría y, si se quiere, un color. Sin nada, vale en toda la tienda. */
export type RewardInput = { subcategory?: Subcategory; color?: Color };

export function buildReward(input: RewardInput = {}): Reward {
  return {
    subcategory: { is_some: input.subcategory !== undefined, value: input.subcategory ?? (0 as Subcategory) },
    color: { is_some: input.color !== undefined, value: input.color ?? NO_COLOR },
  };
}

/** Lo ofrecido apto para JSON: enums como número; {} es toda la tienda. */
export type RewardJSON = { subcategory?: number; color?: number };

export function rewardToJSON(r: Reward): RewardJSON {
  return {
    ...(r.subcategory.is_some ? { subcategory: Number(r.subcategory.value) } : {}),
    ...(r.color.is_some ? { color: Number(r.color.value) } : {}),
  };
}

export function rewardFromJSON(j: RewardJSON): Reward {
  return buildReward({
    ...(j.subcategory !== undefined ? { subcategory: j.subcategory as Subcategory } : {}),
    ...(j.color !== undefined ? { color: j.color as Color } : {}),
  });
}

/** Campaña apta para JSON, con lo que se sabe de ella en el contrato. */
export type CampaignJSON = {
  id: string;
  /** Clave pública de la tienda que oferta, en hex. */
  store: string;
  condition: ConditionJSON;
  /** Lo que ofrece; {} es toda la tienda. */
  reward: RewardJSON;
  /** Descuento en tanto por ciento. */
  discount: number;
  /** Caducidad en milisegundos desde 1970; "0" si no caduca. */
  expiry: string;
  /** Cuántas veces se ha aplicado. */
  applications: number;
};

export function campaignToJSON(id: bigint, campaign: Campaign, applications: bigint): CampaignJSON {
  return {
    id: id.toString(),
    store: toHex(campaign.store),
    condition: conditionToJSON(campaign.condition),
    reward: rewardToJSON(campaign.reward),
    discount: Number(campaign.discount),
    expiry: campaign.expiry.toString(),
    applications: Number(applications),
  };
}

export function campaignFromJSON(j: CampaignJSON): { id: bigint; campaign: Campaign } {
  return {
    id: BigInt(j.id),
    campaign: {
      store: fromHex(j.store),
      condition: conditionFromJSON(j.condition),
      reward: rewardFromJSON(j.reward),
      discount: BigInt(j.discount),
      expiry: BigInt(j.expiry),
    },
  };
}
