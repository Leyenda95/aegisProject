// Lógica pura de la pestaña Ofertas del laboratorio (components/lab/
// OffersDataView.tsx): el catálogo visto como dato. Qué ofertas siguen
// activas, cuántas premian cada subcategoría, qué demanda sube sin que nadie
// la premie todavía, qué ofertas reciben más solicitudes y qué hace cada
// tienda. Sin red ni React.
import { SUBCATEGORY_INDEX } from './api.ts';
import type { CategoryRow, SubcategoryRow } from './sectors.ts';

/** Lo que hace falta de una oferta publicada (ver CampaignJSON en contract/offer.ts). */
export type CampaignLike = {
  id: string;
  store: string;
  reward: { subcategory?: number };
  discount: number;
  expiry: string;
  applications: number;
};

/** Sigue activa: no caduca ("0") o caduca después de `now`. */
export function isActive(c: Pick<CampaignLike, 'expiry'>, now: number): boolean {
  return c.expiry === '0' || Number(c.expiry) > now;
}

/** Ofertas activas que premian cada subcategoría (las de toda la tienda no cuentan para ninguna). */
export function offersBySubcategory(campaigns: readonly CampaignLike[], now: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of campaigns) {
    if (!isActive(c, now) || c.reward.subcategory === undefined) continue;
    const sub = SUBCATEGORY_INDEX[c.reward.subcategory];
    if (sub) out[sub] = (out[sub] ?? 0) + 1;
  }
  return out;
}

export type DemandRow = SubcategoryRow & { offers: number };

/**
 * Demanda sin oferta: subcategorías con variación conocida (sin «Otros»),
 * primero las que tienen menos ofertas y, entre ellas, las que más suben.
 */
export function demandGap(rows: readonly CategoryRow[], offers: Record<string, number>, limit = 8): DemandRow[] {
  return rows
    .flatMap(c => c.subcategories)
    .filter(s => s.subcategory !== 'other' && s.change !== null)
    .map(s => ({ ...s, offers: offers[s.subcategory] ?? 0 }))
    .sort((a, b) => (a.offers - b.offers) || (b.change! - a.change!) || (b.units - a.units))
    .slice(0, limit);
}

/** Merece el botón «Crear una oferta»: nadie la premia y sube de verdad (más de un 3 %). */
export function worthAnOffer(row: Pick<DemandRow, 'offers' | 'change'>): boolean {
  return row.offers === 0 && row.change !== null && row.change > 0.03;
}

/** Las ofertas de más a menos solicitudes; a igualdad, la más reciente (id mayor) primero. */
export function topOffers<C extends CampaignLike>(campaigns: readonly C[], limit = 6): C[] {
  return [...campaigns]
    .sort((a, b) => (b.applications - a.applications) || (Number(b.id) - Number(a.id)))
    .slice(0, limit);
}

export type StoreRow = { store: string; offers: number; applications: number; reviews: number; stars: number };

/**
 * Una fila por tienda: sus ofertas, las solicitudes que suman y sus reseñas.
 * Salen todas las tiendas conocidas y las que publican aunque no se conozcan;
 * de más a menos solicitudes.
 */
export function storeRows(
  campaigns: readonly CampaignLike[],
  stores: readonly { publicKey: string; reviews: number; stars: number }[],
): StoreRow[] {
  const keys = [...new Set([...stores.map(s => s.publicKey), ...campaigns.map(c => c.store)])];
  return keys
    .map(store => {
      const own = campaigns.filter(c => c.store === store);
      const info = stores.find(s => s.publicKey === store);
      return {
        store,
        offers: own.length,
        applications: own.reduce((s, c) => s + c.applications, 0),
        reviews: info?.reviews ?? 0,
        stars: info?.stars ?? 0,
      };
    })
    .sort((a, b) => (b.applications - a.applications) || (b.reviews - a.reviews));
}
