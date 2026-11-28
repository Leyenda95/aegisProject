// Ofertas de muestra que publican las tiendas de la demo al cargar los datos
// de partida (/setup), para que el catálogo de ofertas empiece siendo un
// mercado y no una sola tienda. Cada comercio ofrece lo que vende, a quien
// compró algo que va con ello, casi siempre en cualquier tienda: así llega a
// clientes que no son los suyos. La tienda de la caja (a) premia, además, a
// los suyos. Casi todas valen para compras de este mes o de esta semana, y
// caducan cuando acaban: al pasar, "Cargar datos" de /setup las vuelve a
// publicar con la ventana nueva.
//
// Con lo que se compra en la caja de la demo (catalog.ts) se cumplen muchas;
// junto a cada una, qué producto la cumple.
import type { CampaignJSON, ConditionJSON, RewardJSON } from '../../contract/offer.ts';
import { COLORS, SIZE_SCALES, STORE_RULES, SUBCATEGORY_INDEX } from './api.ts';
import { monthWindow, weekWindow, type OfferWindow } from './offers.ts';
import type { StoreId } from './rewards.ts';

export type SampleOffer = { store: StoreId; condition: ConditionJSON; reward: RewardJSON; discount: number; expiry: string };

const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);
const color = (name: (typeof COLORS)[number]) => COLORS.indexOf(name);
const SAME = STORE_RULES.indexOf('same');
const OTHER = STORE_RULES.indexOf('other');
const APPAREL = SIZE_SCALES.indexOf('apparel');

/**
 * Una oferta con su ventana: vale para compras desde que empieza y caduca
 * cuando acaba. Sin `store` en la condición, la compra vale de cualquier
 * tienda (así la devuelve también GET /campaigns).
 */
function offer(store: StoreId, condition: ConditionJSON, window: OfferWindow, reward: RewardJSON, discount: number): SampleOffer {
  return { store, condition: { ...condition, purchasedAfter: window.purchasedAfter }, reward, discount, expiry: window.expiry };
}

