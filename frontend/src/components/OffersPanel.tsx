import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import type { Lang } from '../api.ts';
import { addCoupon, useSyncedCoupons, type Coupon } from '../coupons.ts';
import { cx } from '../cx.ts';
import { T } from '../i18n.ts';
import { explainTxError, type ReceiptJSON } from '../lace.ts';
import { coversAll, offersWithStatus, useOfferMatches } from '../offerMatches.ts';
import { averageStars, describeCondition, describeReward, storeName, type OfferStatus } from '../offers.ts';
import {
  applyToOffer, couponCode, getCampaigns, getStores, type CampaignJSON, type DemoStore,
} from '../rewards.ts';
import type { VaultEntry } from '../vault.ts';
import { useWallet } from '../app/WalletProvider.tsx';
import { useChain } from '../app/ChainProvider.tsx';
import { useTx } from '../app/TxProvider.tsx';
import { useReportFlow } from '../routes/demoFlow.ts';
import { useTourFocus } from '../story/tourFocus.ts';
import styles from './OffersPanel.module.css';
import VerifiedMark from './VerifiedMark.tsx';

const REFRESH_MS = 15_000;

type Applying = { campaignId: string; step: 'proving' | 'confirming' };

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
  const { wallet: lace } = useWallet();
  const { sponsored, contractAddress } = useChain();
  const { confirming: confirmingMsg } = useTx();
  const queryClient = useQueryClient();
  const coupons = useSyncedCoupons();
  const tourFocus = useTourFocus('offers');
  const reportFlow = useReportFlow();

  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const list = campaigns.data ?? [];

  const matches = useOfferMatches(list, entries);

  const [applying, setApplying] = useState<Applying | null>(null);
  const [failed, setFailed] = useState<{ campaignId: string; message: string } | null>(null);
  const [showing, setShowing] = useState<string | null>(null);
  const cannotPay = !lace && !sponsored;

  async function apply(campaign: CampaignJSON, receipt: ReceiptJSON) {
    if (applying || confirmingMsg || cannotPay) return;
    setFailed(null);
    setApplying({ campaignId: campaign.id, step: 'proving' });
    try {
      const key = await applyToOffer(lace, campaign.id, receipt, lang, {
        localProof, sponsored, contractAddress,
        onWaiting: () => setApplying({ campaignId: campaign.id, step: 'confirming' }),
      });
      addCoupon({
        campaignId: campaign.id, key,
        store: campaign.store, discount: campaign.discount, receiptNonce: receipt.nonce, appliedAt: Date.now(),
      });
      void queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      reportFlow({ couponIssued: true });
    } catch (e: any) {
      setFailed({ campaignId: campaign.id, message: e?.message ? explainTxError(e, lang) : t.offerError });
    } finally {
      setApplying(null);
    }
  }

  const offers = offersWithStatus(list, matches.data, coupons, Date.now());

  // Para el tour: con todo cargado (o sin poder cargar las ofertas o comparar
  // las compras), si no queda ninguna a la que aplicar, el paso de aplicar no
  // bloquea «Siguiente». El resultado anterior, mientras se recalcula, cuenta
  // como cargado solo si ya cubre todas las ofertas de la lista.
  const matchesReady = !matches.isPending && (!matches.isPlaceholderData || coversAll(list, matches.data));
  const loaded = campaigns.isError || (campaigns.isSuccess && matchesReady);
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
          disabled={!!applying || !!confirmingMsg || cannotPay || localProofBlocked}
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
          {showing && <CouponCode lang={lang} coupon={coupon} />}
        </div>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {campaign.applications > 0 && <p className={styles.applications}>{t.offerApplications(campaign.applications)}</p>}
    </article>
  );
}

/** El cupón tal y como se enseña en la caja: QR y código. */
function CouponCode({ lang, coupon }: { lang: Lang; coupon: Coupon }) {
  const t = T[lang];
  const code = couponCode(coupon.campaignId, coupon.key);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void QRCode.toDataURL(code, { margin: 1, width: 180 }).then(url => { if (alive) setQr(url); });
    return () => { alive = false; };
  }, [code]);

  return (
    <div className={styles.coupon}>
      {qr && <img className={styles.qr} src={qr} alt="" width={180} height={180} />}
      <code className={styles.code}>{code}</code>
      <p className={styles.hidden}>{t.offerCouponHint}</p>
    </div>
  );
}
