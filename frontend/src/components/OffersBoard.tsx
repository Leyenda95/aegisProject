import { useQuery } from '@tanstack/react-query';
import type { Lang } from '../api.ts';
import { cx } from '../cx.ts';
import { T } from '../i18n.ts';
import { useSyncedCoupons } from '../coupons.ts';
import { offersWithStatus, useOfferMatches } from '../offerMatches.ts';
import { describeCondition, describeReward, storeName } from '../offers.ts';
import { getCampaigns, getStores } from '../rewards.ts';
import { useVault } from '../vault.ts';
import { useChain } from '../app/ChainProvider.tsx';
import { useTourFocus } from '../story/tourFocus.ts';
import styles from './OffersBoard.module.css';
import VerifiedMark from './VerifiedMark.tsx';

const REFRESH_MS = 15_000;

/**
 * Catálogo de ofertas, al final del Mercado: todas las ofertas publicadas,
 * de todas las tiendas, a la vista de cualquiera. Hace las mismas consultas
 * que la pestaña Ofertas, con su misma clave: GET /campaigns, GET /stores y,
 * si hay cupones sin canjear, GET /coupon-status (ver useSyncedCoupons). El
 * estado de cada oferta (la cumples, cupón listo, canjeado...) es el mismo
 * que en esa pestaña y lo calcula este dispositivo con sus tickets y cupones
 * (offerMatches.ts); aquí no se aplica: eso se hace en la pestaña Ofertas
 * del móvil.
 */
export default function OffersBoard({ lang }: { lang: Lang }) {
  const t = T[lang];
  const { contractAddress } = useChain();
  const entries = useVault();

  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const list = campaigns.data ?? [];
  const matches = useOfferMatches(list, entries);
  const coupons = useSyncedCoupons();

  // Mismos estados que la pestaña Ofertas, cupones incluidos.
  const offers = offersWithStatus(list, matches.data, coupons, Date.now());

  return (
    <section className={styles.board} data-tour={useTourFocus('board')}>
      <h2 className={styles.heading}>{t.marketOffers}</h2>

      {campaigns.isError ? (
        <p className={styles.empty}>{t.offersLoadError}</p>
      ) : offers.length === 0 ? (
        <p className={styles.empty}>{t.offersEmpty}</p>
      ) : (
        <ul className={styles.list}>
          {offers.map(({ campaign, status }) => (
            <li
              key={campaign.id}
              className={cx(
                styles.offer,
                (status === 'eligible' || status === 'coupon') && styles.offerMet,
                (status === 'redeemed' || status === 'expired') && styles.offerDone,
              )}
            >
              <header className={styles.head}>
                <span className={styles.store}>{storeName(campaign.store, stores.data ?? [], lang)}</span>
                <span className={styles.discount}>{t.offerDiscount(campaign.discount)}</span>
              </header>
              <p className={styles.reward}>{describeReward(campaign.reward, lang)}</p>

              <div className={styles.proveLabel}>{t.offerProve}</div>
              <ul className={styles.clauses}>
                {describeCondition(campaign.condition, lang).map(clause => <li key={clause}>{clause}</li>)}
              </ul>

              {status === 'eligible' && <p className={styles.eligible}><VerifiedMark /> {t.offerEligible}</p>}
              {status === 'publishFirst' && <p className={styles.note}>{t.offerPublishFirst}</p>}
              {status === 'notYet' && <p className={styles.note}>{t.offerNotYet}</p>}
              {status === 'expired' && <p className={styles.note}>{t.offerExpired}</p>}
              {status === 'redeemed' && <p className={styles.eligible}><VerifiedMark /> {t.offerRedeemed}</p>}
              {status === 'coupon' && <p className={styles.eligible}><VerifiedMark /> {t.offerCouponReady}</p>}
              {campaign.applications > 0 && <p className={styles.applications}>{t.offerApplications(campaign.applications)}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
