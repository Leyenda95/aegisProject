import type { Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
import { monogram } from '../../marketPillars.ts';
import { averageStars, describeCondition, describeReward, storeName, type OfferStatus } from '../../offers.ts';
import type { CampaignJSON, DemoStore } from '../../rewards.ts';
import lab from '../lab/Lab.module.css';
import styles from './Offers.module.css';

/** El estado de una oferta para este cliente, como pastilla: siempre con texto, nunca solo color. */
export function StatusPill({ lang, status }: { lang: Lang; status: OfferStatus }) {
  const t = T[lang];
  const [cls, text] = {
    coupon: [styles.pillCoupon, t.offerCouponReady],
    eligible: [styles.pillMet, `✓ ${t.offersHub.status.met}`],
    publishFirst: [styles.pillWait, t.offersHub.status.publish],
    notYet: [styles.pillNo, t.offersHub.status.notYet],
    redeemed: [styles.pillNo, `✓ ${t.offerRedeemed}`],
    expired: [styles.pillNo, t.offerExpired],
  }[status];
  return <span className={`${styles.pill} ${cls}`}>{text}</span>;
}

/** La insignia de una tienda: sus iniciales. */
export function StoreMark({ name, large }: { name: string; large?: boolean }) {
  return <span className={large ? styles.markLg : styles.mark} aria-hidden="true">{monogram(name)}</span>;
}

type Props = {
  lang: Lang;
  campaign: Pick<CampaignJSON, 'id' | 'store' | 'condition' | 'reward' | 'discount' | 'applications'>;
  stores: readonly DemoStore[];
  /** Estado para este cliente; sin él (la vista previa de Mi tienda) no se pinta. */
  status?: OfferStatus;
  /** La oferta con la ficha abierta. */
  selected?: boolean;
  /** Abrir su ficha; sin esto, la tarjeta no es un botón. */
  onOpen?: () => void;
};

/**
 * Una oferta en la lista del catálogo: la tienda con su insignia y
 * valoración, el número, el descuento, qué ofrece, los requisitos, las
 * solicitudes y su estado para este cliente. La vista previa de Mi tienda
 * usa la misma tarjeta con el borrador.
 */
export default function OfferCard({ lang, campaign, stores, status, selected, onOpen }: Props) {
  const t = T[lang];
  const name = storeName(campaign.store, stores, lang);
  const store = stores.find(s => s.publicKey === campaign.store);
  const rating = averageStars(store, lang);
  const inner = (
    <>
      <span className={styles.offerTop}>
        <StoreMark name={name} />
        <span className={styles.offerStore}>{name}</span>
        {rating && <span className={styles.rating}><span aria-hidden="true">★</span> {rating}</span>}
        <span className={styles.offerId}>#{campaign.id}</span>
      </span>
      <span className={styles.offerMain}>
        <span className={styles.pct}>{t.offerDiscount(campaign.discount)}</span>
        <span className={styles.rew}>{describeReward(campaign.reward, lang)}</span>
      </span>
      <span className={styles.reqs}>
        {describeCondition(campaign.condition, lang).map(clause => <span key={clause} className={lab.chip}>{clause}</span>)}
      </span>
      <span className={styles.offerFoot}>
        <span>{t.offersHub.applications(campaign.applications)}</span>
        {status && <StatusPill lang={lang} status={status} />}
      </span>
    </>
  );
  if (!onOpen) return <div className={styles.offer}>{inner}</div>;
  return (
    <button type="button" className={styles.offer} aria-current={selected ? 'true' : undefined} onClick={onOpen}>
      {inner}
    </button>
  );
}
