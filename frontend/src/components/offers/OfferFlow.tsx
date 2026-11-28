import { useState } from 'react';
import type { Lang } from '../../api.ts';
import { useChain } from '../../app/ChainProvider.tsx';
import { useWallet } from '../../app/WalletProvider.tsx';
import type { useApplyOffer } from '../../hooks/useApplyOffer.ts';
import { T } from '../../i18n.ts';
import type { ReceiptJSON } from '../../lace.ts';
import type { ProofServerStatus } from '../../localProofServer.ts';
import type { DemoIntent } from '../../marketPillars.ts';
import { reviewableReceipt } from '../../offerCatalog.ts';
import { describeReward, storeName } from '../../offers.ts';
import type { DemoStore } from '../../rewards.ts';
import type { VaultEntry } from '../../vault.ts';
import { LockIcon } from '../lab/parts.tsx';
import StoreReview from '../StoreReview.tsx';
import VerifiedMark from '../VerifiedMark.tsx';
import CouponPass from './CouponPass.tsx';
import type { SheetOffer } from './OfferSheet.tsx';
import lab from '../lab/Lab.module.css';
import styles from './Offers.module.css';

/** Lo que hace falta para actuar desde la ficha; sin esto (en el tour) la ficha es de solo lectura. */
export type FlowActions = {
  applier: ReturnType<typeof useApplyOffer>;
  proof: { local: boolean; blocked: boolean; status: ProofServerStatus };
  /** Salir hacia la demo: publicar la señal se hace en el móvil. */
  onLeave: (intent: DemoIntent) => void;
  /** Ir a canjear el cupón (en la demo la tienda es este mismo navegador: Mi tienda). */
  onRedeem: () => void;
};

type Props = {
  lang: Lang;
  offer: SheetOffer;
  /** El dispositivo ya ha comparado sus compras con las ofertas; hasta entonces no hay paso que enseñar. */
  ready: boolean;
  /** La compra que la cumple con la señal aún sin publicar, si la hay. */
  pending: ReceiptJSON | null;
  stores: readonly DemoStore[];
  entries: readonly VaultEntry[];
  actions?: FlowActions;
};

/**
 * El paso en curso del recorrido de una oferta, con su acción: publicar la
 * señal (en el móvil de la demo), aplicar con la compra que la cumple,
 * enseñar el cupón y, ya canjeado, valorar la tienda si hay una compra con
 * la que hacerlo (la reseña va con una compra, no con el cupón).
 */
export default function OfferFlow({ lang, offer, ready, pending, stores, entries, actions }: Props) {
  const t = T[lang];
  const h = t.offersHub;
  const { campaign, status } = offer;
  const name = storeName(campaign.store, stores, lang);
  // El código es al portador: solo se enseña al pedirlo.
  const [showing, setShowing] = useState(false);

  if (!ready) return null;
  if (status === 'notYet') return <p className={styles.plain}>{t.offerNotYet}</p>;
  if (status === 'expired') return <p className={styles.plain}>{t.offerExpired}</p>;

  if (status === 'publishFirst') {
    return (
      <>
        <p className={styles.plain}>{t.offerPublishFirst}</p>
        {pending && <WithPurchase lang={lang} receipt={pending} stores={stores} />}
        {actions && <button type="button" className={styles.btn} onClick={() => actions.onLeave('publish')}>{t.publishSignal}</button>}
      </>
    );
  }

  if (status === 'eligible') {
    const step = actions?.applier.applying?.campaignId === campaign.id ? actions.applier.applying.step : null;
    const error = actions?.applier.failed?.campaignId === campaign.id ? actions.applier.failed.message : null;
    const receipt = offer.receipt;
    return (
      <>
        <span className={styles.met}><VerifiedMark /> {t.offerEligible}</span>
        {receipt && <WithPurchase lang={lang} receipt={receipt} stores={stores} />}
        <p className={styles.hiddenNote}>{t.offerHidden}</p>
        {actions && receipt && (
          <button
            type="button" className={styles.btn} disabled={actions.applier.disabled}
            onClick={() => void actions.applier.apply(campaign, receipt)}
          >
            {step && <span className="aegis-spinner" />}
            {step === 'proving' ? t.offerProving : step === 'confirming' ? t.offerConfirming : t.offerApply}
          </button>
        )}
        {actions && receipt && <ProofBlockedNote lang={lang} proof={actions.proof} />}
        {error && <p className={styles.error}>{error}</p>}
      </>
    );
  }

  if (status === 'coupon') {
    return (
      <>
        <span className={styles.met}><VerifiedMark /> {t.offerCouponReady}</span>
        {offer.coupon && (
          <CouponPass lang={lang} coupon={offer.coupon} storeName={name} reward={describeReward(campaign.reward, lang)} showCode={showing} />
        )}
        {showing && <p className={styles.hiddenNote}>{t.offerCouponHint}</p>}
        {actions && (
          <div className={styles.rowActions}>
            <button type="button" className={styles.btn} aria-expanded={showing} onClick={() => setShowing(s => !s)}>{t.offerShowCoupon}</button>
            <button type="button" className={lab.btnSmall} onClick={actions.onRedeem}>{t.redeemTitle}</button>
          </div>
        )}
      </>
    );
  }

  // Canjeado: la reseña, si hay una compra publicada en esa tienda con la que darla.
  const reviewable = reviewableReceipt(entries, campaign.store);
  const reviewed = entries.find(e => e.receipt.store === campaign.store && e.reviewStars !== undefined);
  const withReview = reviewable ?? reviewed;
  return (
    <>
      <span className={styles.met}><VerifiedMark /> {t.offerRedeemed}</span>
      {withReview && actions ? (
        <>
          <StoreReview lang={lang} receipt={withReview.receipt} localProof={actions.proof.local} localProofBlocked={actions.proof.blocked} />
          {withReview.reviewStars === undefined && <ProofBlockedNote lang={lang} proof={actions.proof} />}
        </>
      ) : !withReview && <p className={styles.plain}>{h.reviewOnlyBuyers(name)}</p>}
    </>
  );
}

/**
 * Por qué no se puede aplicar ni reseñar, si es por algo que el cliente
 * puede arreglar: nadie paga (sin wallet y sin patrocinio) o el proof server
 * de su equipo no responde. Con los mismos avisos que el móvil.
 */
export function ProofBlockedNote({ lang, proof }: { lang: Lang; proof: FlowActions['proof'] }) {
  const t = T[lang];
  const { wallet } = useWallet();
  const { sponsored } = useChain();
  const text = !wallet && !sponsored ? t.userNeedsLace : proof.blocked ? t.proofStatus[proof.status] : null;
  return text ? <p className={styles.hiddenNote} role="status">{text}</p> : null;
}

/** La compra que se usaría, con candado: solo se ve en este dispositivo. */
export function WithPurchase({ lang, receipt, stores }: { lang: Lang; receipt: ReceiptJSON; stores: readonly DemoStore[] }) {
  const t = T[lang];
  const date = new Date(Number(receipt.timestamp)).toLocaleDateString(t.locale, { day: 'numeric', month: 'short' });
  return <span className={styles.with}><LockIcon /> {t.offersHub.withPurchase(date, storeName(receipt.store, stores, lang))}</span>;
}
