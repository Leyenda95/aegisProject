import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS, type Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import { demandGap, offersBySubcategory, storeRows, topOffers, worthAnOffer } from '../../demand.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { T } from '../../i18n.ts';
import type { LabState } from '../../lab.ts';
import { BARS_SPREAD, enterDelay } from '../../marketCharts.ts';
import { monogram } from '../../marketPillars.ts';
import { offersHref } from '../../offersHub.ts';
import { Link } from 'react-router';
import { averageStars, describeReward, storeName } from '../../offers.ts';
import { sectorRows } from '../../sectors.ts';
import { useTourStep } from '../../story/tourFocus.ts';
import { Change, Info } from './parts.tsx';
import { activityFigures } from '../../activityFigures.ts';
import type { LabData } from './useLabData.ts';
import styles from './Lab.module.css';

/**
 * Ofertas, como dato (no es el catálogo): lo que sube y nadie premia
 * todavía, con el atajo a crear una oferta; las ofertas con más solicitudes;
 * y cada tienda con sus ofertas, solicitudes y reseñas. Una señal nunca dice
 * en qué tienda se compró: de cada tienda solo se ven sus ofertas y reseñas.
 */
export default function OffersDataView({ lang, lab, data: labData }: { lang: Lang; lab: LabState; data: LabData }) {
  const t = T[lang];
  const navigate = useNavigate();
  // En el tour no se sale hacia la demo: lo lleva el paso.
  const inTour = useTourStep() !== null;
  const number = new Intl.NumberFormat(t.locale, { useGrouping: true });
  const { data, campaigns, stores } = labData;
  const now = Date.now();
  const offers = offersBySubcategory(campaigns, now);
  const rows = data ? sectorRows(data) : [];
  const gap = demandGap(lab.category ? rows.filter(r => r.category === lab.category) : rows, offers);
  const top = topOffers(campaigns);
  const maxApps = Math.max(1, ...top.map(c => c.applications));
  const shops = storeRows(campaigns, stores);

  // De la compra al cupón: señales publicadas, solicitudes (cada una emite
  // un cupón) y cupones canjeados, cada paso con su proporción sobre el
  // anterior. Con el mercado generado, las del periodo: las mismas cifras que
  // Actividad (activityFigures); sin él, las del estado actual.
  const ledger = data?.ledger ?? null;
  const market = data?.market ?? null;
  const figures = data && market ? activityFigures(data, campaigns, now, false) : null;
  const applications = campaigns.reduce((s, c) => s + c.applications, 0);
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 0 });
  const steps = figures ? [
    { label: t.lab.stats.signals, value: figures.signals.value, of: figures.sealed, info: 'signals' as const },
    { label: t.lab.stats.applications, value: figures.applications.value, of: null, info: null },
    { label: t.lab.stats.redeemed, value: figures.redeemed?.value ?? 0, of: figures.issued, info: null },
  ] : ledger ? [
    { label: t.lab.stats.signals, value: Number(ledger.published), of: Number(ledger.sealed), info: 'signals' as const },
    { label: t.lab.stats.applications, value: applications, of: null, info: null },
    { label: t.lab.stats.redeemed, value: Number(ledger.couponsRedeemed), of: Number(ledger.couponsIssued), info: null },
  ] : [];

  return (
    <>
      {steps.length > 0 && (
        <section className={styles.card}>
          <div className={styles.cardHead}><h2 className={styles.cardTitle}>{t.lab.funnel}</h2></div>
          <div className={styles.steps} style={{ '--n': steps.length } as CSSProperties}>
            {steps.map(step => (
              <div key={step.label} className={styles.step}>
                <div className={styles.stepLabel}>{step.label}{step.info && <Info kind={step.info} lang={lang} />}</div>
                <div className={styles.stepValue}>{number.format(step.value)}</div>
                <div className={styles.stepRatio}>{step.of ? percent.format(step.value / step.of) : ''}</div>
              </div>
            ))}
          </div>
          {/* Con el mercado generado las cifras ya no salen solo de esos campos del contrato: sin fuente. */}
        </section>
      )}
      <div className={cx(styles.grid, styles.grid2)}>
        <section className={styles.card}>
          <div className={styles.cardHead}><h3 className={styles.cardTitle}>{t.lab.demandGap}</h3></div>
          <p className={styles.cardSub}>{t.lab.demandGapHint}</p>
          {gap.length > 0 && (
            <div className={styles.tableWrap}>
              <table className={cx(styles.table, styles.gapTable)}>
                <thead>
                  <tr>
                    <th>{t.shareSubcategory}</th>
                    <th>{t.lab.stats.units}<Info kind="units" lang={lang} /></th>
                    <th>{t.marketPeriod}</th>
                    <th>{t.lab.tabs.offers}</th>
                    <th aria-hidden="true" />
                  </tr>
                </thead>
                <tbody>
                  {gap.map(row => (
                    <tr key={row.subcategory}>
                      <td>{SUBCATEGORY_LABELS[lang][row.subcategory]} <span className={styles.faint}>{CATEGORY_LABELS[lang][row.category]}</span></td>
                      <td>{number.format(row.units)}</td>
                      <td><Change change={row.change} locale={t.locale} /></td>
                      <td>{row.offers}</td>
                      <td>
                        {!inTour && worthAnOffer(row) && (
                          <button type="button" className={styles.btnSmall} onClick={() => navigate(offersHref({ section: 'store' }, { bought: row.subcategory, where: 'other', offered: row.subcategory }))}>
                            {t.campaignTitle}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className={styles.card}>
          <div className={styles.cardHead}><h3 className={styles.cardTitle}>{t.lab.topOffers}</h3></div>
          {top.length === 0 ? <p className={styles.empty}>{t.offersEmpty}</p> : (
            <TopBars>
              {top.map((c, i) => (
                <li key={c.id} className={cx(styles.barRow, styles.barRowPlain)}>
                  <span className={styles.barLabel}>
                    {inTour ? storeName(c.store, stores, lang) : <Link to={offersHref({ offer: c.id })}>{storeName(c.store, stores, lang)}</Link>}
                    <small>{t.offerDiscount(c.discount)} · {describeReward(c.reward, lang)}</small>
                  </span>
                  <span className={styles.barTrack}><span className={styles.barFill} style={{ width: `${(c.applications / maxApps) * 100}%`, animationDelay: enterDelay(i / top.length, BARS_SPREAD) }} /></span>
                  <span className={styles.barValue}>{number.format(c.applications)}</span>
                </li>
              ))}
            </TopBars>
          )}
        </section>

        <section className={cx(styles.card, styles.span2)}>
          <div className={styles.cardHead}><h3 className={styles.cardTitle}>{t.lab.stats.stores}</h3></div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>{t.tabStore}</th>
                  <th>{t.lab.tabs.offers}</th>
                  <th>{t.lab.stats.applications}</th>
                  <th className={styles.optional} aria-label="★">★</th>
                </tr>
              </thead>
              <tbody>
                {shops.map(s => {
                  const name = storeName(s.store, stores, lang);
                  const info = stores.find(x => x.publicKey === s.store);
                  const rating = averageStars(info, lang);
                  return (
                    <tr key={s.store}>
                      <td>
                        <span className={styles.monogram} aria-hidden="true">{monogram(name)}</span>
                        {!inTour && info && s.offers > 0 ? <Link to={offersHref({ store: info.id })}>{name}</Link> : name}
                      </td>
                      <td>{s.offers}</td>
                      <td>{number.format(s.applications)}</td>
                      <td className={styles.optional}>{rating ? t.storeRating(rating, s.reviews) : <span className={styles.faint}>·</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}

/** La lista de barras: aparece cuando llegan las ofertas. */
function TopBars({ children }: { children: ReactNode }) {
  const entering = useEntrance();
  return <ul className={cx(styles.bars, entering && styles.enter)}>{children}</ul>;
}
