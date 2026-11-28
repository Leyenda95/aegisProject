import { useState, type ReactNode } from 'react';
import NumberFlow from '@number-flow/react';
import { CATEGORY_LABELS, CATEGORY_STATE_KEY, type AegisState, type History, type Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import type { LabState } from '../../lab.ts';
import { bucketDays, chartStep, perBucket } from '../../periodFigures.ts';
import { POINT_FORMAT, activityPoints, chartForecast, chartMode, movingAverageFits, pointDate } from '../../labCharts.ts';
import { counterChange, movers, sectorRows } from '../../sectors.ts';
import TrendChart from '../TrendChart.tsx';
import InsightsReport from '../InsightsReport.tsx';
import { draftLink, offersHref } from '../../offersHub.ts';
import { useTourStep } from '../../story/tourFocus.ts';
import { useNavigate } from 'react-router';
import LiveFeed from './LiveFeed.tsx';
import Movers from './Movers.tsx';
import { Badge, Change, Info, MiniSpark, Source } from './parts.tsx';
import type { LabData } from './useLabData.ts';
import styles from './Lab.module.css';

const DAY_MS = 86_400_000;

type View = 'chart' | 'table';

/**
 * La serie acumulada de un contador en el periodo y en el anterior: la del
 * total viene siempre; la de una categoría, si el backend la sirve
 * (History.counters). El backend solo sirve los contadores que se movieron:
 * si los sirve pero falta el de la categoría, es que va a cero. null si no
 * los sirve.
 */
export function counterSeries(data: History, field: keyof AegisState): { current: [number, number][]; previous: [number, number][] | null } | null {
  if (field === 'totalSignals') return { current: data.current, previous: data.previous };
  if (!data.counters) return null;
  const values = data.counters.current[field] ?? [];
  const before = data.counters.previous ? data.counters.previous[field] ?? [] : null;
  return {
    current: data.current.map(([t], i): [number, number] => [t, values[i] ?? 0]),
    previous: before ? data.current.map(([t], i): [number, number] => [t, before[i] ?? 0]) : null,
  };
}

/** Una cifra de la fila de arriba. */
function Tile({ label, value, foot, info }: { label: string; value: ReactNode; foot?: ReactNode; info?: ReactNode }) {
  return (
    <div className={styles.kpi}>
      <div className={styles.kpiLabel}>{label}{info}</div>
      <div className={styles.kpiValue}>{value}</div>
      <div className={styles.kpiFoot}>{foot}</div>
    </div>
  );
}

/**
 * Pulso: las cifras en vivo, la curva del periodo frente al anterior (por
 * día de compra, en media móvil de 7 días o por semanas, con la previsión del
 * día o la semana siguiente, como gráfica o como tabla), las
 * últimas señales, lo que más sube y baja y el informe del agente.
 */
export default function PulseView({ lang, lab, data: labData }: { lang: Lang; lab: LabState; data: LabData }) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  // Las cifras de cada día llevan decimales (una compra sin fecha suma 1/7 a cada día de su semana).
  const rounded = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0 });
  const [smooth, setSmooth] = useState(false);
  const [view, setView] = useState<View>('chart');
  const { data, stale, campaigns, campaignsLoaded } = labData;
  const navigate = useNavigate();
  // En el tour no se sale hacia otra parte: lo lleva el paso.
  const inTour = useTourStep() !== null;
  // Recuentos del estado (señales publicadas, tiendas, cupones): llegan con /history.
  const ledger = data?.ledger ?? null;
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 0 });
  const field: keyof AegisState = lab.category ? CATEGORY_STATE_KEY[lab.category] : 'totalSignals';
  const units = data ? Number(data.totals.current[field] ?? 0) : 0;
  const change = lab.compare ? counterChange(data, field) : null;
  const series = data ? counterSeries(data, field) : null;
  // La gráfica grande va por día de compra (el tramo de la serie) con una
  // semana o cuatro, y por semanas que acaban hoy con tres meses o un año
  // (ver chartMode); las minigráficas, por días o semanas, que a su tamaño
  // no caben más.
  const step = data ? chartStep(data) : DAY_MS;
  const bucketMs = bucketDays(lab.range) * DAY_MS;
  // Con la media móvil, cada día pasa a ser la media de los 7 que acaban en
  // él. Solo se ofrece con cuatro semanas (ver movingAverageFits).
  const canSmooth = movingAverageFits(lab.range);
  const mode = chartMode(lab.range, smooth);
  const currentDays = series ? perBucket(series.current, step) : null;
  // Con una semana no hay semanas cerradas con las que prever: se prevé con
  // los días de cuatro semanas, que acaban también hoy. Solo para la previsión.
  const month = lab.range === '7d' ? labData.short['30d'] : data;
  const monthSeries = month ? counterSeries(month, field) : null;
  const historyDays = month && monthSeries ? perBucket(monthSeries.current, chartStep(month)) : null;
  const shown = series && currentDays && {
    current: activityPoints(currentDays, mode),
    previous: series.previous && activityPoints(perBucket(series.previous, step), mode),
    // El paso siguiente (mañana o la semana que empieza mañana): solo en la gráfica, nunca en las cifras ni en la variación.
    forecast: historyDays ? chartForecast(currentDays, mode, historyDays) : null,
  };
  const previous = lab.compare ? shown?.previous ?? null : null;
  const sparkValues = series ? perBucket(series.current, bucketMs).map(([, v]) => v) : [];

  const now = Date.now();
  const active = campaigns.filter(c => c.expiry === '0' || Number(c.expiry) > now);
  const applications = campaigns.reduce((s, c) => s + c.applications, 0);

  const rows = data ? sectorRows(data) : [];
  const rising = lab.compare ? movers(rows, 'up', 5, lab.category) : [];
  const falling = lab.compare ? movers(rows, 'down', 5, lab.category) : [];
  const dateFormat = new Intl.DateTimeFormat(t.locale, POINT_FORMAT);

  return (
    <>
      <div className={styles.kpis}>
        <Tile
          label={t.lab.stats.units}
          info={<Info kind="units" lang={lang} />}
          value={number.format(units)}
          foot={<><Change change={change} locale={t.locale} /><MiniSpark values={sparkValues} width={70} height={24} /></>}
        />
        {ledger && <Tile label={t.lab.stats.signals} info={<Info kind="signals" lang={lang} />} value={number.format(Number(ledger.published))} />}
        {ledger && <Tile label={t.lab.stats.stores} value={number.format(Number(ledger.stores))} />}
        <Tile label={t.lab.stats.offers} value={campaignsLoaded ? number.format(active.length) : '·'} />
        <Tile label={t.lab.stats.applications} value={campaignsLoaded ? number.format(applications) : '·'} />
        {ledger && (
          <Tile
            label={t.lab.stats.redeemed}
            value={number.format(Number(ledger.couponsRedeemed))}
            foot={Number(ledger.couponsIssued) > 0 ? <span>{percent.format(Number(ledger.couponsRedeemed) / Number(ledger.couponsIssued))}</span> : null}
          />
        )}
      </div>

      <div className={cx(styles.grid, styles.gridMain)}>
        <section className={styles.card}>
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle}>{t.lab.stats.units}<Info kind="units" lang={lang} /></h2>
            <div className={styles.tools}>
              {canSmooth && (
                <div className={styles.seg} role="group">
                  <button type="button" aria-pressed={mode !== 'average'} onClick={() => setSmooth(false)}>{t.lab.perDay}</button>
                  <button type="button" aria-pressed={mode === 'average'} onClick={() => setSmooth(true)}>{t.lab.movingAverage}</button>
                </div>
              )}
              <div className={styles.seg} role="group">
                <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>{t.lab.chart}</button>
                <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>{t.lab.table}</button>
              </div>
            </div>
          </div>
          {data ? (
            <>
              <div className={styles.heroBlock}>
                <NumberFlow className={styles.hero} value={units} locales={t.locale} />
                <div className={styles.heroLabel}>
                  {t.marketCurrentName[lab.range]}{lab.category && ` · ${CATEGORY_LABELS[lang][lab.category]}`}
                </div>
                {change !== null && <div className={styles.heroNote}><Change change={change} locale={t.locale} /> {t.marketVsPrevious[lab.range]}</div>}
                {Number(data.demo?.current ?? 0) > 0 && <div className={styles.heroNote}>{t.marketDemoIncluded(number.format(Number(data.demo.current)))}</div>}
              </div>
              {shown && shown.current.length > 1 && (view === 'chart' ? (
                <TrendChart current={shown.current} previous={previous} forecast={shown.forecast} weekly={mode === 'week'} range={lab.range} lang={lang} stale={stale} />
              ) : (
                <div className={cx(styles.tableWrap, styles.tableScroll)}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th scope="col">{t.marketTableDate}</th>
                        <th scope="col">{t.marketCurrentName[lab.range]}</th>
                        {previous && <th scope="col">{t.marketPreviousName[lab.range]}</th>}
                        {shown.forecast && <th scope="col">{t.marketForecast}</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {shown.current.map(([time, value], i) => (
                        <tr key={time}>
                          <td>{dateFormat.format(pointDate(time))}</td>
                          <td>{rounded.format(value)}</td>
                          {previous && <td>{rounded.format(previous[i]?.[1] ?? 0)}</td>}
                          {shown.forecast && <td />}
                        </tr>
                      ))}
                      {shown.forecast && (
                        <tr>
                          <td>{dateFormat.format(pointDate(shown.forecast[0]))}</td>
                          <td />
                          {previous && <td />}
                          <td>{rounded.format(shown.forecast[1])}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ))}
            </>
          ) : (
            <p className={styles.empty}>{labData.history.isError ? t.marketUnavailable : t.marketLoading}</p>
          )}
          <Source lang={lang} fields={lab.category ? [field] : ['totalSignals']}><Badge kind="proven" lang={lang} /></Source>
        </section>
        <LiveFeed lang={lang} category={lab.category} />
      </div>

      <div className={cx(styles.grid, styles.grid3)}>
        <Movers lang={lang} title={t.lab.rising} rows={rising} range={lab.range} sparks={data?.counters ? subSparks(data, bucketMs) : undefined} />
        <Movers lang={lang} title={t.lab.falling} rows={falling} range={lab.range} sparks={data?.counters ? subSparks(data, bucketMs) : undefined} />
        <section className={styles.card}>
          <InsightsReport lang={lang} heading={t.lab.agentReport} tour={false} onUseOffer={inTour ? undefined : draft => navigate(offersHref({ section: 'store' }, draftLink(draft)))} />
        </section>
      </div>
    </>
  );
}

/** Minigráfica de cada contador servido por el backend: sus unidades por tramo. */
export function subSparks(data: History, bucketMs: number): Partial<Record<string, number[]>> {
  const out: Partial<Record<string, number[]>> = {};
  for (const [field, values] of Object.entries(data.counters?.current ?? {})) {
    if (!values) continue;
    out[field] = perBucket(data.current.map(([t], i): [number, number] => [t, values[i] ?? 0]), bucketMs).map(([, v]) => v);
  }
  return out;
}
