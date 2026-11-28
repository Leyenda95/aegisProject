// Lógica pura de la vista del cliente del catálogo de ofertas
// (components/offers/CatalogSection), como en docs/maqueta-ofertas-streaming.html:
// la oferta destacada de arriba, las filas en las que se agrupan las demás,
// qué fila elige cada pastilla, la etiqueta de la esquina de cada tarjeta y
// qué requisitos le faltan al cliente. Sin red ni React.
import { CATEGORIES, type Category } from './api.ts';
import { isActive } from './demand.ts';
import { expiryOf, offerCategory, type CatalogOffer } from './offerCatalog.ts';
import type { CatalogRow } from './offersHub.ts';
import { sortOffers, type OfferStatus } from './offers.ts';

const DAY_MS = 86_400_000;

/** Los estados en los que este cliente puede hacer algo ya: aplicar, publicar su señal o enseñar su cupón. */
const FOR_YOU: readonly OfferStatus[] = ['coupon', 'eligible', 'publishFirst'];

/** Cuántas ofertas lleva la fila de las más pedidas. */
export const TOP_SIZE = 10;

/** Una fila: «Para ti», «Las 10 más pedidas», la de una categoría o la de las ofertas de toda la tienda. */
export type ShelfId = CatalogRow | Category;
export type Shelf<O extends CatalogOffer> = { id: ShelfId; offers: O[] };

/**
 * Las más pedidas: las que tienen alguna solicitud, de más a menos
 * solicitudes y, a igualdad, la más nueva primero. Como mucho TOP_SIZE.
 */
export function topOffers<O extends CatalogOffer>(offers: readonly O[]): O[] {
  return offers
    .filter(o => o.campaign.applications > 0)
    .sort((a, b) => (b.campaign.applications - a.campaign.applications) || (Number(b.campaign.id) - Number(a.campaign.id)))
    .slice(0, TOP_SIZE);
}

/**
 * Las filas del catálogo, en orden: «Para ti» (solo cuando el dispositivo ya
 * ha comparado sus compras), las 10 más pedidas, una por categoría de lo que
 * se ofrece y, al final, las de toda la tienda. Las de categoría y las de
 * toda la tienda conservan el orden en que llegan; una oferta sale en todas
 * las filas que le tocan. Las filas vacías no salen.
 */
export function catalogShelves<O extends CatalogOffer>(offers: readonly O[], ready: boolean): Shelf<O>[] {
  const shelves: Shelf<O>[] = [];
  if (ready) shelves.push({ id: 'forYou', offers: sortOffers(offers.filter(o => FOR_YOU.includes(o.status))) });
  shelves.push({ id: 'top', offers: topOffers(offers) });
  for (const category of CATEGORIES) {
    shelves.push({ id: category, offers: offers.filter(o => offerCategory(o.campaign) === category) });
  }
  shelves.push({ id: 'whole', offers: offers.filter(o => offerCategory(o.campaign) === null) });
  return shelves.filter(s => s.offers.length > 0);
}

/** La fila que elige la pastilla pulsada: la de `row` si la hay, si no la de la categoría; null es «Todas». */
export function chosenShelf(row: CatalogRow | null, category: Category | null): ShelfId | null {
  return row ?? category;
}

/** Las filas que se ven: todas, o solo la elegida con su pastilla. */
export function visibleShelves<O extends CatalogOffer>(shelves: readonly Shelf<O>[], chosen: ShelfId | null): Shelf<O>[] {
  return chosen === null ? [...shelves] : shelves.filter(s => s.id === chosen);
}

/**
 * La oferta de arriba: con el dispositivo ya al día, la primera en la que
 * este cliente puede hacer algo (en el orden de la pestaña Ofertas del
 * móvil); si no hay ninguna, o aún no se sabe, la de mayor descuento entre
 * las vigentes y, a igualdad, la más nueva. `forYou` dice cuál de las dos es.
 */
export function featuredOffer<O extends CatalogOffer>(
  offers: readonly O[],
  ready: boolean,
  now: number,
): { offer: O; forYou: boolean } | null {
  const mine = ready ? sortOffers(offers.filter(o => FOR_YOU.includes(o.status))) : [];
  if (mine.length > 0) return { offer: mine[0], forYou: true };
  const best = offers
    .filter(o => isActive(o.campaign, now))
    .reduce<O | null>((top, o) => {
      if (!top) return o;
      const diff = o.campaign.discount - top.campaign.discount;
      return diff > 0 || (diff === 0 && Number(o.campaign.id) > Number(top.campaign.id)) ? o : top;
    }, null);
  return best ? { offer: best, forYou: false } : null;
}

/** Los ids de las `n` ofertas más nuevas (el id más alto es la última publicada). */
export function newestIds(offers: readonly CatalogOffer[], n = 3): Set<string> {
  return new Set([...offers].sort((a, b) => Number(b.campaign.id) - Number(a.campaign.id)).slice(0, n).map(o => o.campaign.id));
}

/** Si una oferta está en sus últimos días: aún vigente y caduca en 5 días o menos. */
export function inLastDays(expiry: string, now: number): boolean {
  const at = expiryOf(expiry);
  return at !== null && at > now && at - now <= 5 * DAY_MS;
}

/** La etiqueta de la esquina de una tarjeta. */
export type CornerTag = 'coupon' | 'lastDays' | 'top' | 'new' | 'forYou';

/** Dónde sale la tarjeta: en una fila, en la oferta destacada o en la ficha. */
export type CardPlace = ShelfId | 'hero' | 'sheet';

/**
 * La etiqueta de la esquina, una sola y la más útil: cupón listo, últimos
 * días, top 10, nueva o «para ti». No repite lo que ya dice la fila en la que
 * sale (ni «Top 10» en la de las más pedidas ni «Para ti» en la suya o en la
 * destacada). Lo que depende del estado para este cliente, solo con el
 * dispositivo al día.
 */
export function cornerTag(
  offer: CatalogOffer,
  place: CardPlace,
  facts: { ready: boolean; now: number; top: ReadonlySet<string>; newest: ReadonlySet<string> },
): CornerTag | null {
  const { campaign, status } = offer;
  if (facts.ready && status === 'coupon') return 'coupon';
  if (status !== 'expired' && inLastDays(campaign.expiry, facts.now)) return 'lastDays';
  if (place !== 'top' && facts.top.has(campaign.id)) return 'top';
  if (facts.newest.has(campaign.id)) return 'new';
  if (facts.ready && place !== 'forYou' && place !== 'hero' && FOR_YOU.includes(status)) return 'forYou';
  return null;
}

/**
 * Los requisitos que aún no cumple ninguna compra del dispositivo, en su
 * orden. Sin las comprobaciones (aún calculándose), ninguno.
 */
export function missingClauses<C>(clauses: readonly C[], checks: readonly boolean[] | undefined): C[] {
  if (!checks) return [];
  return clauses.filter((_, i) => !checks[i]);
}
