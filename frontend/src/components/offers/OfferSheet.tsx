import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SUBCATEGORY_INDEX, type AegisState, type History, type Lang, type TimeRange } from '../../api.ts';
import type { Coupon } from '../../coupons.ts';
import { T } from '../../i18n.ts';
import { withLab } from '../../lab.ts';
import { expiryOf, flowOf, FLOW_STEPS, offerCategory, reviewableReceipt } from '../../offerCatalog.ts';
import { useOfferChecks } from '../../offerMatches.ts';
import { averageStars, conditionClauses, describeReward, storeName, subcategoryName, type OfferStatus } from '../../offers.ts';
import { bucketDays, perBucket } from '../../periodFigures.ts';
import type { CampaignJSON, DemoStore } from '../../rewards.ts';
import { counterChange, subcategoryField } from '../../sectors.ts';
import { useTourStep } from '../../story/tourFocus.ts';
import type { VaultEntry } from '../../vault.ts';
import { Badge, Change, MiniSpark, shortHex, Source } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';
import { StatusPill, StoreMark } from './OfferCard.tsx';
import styles from './Offers.module.css';

const DAY_MS = 86_400_000;

export type SheetOffer = { campaign: CampaignJSON; status: OfferStatus; coupon?: Coupon; receipt: VaultEntry['receipt'] | null };

type Props = {
  lang: Lang;
  offer: SheetOffer;
  /** El dispositivo ya ha comparado sus compras con las ofertas: sin esto no se enseña el estado ni el paso en curso. */
  ready: boolean;
  campaigns: readonly CampaignJSON[];
  stores: readonly DemoStore[];
  entries: readonly VaultEntry[];
  /** La serie del periodo del laboratorio, para «En el mercado». */
  history: History | undefined;
  range: TimeRange;
  /** El cuerpo del paso en curso del recorrido (ver OfferFlow). */
  flow: ReactNode;
  onBack: () => void;
  onOpen: (id: string) => void;
  onFilterStore: (publicKey: string) => void;
};

/**
 * La ficha de una oferta: quién la publica y qué da, el recorrido de la
 * compra verificada a la reseña con el paso en curso, los requisitos
 * marcados uno a uno por el dispositivo, qué se publica y qué no al aplicar,
 * sus datos en cadena, cómo va en el mercado lo que pide y lo que ofrece, y
 * las demás ofertas de la tienda.
 */
