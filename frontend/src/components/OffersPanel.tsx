import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Lang } from '../api.ts';
import { useSyncedCoupons, type Coupon } from '../coupons.ts';
import { cx } from '../cx.ts';
import { T } from '../i18n.ts';
import { coversAll, offersWithStatus, useOfferMatches } from '../offerMatches.ts';
import { averageStars, describeCondition, describeReward, storeName, type OfferStatus } from '../offers.ts';
import { getCampaigns, getStores, type CampaignJSON, type DemoStore } from '../rewards.ts';
import { withoutRetiredOffers } from '../sampleOffers.ts';
import type { VaultEntry } from '../vault.ts';
import { useChain } from '../app/ChainProvider.tsx';
import { useApplyOffer, type Applying } from '../hooks/useApplyOffer.ts';
import CouponPass from './offers/CouponPass.tsx';
import { useReportFlow } from '../routes/demoFlow.ts';
import { useTourFocus } from '../story/tourFocus.ts';
import styles from './OffersPanel.module.css';
import VerifiedMark from './VerifiedMark.tsx';

const REFRESH_MS = 15_000;

type Props = {
  lang: Lang;
  /** Tickets del dispositivo (ver vault.ts). */
  entries: VaultEntry[];
  /** La prueba se genera en el equipo del cliente (ver ProofLocationPicker). */
  localProof: boolean;
  /** Se ha elegido probar en el equipo, pero su proof server no responde. */
  localProofBlocked: boolean;
};

/**
 * Pestaña Ofertas del móvil: las ofertas que publican las tiendas, cuáles
 * cumple el cliente con sus compras verificadas, y qué demuestra al aplicar.
 */
export default function OffersPanel({ lang, entries, localProof, localProofBlocked }: Props) {
  const t = T[lang];
  const { contractAddress } = useChain();
  const coupons = useSyncedCoupons();
  const tourFocus = useTourFocus('offers');
  const reportFlow = useReportFlow();

  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  // Sin las ofertas de muestra de antes (ver withoutRetiredOffers); hasta tener las tiendas, ninguna.
  const storesSettled = !stores.isPending;
  const list = storesSettled ? withoutRetiredOffers(campaigns.data ?? [], stores.data ?? [], coupons.map(c => c.campaignId)) : [];

  const matches = useOfferMatches(list, entries);
  const { apply, applying, failed, disabled } = useApplyOffer(lang, { local: localProof, blocked: localProofBlocked });
  const [showing, setShowing] = useState<string | null>(null);

  const offers = offersWithStatus(list, matches.data, coupons, Date.now());

  // Para el tour: con todo cargado (o sin poder cargar las ofertas o comparar
  // las compras), si no queda ninguna a la que aplicar, el paso de aplicar no
  // bloquea «Siguiente». El resultado anterior, mientras se recalcula, cuenta
  // como cargado solo si ya cubre todas las ofertas de la lista.
  const matchesReady = !matches.isPending && (!matches.isPlaceholderData || coversAll(list, matches.data));
  const loaded = campaigns.isError || (campaigns.isSuccess && storesSettled && matchesReady);
  const nothingToApply = loaded && !offers.some(o => o.status === 'eligible');
  useEffect(() => reportFlow({ nothingToApply }), [nothingToApply, reportFlow]);
  useEffect(() => () => reportFlow({ nothingToApply: false }), [reportFlow]);

  return (
    <div className={styles.panel} data-tour={tourFocus}>
      <p className={styles.intro}>{t.offersIntro}</p>

      {campaigns.isError ? (
        <p className={styles.empty}>{t.offersLoadError}</p>
      ) : offers.length === 0 ? (
        <p className={styles.empty}>{t.offersEmpty}</p>
      ) : offers.map(({ campaign, status, coupon, receipt }) => (
        <OfferCard
          key={campaign.id}
          lang={lang}
          campaign={campaign}
          status={status}
          stores={stores.data ?? []}
          coupon={coupon}
          showing={showing === campaign.id}
          onShow={() => setShowing(s => (s === campaign.id ? null : campaign.id))}
          step={applying?.campaignId === campaign.id ? applying.step : null}
          error={failed?.campaignId === campaign.id ? failed.message : null}
          disabled={disabled}
          onApply={receipt ? () => void apply(campaign, receipt) : undefined}
        />
      ))}
    </div>
  );
}

type CardProps = {
  lang: Lang;
  campaign: CampaignJSON;
  status: OfferStatus;
  stores: DemoStore[];
  coupon?: Coupon;
  /** El código del cupón está a la vista. */
  showing: boolean;
  onShow: () => void;
  /** Por dónde va la solicitud a esta oferta, si hay una en curso. */
  step: Applying['step'] | null;
  error: string | null;
  disabled: boolean;
  onApply?: () => void;
};

function OfferCard({ lang, campaign, status, stores, coupon, showing, onShow, step, error, disabled, onApply }: CardProps) {
  const t = T[lang];
  const rating = averageStars(stores.find(s => s.publicKey === campaign.store), lang);
  const reviews = stores.find(s => s.publicKey === campaign.store)?.reviews ?? 0;
  const done = status === 'redeemed' || status === 'expired';

  return (
    <article className={cx(styles.offer, status === 'coupon' && styles.offerCoupon, done && styles.offerDone)}>
      <header className={styles.head}>
        <span className={styles.store}>
          {storeName(campaign.store, stores, lang)}
          {rating && <span className={styles.rating}><span aria-hidden="true">★</span> {t.storeRating(rating, reviews)}</span>}
        </span>
        <span className={styles.discount}>{t.offerDiscount(campaign.discount)}</span>
      </header>
      <p className={styles.reward}>{describeReward(campaign.reward, lang)}</p>

      <div className={styles.proveLabel}>{t.offerProve}</div>
      <ul className={styles.clauses}>
        {describeCondition(campaign.condition, lang).map(clause => <li key={clause}>{clause}</li>)}
      </ul>

      {status === 'eligible' && (
        <div className={styles.action}>
          <p className={styles.eligible}><VerifiedMark /> {t.offerEligible}</p>
          <p className={styles.hidden}>{t.offerHidden}</p>
          <button type="button" className={styles.apply} onClick={onApply} disabled={disabled || !onApply}>
            {step && <span className="aegis-spinner" />}
            {step === 'proving' ? t.offerProving : step === 'confirming' ? t.offerConfirming : t.offerApply}
          </button>
        </div>
      )}
      {status === 'publishFirst' && <p className={styles.note}>{t.offerPublishFirst}</p>}
      {status === 'notYet' && <p className={styles.note}>{t.offerNotYet}</p>}
      {status === 'expired' && <p className={styles.note}>{t.offerExpired}</p>}
      {status === 'redeemed' && <p className={styles.eligible}><VerifiedMark /> {t.offerRedeemed}</p>}
      {status === 'coupon' && coupon && (
        <div className={styles.action}>
          <p className={styles.eligible}><VerifiedMark /> {t.offerCouponReady}</p>
          <button type="button" className={styles.apply} onClick={onShow} aria-expanded={showing}>{t.offerShowCoupon}</button>
          {showing && (
            <>
              <CouponPass
                lang={lang} coupon={coupon} storeName={storeName(campaign.store, stores, lang)}
                reward={describeReward(campaign.reward, lang)} showCode narrow
              />
              <p className={styles.hidden}>{t.offerCouponHint}</p>
            </>
          )}
        </div>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {campaign.applications > 0 && <p className={styles.applications}>{t.offerApplications(campaign.applications)}</p>}
    </article>
  );
}
