import type { Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
import { monogram } from '../../marketPillars.ts';
import type { OfferStatus } from '../../offers.ts';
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
export function StoreMark({ name }: { name: string }) {
  return <span className={styles.mark} aria-hidden="true">{monogram(name)}</span>;
}
