// Ofertas de muestra que publican las tiendas de la demo al cargar los datos
// de partida (/setup), para que el catálogo de ofertas empiece siendo un
// mercado y no una sola tienda. Cada comercio pide lo que tiene sentido para
// él, casi siempre a quien compró "en otra tienda": así llega a clientes que
// no son los suyos.
import type { CampaignJSON, ConditionJSON, RewardJSON } from '../../contract/offer.ts';
import { COLORS, STORE_RULES, SUBCATEGORY_INDEX } from './api.ts';
import { purchasedAfterFor } from './offers.ts';
import type { StoreId } from './rewards.ts';

export type SampleOffer = { store: StoreId; condition: ConditionJSON; reward: RewardJSON; discount: number };

const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);
const color = (name: (typeof COLORS)[number]) => COLORS.indexOf(name);
const SAME = STORE_RULES.indexOf('same');
const OTHER = STORE_RULES.indexOf('other');

export function sampleOffers(now: number): SampleOffer[] {
  return [
    // Bazar Olmo: cualquier compra verificada en otra tienda. Va la primera
    // porque es la que garantiza que cualquier cliente de la demo cumple una.
    { store: 'b', condition: { store: OTHER }, reward: {}, discount: 10 },
    // Bazar Olmo: decoración para quien amuebla la casa.
    { store: 'b', condition: { subcategory: sub('furniture'), store: OTHER }, reward: { subcategory: sub('decor') }, discount: 15 },
    // La Percha: una chaqueta para quien compró una camiseta blanca.
    {
      store: 'e', condition: { subcategory: sub('tops'), color: color('white'), store: OTHER },
      reward: { subcategory: sub('outerwear') }, discount: 20,
    },
    // Calzados Marina: zapatos para quien compró pantalones en los últimos 30 días.
    {
      store: 'd', condition: { subcategory: sub('bottoms'), purchasedAfter: purchasedAfterFor(30, now), store: OTHER },
      reward: { subcategory: sub('shoes') }, discount: 15,
    },
    // Deportes Cierzo: ropa deportiva para quien compró zapatillas de deporte.
    { store: 'c', condition: { subcategory: sub('footwear'), store: OTHER }, reward: { subcategory: sub('clothing') }, discount: 10 },
    // Galerías Robles, la tienda de la caja: premia a sus clientes de compras de 50 € o más.
    { store: 'a', condition: { minAmount: '5000', store: SAME }, reward: {}, discount: 5 },
  ];
}

/** Una condición en una forma comparable: los campos en un orden fijo y, de purchasedAfter, solo si está. */
function conditionShape(c: ConditionJSON): string {
  return JSON.stringify([
    c.subcategory ?? null, c.color ?? null, c.size ? [c.size.scale, c.size.min, c.size.max] : null,
    c.minAmount ?? null, c.purchasedAfter !== undefined, c.store ?? null,
  ]);
}

function rewardShape(r: RewardJSON): string {
  return JSON.stringify([r.subcategory ?? null, r.color ?? null]);
}

/**
 * Las ofertas de muestra que aún no están publicadas, en su orden. Se buscan
 * por contenido (tienda, condición, lo que ofrece y descuento), no por
 * cuántas ofertas hay: con a y b publica cualquier visitante, y contar las
 * suyas haría saltarse ofertas de muestra al retomar una carga a medias. La
 * fecha de purchasedAfter cambia con cada carga (se calcula desde "ahora"):
 * basta con que la condición la tenga. Cada oferta publicada cubre una sola
 * de muestra.
 */
export function missingSampleOffers(
  offers: readonly SampleOffer[],
  published: readonly Pick<CampaignJSON, 'store' | 'condition' | 'reward' | 'discount'>[],
  stores: readonly { id: StoreId; publicKey: string }[],
): SampleOffer[] {
  const shape = (store: string, condition: ConditionJSON, reward: RewardJSON, discount: number) =>
    JSON.stringify([store.toLowerCase(), conditionShape(condition), rewardShape(reward), discount]);
  const remaining = published.map(c => shape(c.store, c.condition, c.reward, c.discount));
  return offers.filter(offer => {
    const publicKey = stores.find(s => s.id === offer.store)?.publicKey;
    if (!publicKey) return true;
    const at = remaining.indexOf(shape(publicKey, offer.condition, offer.reward, offer.discount));
    if (at < 0) return true;
    remaining.splice(at, 1);
    return false;
  });
}
