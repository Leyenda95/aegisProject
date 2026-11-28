import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import type { Lang } from '../../api.ts';
import type { Coupon } from '../../coupons.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import { monogram } from '../../marketPillars.ts';
import { couponCode } from '../../rewards.ts';
import styles from './Offers.module.css';

type Props = {
  lang: Lang;
  coupon: Coupon;
  /** Nombre de la tienda que oferta y lo que ofrece, en palabras. */
  storeName: string;
  reward: string;
  /** El QR y el código a la vista, para enseñarlos en la caja. */
  showCode: boolean;
  /** En un sitio estrecho (el móvil de la demo) el código va debajo. */
  narrow?: boolean;
};

/**
 * El cupón como pase, lo único con forma de ticket: a la izquierda la
 * tienda, el descuento y lo que ofrece; a la derecha, tras el corte, el QR y
 * el código que se enseñan en la caja. Lo usan la pestaña Ofertas del móvil,
 * la ficha de la oferta y Mis cupones.
 */
export default function CouponPass({ lang, coupon, storeName, reward, showCode, narrow }: Props) {
  const t = T[lang];
  return (
    <div className={cx(styles.pass, narrow && styles.passNarrow)}>
      <div className={styles.passMain}>
        <span className={styles.markLg} aria-hidden="true">{monogram(storeName)}</span>
        <div className={styles.passText}>
          <strong>{storeName}</strong>
          <span className={styles.passPct}>{t.offerDiscount(coupon.discount)}</span>
          <small>{reward}</small>
        </div>
      </div>
      {showCode && <CouponCode coupon={coupon} />}
    </div>
  );
}

/** El QR y el código del cupón. El QR se dibuja en el navegador: el código no sale de aquí. */
function CouponCode({ coupon }: { coupon: Coupon }) {
  const code = couponCode(coupon.campaignId, coupon.key);
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    void QRCode.toDataURL(code, { margin: 1, width: 180 }).then(url => { if (alive) setQr(url); });
    return () => { alive = false; };
  }, [code]);

  return (
    <div className={styles.passCode}>
      {qr && <img className={styles.qr} src={qr} alt="" width={132} height={132} />}
      <code>{code}</code>
    </div>
  );
}