export default function OfferSheet({ lang, offer, ready, campaigns, stores, entries, history, range, flow, onBack, onOpen, onFilterStore }: Props) {
  const t = T[lang];
  const h = t.offersHub;
  const { campaign, status } = offer;
  const number = new Intl.NumberFormat(t.locale);
  const name = storeName(campaign.store, stores, lang);
  const store = stores.find(s => s.publicKey === campaign.store);
  const rating = averageStars(store, lang);
  const expiry = expiryOf(campaign.expiry);
  const expiryText = expiry === null ? h.noExpiry : h.expires(new Date(expiry).toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' }));

  const review = {
    possible: reviewableReceipt(entries, campaign.store) !== null,
    given: entries.some(e => e.receipt.store === campaign.store && e.reviewStars !== undefined),
  };
  const steps = ready ? flowOf(status, review) : { done: 0, now: null };
  const clauses = conditionClauses(campaign.condition, lang);
  const checks = useOfferChecks(campaign, entries).data;
  const byStore = (campaign.condition.store ?? 0) !== 0;
  const others = campaigns.filter(c => c.store === campaign.store && c.id !== campaign.id);

  return (
    <article className={styles.sheet}>
      <button type="button" className={styles.back} onClick={onBack}>← {t.marketOffers}</button>

      <section className={lab.card}>
        <div className={styles.sheetTop}>
          <StoreMark name={name} large />
          <div className={styles.sheetStore}>
            <strong>{name}</strong>
            {rating && <span className={styles.rating}><span aria-hidden="true">★</span> {t.storeRating(rating, store?.reviews ?? 0)}</span>}
          </div>
          <span className={styles.sheetId}>{h.offerNumber(campaign.id)}</span>
        </div>
        <div className={styles.sheetHero}>
          <div>
            <div className={styles.heroPct}>{t.offerDiscount(campaign.discount)}</div>
            <div className={styles.heroReward}>{describeReward(campaign.reward, lang)}</div>
          </div>
          <div className={styles.sheetMeta}>
            {ready && <StatusPill lang={lang} status={status} />}
            <span>{h.applications(campaign.applications)}</span>
            <span>{expiryText}</span>
          </div>
        </div>
        <ol className={styles.flow}>
          {FLOW_STEPS.map((step, i) => {
            const done = i < steps.done;
            const now = steps.now === step;
            return (
              <li key={step} className={done ? styles.stepDone : now ? styles.stepNow : undefined} aria-current={now ? 'step' : undefined}>
                <span className={styles.flowDot} aria-hidden="true">{done ? '✓' : i + 1}</span>
                {h.steps[step]}
              </li>
            );
          })}
        </ol>
        <div className={styles.flowBody}>{flow}</div>
      </section>

      <div className={`${lab.grid} ${lab.grid2}`}>
        <section className={lab.card}>
          <div className={lab.cardHead}>
            <h3 className={lab.cardTitle}>{t.offerProve}</h3>
            <Badge kind="device" lang={lang} />
          </div>
          <ul className={styles.checks}>
            {clauses.map((clause, i) => {
              const ok = checks?.[i] ?? false;
              return (
                <li key={clause.text}>
                  <span className={`${styles.tick} ${ok ? styles.tickOk : styles.tickNo}`} aria-hidden="true">{ok ? '✓' : '·'}</span>
                  <span>{clause.text}<span className={lab.srOnly}>{ok ? `: ${h.status.met}` : `: ${h.status.notYet}`}</span></span>
                </li>
              );
            })}
          </ul>
          <div className={lab.src}><span>{h.privacy}</span><span>{h.foot.checks}</span></div>
        </section>

        <section className={lab.card}>
          <div className={lab.cardHead}><h3 className={lab.cardTitle}>{h.onApply}</h3></div>
          <div className={styles.reveal}>
            <div>
              <h4>{h.published}</h4>
              <ul>
                <li>{h.publishedOffer}</li>
                <li>{h.publishedCoupon}</li>
                <li>{h.publishedCount}</li>
              </ul>
            </div>
            <div className={styles.never}>
              <h4>{h.never}</h4>
              <ul>
                <li>{h.neverPurchase}</li>
                <li>{h.neverValues}</li>
                {/* Con regla de tienda, la prueba sí dice si compraste en esa tienda o en otra. */}
                {!byStore && <li>{h.neverWhere}</li>}
                <li>{h.neverWho}</li>
              </ul>
            </div>
          </div>
          <Source lang={lang} fields={['applyOffer']}><Badge kind="proven" lang={lang} /></Source>
        </section>

        <section className={lab.card}>
          <div className={lab.cardHead}><h3 className={lab.cardTitle}>{h.onChain}</h3></div>
          <dl className={styles.facts}>
            <dt>{h.factOffer}</dt><dd className={styles.factMono}>#{campaign.id}</dd>
            <dt>{h.factStore}</dt><dd className={styles.factMono} title={campaign.store}>{shortHex(campaign.store)}</dd>
            {store?.registered && <><dt>{h.factRegistry}</dt><dd><span className={`${lab.chip} ${lab.chipProven}`}>✓ {t.registryOk}</span></dd></>}
            {campaign.publishedAt !== undefined && (
              <><dt>{h.factPublished}</dt><dd>{new Date(campaign.publishedAt).toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' })}</dd></>
            )}
            <dt>{h.factExpires}</dt><dd>{expiryText}</dd>
            <dt>{h.factApplications}</dt><dd>{number.format(campaign.applications)}</dd>
          </dl>
          <Source lang={lang} fields={['campaigns', 'applications']}><Badge kind="exact" lang={lang} /></Source>
        </section>

        <MarketCard lang={lang} campaign={campaign} history={history} range={range} />

        {others.length > 0 && (
          <section className={`${lab.card} ${lab.span2}`}>
            <div className={lab.cardHead}>
              <h3 className={lab.cardTitle}>{h.moreFrom(name)}</h3>
              <button type="button" className={lab.btnSmall} onClick={() => onFilterStore(campaign.store)}>{h.seeOffers}</button>
            </div>
            <div className={styles.more}>
              {others.map(c => (
                <button key={c.id} type="button" className={styles.moreLink} onClick={() => onOpen(c.id)}>
                  <b>{t.offerDiscount(c.discount)}</b> {describeReward(c.reward, lang)}
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}

/**
 * La oferta frente al mercado: unidades verificadas del periodo de lo que
 * pide y de lo que ofrece, con su variación y minigráfica; sin subcategoría
 * en ninguno de los dos, todo el mercado. Enlaza con Sectores del laboratorio.
 */
function MarketCard({ lang, campaign, history, range }: { lang: Lang; campaign: CampaignJSON; history: History | undefined; range: TimeRange }) {
  const t = T[lang];
  const h = t.offersHub;
  const number = new Intl.NumberFormat(t.locale);
  const bucket = bucketDays(range) * DAY_MS;
  const asks = campaign.condition.subcategory;
  const gives = campaign.reward.subcategory;

  const row = (label: string, note: string, field: keyof AegisState, series: number[] | undefined) => {
    const units = Number(history?.totals.current[field] ?? 0);
    const spark = history && series ? perBucket(history.current.map(([at], i): [number, number] => [at, series[i] ?? 0]), bucket).map(([, v]) => v) : [];
    return (
      <li key={`${label}-${note}`}>
        <span className={styles.mktName}>{label}<small>{note}</small></span>
        <span className={styles.mktUnits}>{number.format(units)}</span>
        <span className={styles.mktSpark}><MiniSpark values={spark} /></span>
        <span className={styles.mktDelta}><Change change={counterChange(history, field)} locale={t.locale} /></span>
      </li>
    );
  };
  const sub = (index: number, note: string) => {
    const field = subcategoryField(SUBCATEGORY_INDEX[index] ?? 'other');
    return row(subcategoryName(index, lang), note, field, history?.counters?.current[field]);
  };
  const rows = [
    asks !== undefined ? sub(asks, h.asks) : null,
    gives !== undefined && gives !== asks ? sub(gives, h.gives) : null,
  ].filter(Boolean);

  const category = offerCategory(campaign);
  const params = withLab(new URLSearchParams(), { tab: 'sectors', range, category });
  // En el tour el enlace sacaría del paso: no se pinta.
  const inTour = useTourStep() !== null;

  return (
    <section className={lab.card}>
      <div className={lab.cardHead}><h3 className={lab.cardTitle}>{h.inMarket}</h3></div>
      <p className={lab.cardSub}>{t.lab.stats.units} · {t.insightsRangeNames[range]}</p>
      {history ? (
        <ul className={styles.mkt}>
          {rows.length > 0 ? rows : row(h.anyPurchase, t.offerClauseAny, 'totalSignals', history.current.map(([, v]) => v))}
        </ul>
      ) : <p className={lab.empty}>{t.marketLoading}</p>}
      {!inTour && (
        <div className={styles.linkRow}>
          <Link className={lab.btnSmall} to={`/market?${params.toString()}`}>{t.insightsTitle} →</Link>
        </div>
      )}
      <Source lang={lang} fields={['signals*']}><Badge kind="proven" lang={lang} /></Source>
    </section>
  );
}
