import { useState } from 'react';
import type { Lang } from '../../api.ts';
import { formatEUR } from '../../catalog.ts';
import type { Catalog } from '../../hooks/useCatalog.ts';
import { T } from '../../i18n.ts';
import { usePurchaseFits } from '../../offerMatches.ts';
import { describeReward, storeName, subcategoryName } from '../../offers.ts';
import { Badge } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';
import StoreReview from '../StoreReview.tsx';
import CouponPass from './CouponPass.tsx';
import { ProofBlockedNote, type FlowActions } from './OfferFlow.tsx';
import { StatusPill } from './OfferBadges.tsx';
import styles from './Offers.module.css';

type Props = {
  lang: Lang;
  catalog: Catalog;
  onOpen: (id: string) => void;
  actions?: FlowActions;
};

/**
 * Mis cupones: lo que el cliente tiene en este dispositivo y en ningún otro
 * sitio. Sus cupones como pases (con el QR al enseñarlo en la tienda) y sus
 * compras verificadas: para cuántas ofertas sirve cada una, publicar la
 * señal de las pendientes y valorar la tienda.
 */
export default function MyCoupons({ lang, catalog, onOpen, actions }: Props) {
  const t = T[lang];
  const h = t.offersHub;
  const [showing, setShowing] = useState<string | null>(null);
  const fits = usePurchaseFits(catalog.campaigns, catalog.entries, catalog.coupons.map(c => c.campaignId)).data;
  const dateOf = (ms: number) => new Date(ms).toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' });

  return (
    <div className={`${lab.grid} ${lab.grid2}`}>
      <section className={lab.card}>
        <div className={lab.cardHead}>
          <h3 className={lab.cardTitle}>{h.sections.mine}</h3>
          <Badge kind="device" lang={lang} />
        </div>
        {catalog.coupons.length === 0 ? <p className={lab.empty}>{h.noCoupons}</p> : (
          <ul className={styles.passes}>
            {catalog.coupons.map(coupon => {
              const campaign = catalog.campaigns.find(c => c.id === coupon.campaignId);
              const open = !coupon.redeemedAt && showing === coupon.campaignId;
              return (
                <li key={coupon.campaignId}>
                  <CouponPass
                    lang={lang} coupon={coupon} storeName={storeName(coupon.store, catalog.stores, lang)}
                    reward={campaign ? describeReward(campaign.reward, lang) : ''} showCode={open}
                  />
                  <div className={styles.rowActions}>
                    <StatusPill lang={lang} status={coupon.redeemedAt ? 'redeemed' : 'coupon'} />
                    {coupon.redeemedAt ? <span className={styles.rating}>{dateOf(coupon.redeemedAt)}</span> : (
                      <button
                        type="button" className={lab.btnSmall} aria-expanded={open}
                        onClick={() => setShowing(s => (s === coupon.campaignId ? null : coupon.campaignId))}
                      >
                        {t.offerShowCoupon}
                      </button>
                    )}
                    <button type="button" className={lab.chip} onClick={() => onOpen(coupon.campaignId)}>{h.offerNumber(coupon.campaignId)}</button>
                  </div>
                  {open && <p className={styles.hiddenNote}>{t.offerCouponHint}</p>}
                </li>
              );
            })}
          </ul>
        )}
        <div className={lab.src}><span>{h.privacy}</span><span>{h.foot.coupons}</span></div>
      </section>

      <section className={lab.card}>
        <div className={lab.cardHead}>
          <h3 className={lab.cardTitle}>{h.myPurchases}</h3>
          <Badge kind="device" lang={lang} />
        </div>
        {/* Una vez, si alguna compra está por reseñar y no se puede. */}
        {actions && catalog.entries.some(e => e.publishedAt && e.reviewStars === undefined) && (
          <ProofBlockedNote lang={lang} proof={actions.proof} />
        )}
        {catalog.entries.length === 0 ? <p className={lab.empty}>{t.phoneEmptyHint}</p> : (
          <ul className={styles.purchases}>
            {catalog.entries.map(entry => {
              const { receipt } = entry;
              const n = fits?.[receipt.nonce] ?? null;
              return (
                <li key={receipt.nonce}>
                  <div className={styles.pHead}>
                    <strong>{dateOf(Number(receipt.timestamp))}</strong>
                    <span>{storeName(receipt.store, catalog.stores, lang)}</span>
                    {entry.publishedAt && <span className={`${lab.chip} ${lab.chipProven}`}>✓ {t.publishDoneTitle}</span>}
                  </div>
                  <ul className={styles.pLines}>
                    {receipt.lines.map((line, i) => (
                      <li key={i}>
                        <span>{line.qty} × {subcategoryName(line.subcategory, lang)}</span>
                        <span>{formatEUR(Number(line.amount), lang)}</span>
                      </li>
                    ))}
                  </ul>
                  <div className={styles.rowActions}>
                    {entry.publishedAt ? (n !== null && <span className={lab.chip}>{h.worksFor(n)}</span>) : actions && (
                      <button type="button" className={lab.btnSmall} onClick={() => actions.onLeave('publish')}>{t.publishSignal}</button>
                    )}
                  </div>
                  {entry.publishedAt && actions && (
                    <StoreReview lang={lang} receipt={receipt} localProof={actions.proof.local} localProofBlocked={actions.proof.blocked} />
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <div className={lab.src}><span>{h.privacy}</span><span>{h.foot.purchases}</span></div>
      </section>
    </div>
  );
}
