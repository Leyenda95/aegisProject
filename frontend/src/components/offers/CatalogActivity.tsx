import type { Lang } from '../../api.ts';
import { useChain } from '../../app/ChainProvider.tsx';
import type { Catalog } from '../../hooks/useCatalog.ts';
import { useCatalogActivity } from '../../hooks/useCatalogActivity.ts';
import { useNow } from '../../hooks/useNow.ts';
import { T } from '../../i18n.ts';
import { storeName } from '../../offers.ts';
import { timeAgo } from '../lab/LiveFeed.tsx';
import { Source } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';

/**
 * Actividad del catálogo: lo que va entrando en la cadena mientras se mira
 * (ofertas publicadas, solicitudes con prueba, cupones canjeados y reseñas
 * verificadas), sacado de comparar dos lecturas seguidas. De nadie se sabe
 * quién es. Vacía, no se pinta.
 */
export default function CatalogActivity({ lang, catalog, redeemed, onOpen }: {
  lang: Lang;
  catalog: Catalog;
  /** Cupones canjeados en total en la cadena (GET /history), o null si el backend no lo da. */
  redeemed: number | null;
  onOpen: (id: string) => void;
}) {
  const t = T[lang];
  const h = t.offersHub;
  const { live } = useChain();
  const now = useNow(1000);
  const items = useCatalogActivity(catalog.loaded ? { campaigns: catalog.campaigns, stores: catalog.stores, redeemed } : null);
  if (items.length === 0) return null;
  const number = new Intl.NumberFormat(t.locale);
  const relative = new Intl.RelativeTimeFormat(t.locale, { numeric: 'auto', style: 'short' });
  const discountOf = (id: string) => catalog.campaigns.find(c => c.id === id)?.discount;

  return (
    <section className={lab.card}>
      <div className={lab.cardHead}>
        <h3 className={lab.cardTitle}>{h.activity}</h3>
        {live && <span className={lab.live}>{t.signalsLive}</span>}
      </div>
      <ol className={lab.feed}>
        {items.map(item => {
          const campaignId = item.kind === 'apply' || item.kind === 'publish' ? item.campaignId : null;
          const discount = campaignId === null ? undefined : discountOf(campaignId);
          return (
            <li key={item.id} className={`${lab.feedItem} ${lab.feedNew}`}>
              <span>
                <b>{h.events[item.kind]}</b>
                {'count' in item && item.count > 1 && <span className={lab.qty}> ×{number.format(item.count)}</span>}
                {item.kind !== 'redeem' && <span className={lab.feedCategory}> · {storeName(item.store, catalog.stores, lang)}</span>}
                {discount !== undefined && <span className={lab.feedCategory}> · {t.offerDiscount(discount)}</span>}
              </span>
              <time className={lab.feedTime} dateTime={new Date(item.at).toISOString()}>{timeAgo(item.at, now, relative)}</time>
              <span className={lab.feedMeta}>
                {campaignId !== null && (
                  <button type="button" className={lab.chip} onClick={() => onOpen(campaignId)}>{h.offerNumber(campaignId)}</button>
                )}
              </span>
            </li>
          );
        })}
      </ol>
      <Source lang={lang} fields={['campaigns', 'redeemedCoupons', 'storeReviews']}><span>{h.foot.activity}</span></Source>
    </section>
  );
}
