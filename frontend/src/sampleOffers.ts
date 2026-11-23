// Ofertas de muestra que publican las tiendas de la demo al cargar los datos
// de partida (/setup), para que el catálogo de ofertas empiece siendo un
// mercado y no una sola tienda. Cada comercio pide lo que tiene sentido para
// él, casi siempre a quien compró "en otra tienda": así llega a clientes que
// no son los suyos.
import type { ConditionJSON, RewardJSON } from '../../contract/offer.ts';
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
