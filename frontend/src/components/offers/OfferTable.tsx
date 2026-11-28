import type { Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
import { describeCondition, describeReward, storeName, type OfferStatus } from '../../offers.ts';
import type { CampaignJSON, DemoStore } from '../../rewards.ts';
import { Badge, Source } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';
import { StatusPill, StoreMark } from './OfferCard.tsx';
import styles from './Offers.module.css';

type Props = {
  lang: Lang;
  offers: readonly { campaign: CampaignJSON; status: OfferStatus }[];
  stores: readonly DemoStore[];
  /** El dispositivo ya ha comparado sus compras con las ofertas: sin esto, ni estados ni «sin resultados». */
  ready: boolean;
  onOpen: (id: string) => void;
};

/**
 * El catálogo como explorador: una fila por oferta (número, tienda, qué
 * ofrece, qué pide, solicitudes y su estado para este cliente). Al pulsar
 * una fila se abre su ficha. Los canjes por oferta no se enseñan: del
 * estado no sale a qué oferta pertenece cada cupón canjeado.
 */
export default function OfferTable({ lang, offers, stores, ready, onOpen }: Props) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  return (
    <section className={lab.card}>
      <div className={lab.tableWrap}>
        <table className={lab.table}>
          <thead>
            <tr>
              <th>#</th>
              <th className={styles.cellLeft}>{t.offersHub.filterStore}</th>
              <th className={styles.cellLeft}>{t.offersHub.gives}</th>
              <th className={`${styles.cellLeft} ${lab.optional}`}>{t.offersHub.asks}</th>
              <th>{t.offersHub.factApplications}</th>
              <th>{t.offersHub.fit.label}</th>
            </tr>
          </thead>
          <tbody>
            {offers.map(({ campaign, status }) => {
              const name = storeName(campaign.store, stores, lang);
              return (
                <tr
                  key={campaign.id} className={styles.row} tabIndex={0}
                  onClick={() => onOpen(campaign.id)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(campaign.id); } }}
                >
                  <td className={styles.factMono}>#{campaign.id}</td>
                  <td className={styles.cellLeft}><StoreMark name={name} /> {name}</td>
                  <td className={styles.cellLeft}><b>{t.offerDiscount(campaign.discount)}</b> {describeReward(campaign.reward, lang)}</td>
                  <td className={`${styles.cellWrap} ${lab.optional}`}>{describeCondition(campaign.condition, lang).join(' · ')}</td>
                  <td>{number.format(campaign.applications)}</td>
                  <td>{ready && <StatusPill lang={lang} status={status} />}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {ready && offers.length === 0 && <p className={lab.empty}>{t.offersHub.noMatches}</p>}
      <Source lang={lang} fields={['campaigns', 'applications']}>
        <Badge kind="exact" lang={lang} />
        <span>· {t.offersHub.fit.label}: {t.offersHub.privacy}</span>
      </Source>
    </section>
  );
}