export function sampleOffers(now: number): SampleOffer[] {
  const month = monthWindow(now);
  const week = weekWindow(now);
  return [
    // Galerías Robles, la tienda de la caja: premia a sus clientes.
    // Cualquier línea de 50 € o más (smartphone, zapatillas urbanas, vaqueros, chaqueta vaquera...).
    offer('a', { minAmount: '5000', store: SAME }, month, {}, 5),
    // Chaqueta vaquera o abrigo de lana.
    offer('a', { subcategory: sub('outerwear'), store: SAME }, month, { subcategory: sub('accessories') }, 15),
    // Camiseta de algodón o camisa de lino.
    offer('a', { subcategory: sub('tops'), store: SAME }, week, { subcategory: sub('bottoms') }, 10),

    // Bazar Olmo: decoración para quien amuebla la casa, y al revés.
    // Silla de escritorio o estantería modular.
    offer('b', { subcategory: sub('furniture'), minAmount: '5000' }, month, { subcategory: sub('decor') }, 15),
    // Lámpara de mesa o juego de cojines.
    offer('b', { subcategory: sub('decor') }, week, { subcategory: sub('furniture') }, 10),

    // Deportes Cierzo: ropa de correr para quien estrena zapatillas, y suplementos para quien entrena.
    // Zapatillas de running (azules).
    offer('c', { subcategory: sub('footwear'), color: color('blue') }, month, { subcategory: sub('clothing') }, 10),
    // Esterilla de yoga o juego de mancuernas.
    offer('c', { subcategory: sub('equipment') }, week, { subcategory: sub('supplements') }, 15),

    // Calzados Marina: zapatillas de deporte para quien compró ropa de deporte esta semana.
    // Camiseta técnica o mallas de running.
    offer('d', { subcategory: sub('clothing') }, week, { subcategory: sub('footwear') }, 15),
    // Vaqueros slim (azules).
    offer('d', { subcategory: sub('bottoms'), color: color('blue') }, month, { subcategory: sub('shoes') }, 10),
    // Cinturón de piel (marrón): zapatos a juego.
    offer('d', { subcategory: sub('accessories'), color: color('brown') }, month, { subcategory: sub('shoes'), color: color('brown') }, 10),

    // La Percha: una chaqueta para quien compró camisetas blancas este mes.
    // Camiseta de algodón (blanca).
    offer('e', { subcategory: sub('tops'), color: color('white') }, month, { subcategory: sub('outerwear') }, 20),
    // Vaqueros o pantalón chino, en la talla M que sale por defecto en la caja (o L).
    offer('e', { subcategory: sub('bottoms'), size: { scale: APPAREL, min: 3, max: 4 } }, week, { subcategory: sub('tops') }, 15),
    // Abrigo de lana.
    offer('e', { subcategory: sub('outerwear'), minAmount: '10000' }, month, { subcategory: sub('bottoms') }, 10),

    // Electrónica Faro: auriculares para quien estrena móvil, y juegos para quien estrena consola.
    // Smartphone 6,1" o Plus 6,7".
    offer('f', { subcategory: sub('mobile'), minAmount: '50000' }, month, { subcategory: sub('audio') }, 20),
    // Consola portátil.
    offer('f', { subcategory: sub('gaming'), minAmount: '20000' }, week, { subcategory: sub('gaming') }, 15),

    // Café Albada: un café después de la compra, y la comida para quien ya viene a por café.
    // Supermercado (34,50 €).
    offer('g', { subcategory: sub('groceries'), minAmount: '3000' }, week, { subcategory: sub('cafes') }, 10),
    // Cafeterías.
    offer('g', { subcategory: sub('cafes') }, week, { subcategory: sub('restaurant') }, 20),

    // Ferretería Nogal: herramientas para montar y colgar lo que se compró.
    // Silla de escritorio o estantería modular.
    offer('h', { subcategory: sub('furniture') }, month, { subcategory: sub('tools') }, 15),
    // Lámpara de mesa.
    offer('h', { subcategory: sub('decor'), minAmount: '3000' }, month, { subcategory: sub('tools') }, 10),

    // Montaña Moncayo: material de monte para quien ya tiene botas, y botas para quien tiene chaqueta.
    // Botas de trekking (marrones).
    offer('i', { subcategory: sub('footwear'), color: color('brown') }, month, { subcategory: sub('equipment') }, 15),
    // Chaqueta vaquera o abrigo de lana.
    offer('i', { subcategory: sub('outerwear'), minAmount: '7000' }, month, { subcategory: sub('footwear') }, 10),

    // Complementos Brisa: el complemento que va con los zapatos o la camisa nuevos.
    // Zapatillas urbanas o botas de cuero.
    offer('j', { subcategory: sub('shoes'), minAmount: '8000' }, month, { subcategory: sub('accessories') }, 15),
    // Camisa de lino (beis).
    offer('j', { subcategory: sub('tops'), color: color('beige') }, week, { subcategory: sub('accessories') }, 10),
  ];
}

/** Una condición en una forma comparable: los campos en un orden fijo; sin `store` es «en cualquier tienda». */
function conditionShape(c: ConditionJSON): string {
  return JSON.stringify([
    c.subcategory ?? null, c.color ?? null, c.size ? [c.size.scale, c.size.min, c.size.max] : null,
    c.minAmount ?? null, c.purchasedAfter ?? null, c.store ?? 0,
  ]);
}

function rewardShape(r: RewardJSON): string {
  return JSON.stringify([r.subcategory ?? null, r.color ?? null]);
}

type Published = Pick<CampaignJSON, 'store' | 'condition' | 'reward' | 'discount' | 'expiry'>;
type DemoStoreKey = { id: StoreId; publicKey: string };

