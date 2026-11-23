import { useQuery } from '@tanstack/react-query';
import type { Coupon } from './coupons.ts';
import type { ReceiptJSON } from './lace.ts';
import { offerStatus, sortOffers, type OfferStatus } from './offers.ts';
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
  });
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
