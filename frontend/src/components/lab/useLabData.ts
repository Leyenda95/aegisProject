import { useQuery } from '@tanstack/react-query';
import { useChain } from '../../app/ChainProvider.tsx';
import { useHistory } from '../../hooks/useHistory.ts';
import { getCampaigns, getStores } from '../../rewards.ts';
import { withoutRetiredOffers } from '../../sampleOffers.ts';
import type { TimeRange } from '../../api.ts';

const REFRESH_MS = 15_000;

/**
 * Lo que leen las pestañas del laboratorio: la serie del periodo elegido
 * (GET /history), las de 1S, 1M y 3M para las columnas cortas, y las ofertas
 * y tiendas públicas (con la misma clave que el catálogo, así se comparten).
 */
export function useLabData(range: TimeRange) {
  const { contractAddress } = useChain();
  const history = useHistory(range);
  const week = useHistory('7d');
  const month = useHistory('30d');
  const quarter = useHistory('90d');
  // La más larga, solo para el fondo del calendario de compras (sus fechas cubren 728 días).
  const year = useHistory('365d');
  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  return {
    history,
    data: history.data,
    stale: history.isPlaceholderData,
    short: { '7d': week.data, '30d': month.data, '90d': quarter.data },
    long: year.data,
    // Sin las ofertas de muestra de antes, como el catálogo (ver withoutRetiredOffers).
    campaigns: stores.isPending ? [] : withoutRetiredOffers(campaigns.data ?? [], stores.data ?? []),
    campaignsLoaded: campaigns.isSuccess,
    stores: stores.data ?? [],
  };
}

export type LabData = ReturnType<typeof useLabData>;