/**
 * Las ofertas de muestra que aún no están publicadas, en su orden. Se buscan
 * por contenido (tienda, condición, lo que ofrece, descuento y ventana de
 * tiempo: purchasedAfter y caducidad), no por cuántas ofertas hay: con a y b
 * publica cualquier visitante, y contar las suyas haría saltarse ofertas de
 * muestra al retomar una carga a medias. Una publicada ya caducada no cuenta:
 * al empezar otro mes u otra semana, las de la ventana nueva faltan. Cada
 * oferta publicada cubre una sola de muestra.
 */
export function missingSampleOffers(
  offers: readonly SampleOffer[],
  published: readonly Published[],
  stores: readonly DemoStoreKey[],
  now: number,
): SampleOffer[] {
  const shape = (store: string, o: Omit<Published, 'store'>) =>
    JSON.stringify([store.toLowerCase(), conditionShape(o.condition), rewardShape(o.reward), o.discount, o.expiry]);
  const live = (o: Published) => o.expiry === '0' || Number(o.expiry) >= now;
  const remaining = published.filter(live).map(c => shape(c.store, c));
  return offers.filter(offer => {
    const publicKey = stores.find(s => s.id === offer.store)?.publicKey;
    if (!publicKey) return true;
    const at = remaining.indexOf(shape(publicKey, offer));
    if (at < 0) return true;
    remaining.splice(at, 1);
    return false;
  });
}

/**
 * Las seis ofertas de muestra de antes, ya publicadas en el contrato de
 * Preprod, que no se pueden borrar: no caducaban y casi todas pedían comprar
 * "en otra tienda". Una de ellas pedía comprar en los últimos 30 días, con
 * la fecha de cuando se cargó: de esa basta con que la tenga.
 */
const RETIRED: readonly (Omit<SampleOffer, 'expiry'> & { since?: true })[] = [
  { store: 'b', condition: { store: OTHER }, reward: {}, discount: 10 },
  { store: 'b', condition: { subcategory: sub('furniture'), store: OTHER }, reward: { subcategory: sub('decor') }, discount: 15 },
  { store: 'e', condition: { subcategory: sub('tops'), color: color('white'), store: OTHER }, reward: { subcategory: sub('outerwear') }, discount: 20 },
  { store: 'd', condition: { subcategory: sub('bottoms'), store: OTHER }, since: true, reward: { subcategory: sub('shoes') }, discount: 15 },
  { store: 'c', condition: { subcategory: sub('footwear'), store: OTHER }, reward: { subcategory: sub('clothing') }, discount: 10 },
  { store: 'a', condition: { minAmount: '5000', store: SAME }, reward: {}, discount: 5 },
];

/** ¿Es una de las ofertas de muestra de antes (ver RETIRED)? */
export function isRetiredSampleOffer(campaign: Published, stores: readonly DemoStoreKey[]): boolean {
  if (campaign.expiry !== '0') return false;
  const { purchasedAfter, ...condition } = campaign.condition;
  return RETIRED.some(old => {
    const publicKey = stores.find(s => s.id === old.store)?.publicKey;
    return publicKey !== undefined
      && publicKey.toLowerCase() === campaign.store.toLowerCase()
      && (purchasedAfter !== undefined) === (old.since === true)
      && conditionShape(condition) === conditionShape(old.condition)
      && rewardShape(campaign.reward) === rewardShape(old.reward)
      && campaign.discount === old.discount;
  });
}

/**
 * Las ofertas que enseña el catálogo: todas menos las de muestra de antes
 * (ver RETIRED). Si el cliente tiene un cupón de una de ellas, esa sigue
 * saliendo: es suya.
 */
export function withoutRetiredOffers<C extends Published & { id: string }>(
  campaigns: readonly C[],
  stores: readonly DemoStoreKey[],
  couponIds: readonly string[] = [],
): C[] {
  return campaigns.filter(c => couponIds.includes(c.id) || !isRetiredSampleOffer(c, stores));
}
