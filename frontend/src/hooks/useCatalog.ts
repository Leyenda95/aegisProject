import { useQuery } from '@tanstack/react-query';
import { useChain } from '../app/ChainProvider.tsx';
import { useSyncedCoupons } from '../coupons.ts';
import { coversAll, offersWithStatus, useOfferMatches } from '../offerMatches.ts';
import { getCampaigns, getStores } from '../rewards.ts';
import { useVault } from '../vault.ts';

const REFRESH_MS = 15_000;

/**
 * Las ofertas publicadas con el estado de cada una para este cliente. Hace
 * las mismas consultas que la pestaña Ofertas del móvil y el laboratorio, con
 * su misma clave (GET /campaigns, GET /stores y, si hay cupones sin canjear,
 * GET /public-sets, sin nada del cliente), y el estado lo calcula este dispositivo con sus
 * tickets y cupones (offerMatches.ts): del dispositivo no sale nada.
 */
export function useCatalog() {
  const { contractAddress } = useChain();
  const entries = useVault();
  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const list = campaigns.data ?? [];
  const matches = useOfferMatches(list, entries);
  const coupons = useSyncedCoupons();
  // El resultado anterior, mientras se recalcula, vale solo si ya cubre todas las ofertas.
  const matchesReady = !matches.isPending && (!matches.isPlaceholderData || coversAll(list, matches.data));
  return {
    /**
     * El dispositivo ya ha comparado sus compras con todas las ofertas. Hasta
     * entonces no se enseña el estado de ninguna ni lo que sale de él (las
     * cifras y el filtro «Para ti»), como en la pestaña Ofertas del móvil.
     */
    ready: campaigns.isSuccess && matchesReady,
    offers: offersWithStatus(list, matches.data, coupons, Date.now()),
    campaigns: list,
    stores: stores.data ?? [],
    entries,
    coupons,
    matches: matches.data,
    loaded: campaigns.isSuccess,
    failed: campaigns.isError,
  };
}

export type Catalog = ReturnType<typeof useCatalog>;
