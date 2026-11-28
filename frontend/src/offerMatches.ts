import { useQuery } from '@tanstack/react-query';
import type { Coupon } from './coupons.ts';
import type { ReceiptJSON } from './lace.ts';
import { clauseParts, offerStatus, sortOffers, type OfferStatus } from './offers.ts';
import type { CampaignJSON } from './rewards.ts';
import type { VaultEntry } from './vault.ts';

/** La compra del cliente que cumple cada oferta: con la señal ya publicada (sirve para aplicar) o aún pendiente. */
export type Matches = Record<string, { published: ReceiptJSON | null; pending: ReceiptJSON | null }>;

/**
 * Qué ofertas cumple el cliente. Lo calcula el propio dispositivo con la
 * misma función que comprueba la prueba (ver proofs.ts): los recibos no
 * salen de aquí. proofs.ts carga el runtime de Compact, por eso se importa
 * solo cuando hay algo que comparar.
 */
export async function matchOffers(campaigns: readonly CampaignJSON[], entries: readonly VaultEntry[]): Promise<Matches> {
  if (campaigns.length === 0 || entries.length === 0) return {};
  const { firstMeeting } = await import('./proofs.ts');
  const published = entries.filter(e => e.publishedAt).map(e => e.receipt);
  const pending = entries.filter(e => !e.publishedAt).map(e => e.receipt);
  return Object.fromEntries(campaigns.map(c => [c.id, {
    published: firstMeeting(published, c),
    pending: firstMeeting(pending, c),
  }]));
}

/**
 * matchOffers en una consulta: se recalcula cuando cambian las ofertas o los
 * tickets (o se publica una señal). La pestaña Ofertas y el catálogo del
 * Mercado comparten la misma clave, así que el cálculo se hace una vez.
 */
export function useOfferMatches(campaigns: readonly CampaignJSON[], entries: readonly VaultEntry[]) {
  const vaultKey = entries.map(e => `${e.receipt.nonce}:${e.publishedAt ? 1 : 0}`).join(',');
  return useQuery({
    queryKey: ['offer-matches', campaigns.map(c => c.id).join(','), vaultKey],
    queryFn: () => matchOffers(campaigns, entries),
    placeholderData: (previous, previousQuery) => previousIfSameVault(previous, previousQuery?.queryKey, vaultKey),
  });
}

/**
 * Mientras se recalcula porque cambió la lista de ofertas, el resultado
 * anterior sigue valiendo para las que ya estaban (cada oferta, por su id,
 * no cambia). Si cambiaron los tickets, no: hay que esperar al cálculo nuevo.
 */
export function previousIfSameVault(
  previous: Matches | undefined,
  previousKey: readonly unknown[] | undefined,
  vaultKey: string,
): Matches | undefined {
  return previousKey?.[2] === vaultKey ? previous : undefined;
}

/** Si las coincidencias cubren todas las ofertas (un resultado anterior puede no tener las nuevas). */
export function coversAll(campaigns: readonly CampaignJSON[], matches: Matches | undefined): boolean {
  return !!matches && campaigns.every(c => c.id in matches);
}

/**
 * El estado de cada oferta para este cliente (offerStatus), ordenadas por lo
 * accionable, con su cupón si lo hay y la compra publicada que la cumple (la
 * que se usaría para aplicar). El cupón obtenido manda sobre la compra: una
 * oferta a la que ya aplicó sale con su cupón, no como "la cumples".
 */
export function offersWithStatus(
  campaigns: readonly CampaignJSON[],
  matches: Matches | undefined,
  coupons: readonly Coupon[],
  now: number,
): { campaign: CampaignJSON; status: OfferStatus; coupon?: Coupon; receipt: ReceiptJSON | null }[] {
  return sortOffers(campaigns.map(campaign => {
    const coupon = coupons.find(c => c.campaignId === campaign.id);
    const match = matches?.[campaign.id];
    return {
      campaign,
      status: offerStatus(campaign, { coupon, meetsPublished: !!match?.published, meetsPending: !!match?.pending, now }),
      coupon,
      receipt: match?.published ?? null,
    };
  }));
}

/**
 * Requisito a requisito (en el orden de clauseParts), si lo cumple la línea
 * de compra del cliente que más se acerca a la oferta, publicada o no. Lo
 * calcula el dispositivo con el circuito puro del contrato (proofs.ts).
 */
export async function offerChecks(campaign: CampaignJSON, entries: readonly VaultEntry[]): Promise<boolean[]> {
  const conditions = clauseParts(campaign.condition).map(p => p.condition);
  if (entries.length === 0) return conditions.map(() => false);
  const { clauseChecks } = await import('./proofs.ts');
  return clauseChecks(entries.map(e => e.receipt), campaign, conditions);
}

/** offerChecks de la oferta abierta, en una consulta que se recalcula al cambiar la oferta o los tickets. */
export function useOfferChecks(campaign: CampaignJSON | null, entries: readonly VaultEntry[]) {
  const vaultKey = entries.map(e => e.receipt.nonce).join(',');
  return useQuery({
    queryKey: ['offer-checks', campaign?.id ?? '', vaultKey],
    queryFn: () => offerChecks(campaign!, entries),
    enabled: campaign !== null,
  });
}

/**
 * Para cuántas ofertas sirve cada compra con la señal publicada (por el
 * nonce de su recibo), sin contar aquellas a las que ya se aplicó. Lo
 * calcula el dispositivo con el circuito puro del contrato.
 */
export async function purchaseFits(
  campaigns: readonly CampaignJSON[],
  entries: readonly VaultEntry[],
  applied: readonly string[],
): Promise<Record<string, number>> {
  const published = entries.filter(e => e.publishedAt);
  if (published.length === 0) return {};
  const { firstMeeting } = await import('./proofs.ts');
  const open = campaigns.filter(c => !applied.includes(c.id));
  return Object.fromEntries(published.map(e => [e.receipt.nonce, open.filter(c => firstMeeting([e.receipt], c)).length]));
}

/** purchaseFits en una consulta: se recalcula al cambiar las ofertas, los tickets o los cupones. */
export function usePurchaseFits(campaigns: readonly CampaignJSON[], entries: readonly VaultEntry[], applied: readonly string[]) {
  return useQuery({
    queryKey: [
      'purchase-fits', campaigns.map(c => c.id).join(','),
      entries.map(e => `${e.receipt.nonce}:${e.publishedAt ? 1 : 0}`).join(','), applied.join(','),
    ],
    queryFn: () => purchaseFits(campaigns, entries, applied),
  });
}
