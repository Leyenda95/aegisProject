import type { RewardJSON } from '../../contract/offer.ts';
import { COLORS, SUBCATEGORY_INDEX } from './api.ts';
import { PRODUCTS, PRODUCTS_BY_ID, hashId, type Product } from './catalog.ts';
import type { StoreId } from './rewards.ts';

// Las fotos de las tarjetas del catálogo de ofertas: las del catálogo de
// productos (public/images/products). Nunca la tarjeta regalo: una oferta no
// regala nada, descuenta.
const NEVER = new Set(['tarjeta-regalo']);

/** Lo que vende cada tienda demo, para las ofertas de toda la tienda: tres subcategorías suyas. */
const STORE_SUBCATEGORIES: Record<StoreId, readonly [string, string, string]> = {
  a: ['mobile', 'tops', 'appliances'],
  b: ['decor', 'furniture', 'tools'],
  c: ['equipment', 'footwear', 'supplements'],
  d: ['shoes', 'footwear', 'accessories'],
  e: ['outerwear', 'tops', 'bottoms'],
  f: ['mobile', 'audio', 'gaming'],
  g: ['cafes', 'restaurant', 'groceries'],
  h: ['tools', 'appliances', 'decor'],
  i: ['footwear', 'equipment', 'clothing'],
  j: ['accessories', 'outerwear', 'shoes'],
  k: ['restaurant', 'cafes', 'groceries'],
  l: ['fastfood', 'restaurant', 'cafes'],
  m: ['localshops', 'groceries', 'cafes'],
  n: ['computer', 'tablet', 'audio'],
  o: ['camera', 'mobile', 'audio'],
  p: ['appliances', 'decor', 'tools'],
  q: ['groceries', 'localshops', 'cafes'],
};

/** Una tienda que no es de la demo: la foto de un comercio de barrio. */
const ANY_STORE = 'tienda-local';

/** Los productos de una subcategoría que pueden salir en una tarjeta. */
function productsOf(subcategory: string): Product[] {
  return PRODUCTS.filter(p => p.subcategory === subcategory && !NEVER.has(p.id));
}

/** Uno de la lista, siempre el mismo para la misma semilla. */
function pick(list: readonly Product[], seed: string): Product | undefined {
  return list.length === 0 ? undefined : list[hashId(seed) % list.length];
}

/**
 * Las fotos de una oferta, en el orden en que se colocan:
 * - De una subcategoría: una, un producto de esa subcategoría y, si la oferta
 *   pide un color y hay alguno de ese color, de ese color.
 * - De toda la tienda: tres, un producto de cada cosa que vende la tienda; si
 *   la tienda no es de la demo, la foto de un comercio.
 * Con varios candidatos, la semilla (el número de la oferta) elige uno, así
 * que cada oferta lleva siempre la misma foto.
 */
export function offerPhotos(reward: RewardJSON, storeId: StoreId | undefined, seed: string): Product[] {
  const sub = reward.subcategory === undefined ? undefined : SUBCATEGORY_INDEX[reward.subcategory];
  if (sub !== undefined) {
    const all = productsOf(sub);
    const color = reward.color === undefined ? 'none' : COLORS[reward.color] ?? 'none';
    const sameColor = color === 'none' ? [] : all.filter(p => p.color === color);
    const chosen = pick(sameColor.length > 0 ? sameColor : all, seed);
    return [chosen ?? PRODUCTS_BY_ID[ANY_STORE]];
  }
  if (!storeId) return [PRODUCTS_BY_ID[ANY_STORE]];
  return STORE_SUBCATEGORIES[storeId]
    .map(s => pick(productsOf(s), `${seed}:${s}`))
    .filter((p, i, list): p is Product => p !== undefined && list.findIndex(q => q?.id === p.id) === i);
}

/** Dónde está la foto de un producto (todas las del catálogo son .webp). */
export function photoUrl(product: Product): string {
  return `${product.image}.webp`;
}
