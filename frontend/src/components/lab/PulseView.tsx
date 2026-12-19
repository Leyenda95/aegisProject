import type { ReactNode } from 'react';
import { CATEGORY_LABELS, CATEGORY_STATE_KEY, SUBCATEGORIES, SUBCATEGORY_LABELS, type AegisState, type Category, type History, type Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import type { LabState } from '../../lab.ts';
import { chartStep, perBucket } from '../../periodFigures.ts';
import { POINT_FORMAT, activityPoints, chartForecast, chartMode, pointDate, tickDate } from '../../labCharts.ts';
import { SECTOR_ORDER, cumulative, sectorColor } from '../../marketCharts.ts';
import { comparable, counterChange, movers, sectorRows, subcategoryField } from '../../sectors.ts';
import InsightsReport from '../InsightsReport.tsx';
import { draftLink, offersHref } from '../../offersHub.ts';
import { useTourStep } from '../../story/tourFocus.ts';
import { useNavigate } from 'react-router';
import { isFinger, useSmall } from '../../hooks/useSmall.ts';
import LiveFeed from './LiveFeed.tsx';
import Movers from './Movers.tsx';
import { AreaChart, BarsChart, DotsChart, type Bar, type DotSeries } from './charts.tsx';
import { Tip, useTip, type TipRow } from './Tip.tsx';
import { Change, Info, Panel, SectorDot } from './parts.tsx';
import { activityFigures, type Figure } from '../../activityFigures.ts';
import { DeltaCount } from '../Delta.tsx';
import type { LabData } from './useLabData.ts';
import styles from './Lab.module.css';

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

/** Una cifra de la fila de arriba: rótulo, valor y variación; su segunda línea, al pasar el ratón o al tocarla. */
function Tile({ label, value, change, note, info }: { label: string; value: ReactNode; change?: ReactNode; note?: string | null; info?: ReactNode }) {
  const { shown, show } = useTip();
  return (
    <div
      className={styles.tile} title={note ?? undefined}
      onPointerUp={e => { if (note && isFinger(e) && !(e.target as Element).closest('button')) show({ title: label, rows: [], text: note }, e.clientX, e.clientY, true); }}
    >
      <div className={styles.tileLabel}><span>{label}</span>{info}</div>
      <div className={styles.tileValue}><strong>{value}</strong>{change}</div>
      <Tip shown={shown} />
    </div>
  );
}

/** Variación de una cifra, o lo sumado en el periodo (ver Figure.added); nada si no hay con qué comparar. */
function TileChange({ figure, locale }: { figure: Figure; locale: string }) {
  if (figure.added !== undefined && figure.added !== null) return <DeltaCount count={figure.added} locale={locale} />;
  return figure.change === null ? null : <Change change={figure.change} locale={locale} />;
}

const DOTS = SECTOR_ORDER.flatMap(category => SUBCATEGORIES[category].map(sub => ({ category, sub: sub as string })));

/**
 * Actividad: las cifras; las unidades por día (o semana) y sector, con la
 * previsión del paso siguiente; lo acumulado frente al periodo anterior; un
 * punto por subcategoría y fecha; señales, solicitudes y cupones; las tablas
 * por sector y de lo que más sube y baja; las últimas señales y el informe.
 */
export default function PulseView({ lang, lab, data: labData, onPick }: {
  lang: Lang; lab: LabState; data: LabData; onPick: (category: Category | null) => void;
}) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale, { useGrouping: true });
  // Las cifras de cada día llevan decimales (una compra sin fecha suma 1/7 a cada día de su semana).
  const rounded = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0, useGrouping: true });
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 0 });
  const { data, stale, campaigns, campaignsLoaded } = labData;
  const navigate = useNavigate();
  const small = useSmall();
  // En el tour no se sale hacia otra parte: lo lleva el paso.
  const inTour = useTourStep() !== null;
  if (!data) return <section className={styles.card}><p className={styles.empty}>{labData.history.isError ? t.marketUnavailable : t.marketLoading}</p></section>;

  const field: keyof AegisState = lab.category ? CATEGORY_STATE_KEY[lab.category] : 'totalSignals';
  const change = lab.compare ? counterChange(data, field) : null;
  const series = counterSeries(data, field);
  // Por día de compra con una semana o cuatro, y por semanas que acaban hoy
  // con tres meses o un año (ver chartMode).
  const step = chartStep(data);
  const mode = chartMode(data.range);
  const inSteps = (points: [number, number][]) => activityPoints(perBucket(points, step), mode);
  const valuesOf = (key: keyof AegisState) => inSteps(counterSeries(data, key)?.current ?? []).map(([, v]) => v);
  const current = inSteps(series?.current ?? data.current);
  const before = lab.compare && series?.previous ? inSteps(series.previous).map(([, v]) => v) : null;
  // Con una semana no hay semanas cerradas con las que prever: se prevé con
  // los días de cuatro semanas, que acaban también hoy.
  const month = data.range === '7d' ? labData.short['30d'] : data;
  const monthSeries = month ? counterSeries(month, field) : null;
  const forecast = series && month && monthSeries
    ? chartForecast(perBucket(series.current, step), mode, perBucket(monthSeries.current, chartStep(month))) : null;

  const axisDate = new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const fullDate = new Intl.DateTimeFormat(t.locale, POINT_FORMAT);
  const tick = (time: number) => axisDate.format(tickDate(time));
  const when = (time: number) => (mode === 'week' ? t.lab.charts.weekOf(tick(time)) : fullDate.format(pointDate(time)));
  const times = current.map(([time]) => time);
  const labels = times.map(tick);
  const common = { locale: t.locale, stale };

  // Las barras, por sectores si el backend sirve sus contadores; si no, el total de un color.
  const sectors = (lab.category ? [lab.category] : SECTOR_ORDER)
    .map(category => ({ category, values: data.counters ? valuesOf(CATEGORY_STATE_KEY[category]) : null }));
  const bars: Bar[] = current.map(([time, total], i) => {
    const parts = data.counters
      ? sectors.map(s => ({ value: s.values?.[i] ?? 0, color: sectorColor(s.category), name: CATEGORY_LABELS[lang][s.category] }))
      : [{ value: total, color: 'var(--accent)', name: t.lab.stats.units }];
    const rows: TipRow[] = parts.filter(p => p.value > 0).reverse().map(p => ({ value: rounded.format(p.value), label: p.name, color: p.color }));
    if (parts.length > 1) rows.push({ value: rounded.format(total), label: t.lab.total });
    if (before) rows.push({ value: rounded.format(before[i] ?? 0), label: t.marketPreviousName[data.range] });
    return { label: labels[i], tip: { title: when(time), rows }, parts };
  });
  if (forecast) {
    const [time, value] = forecast;
    bars.push({ label: tick(time), parts: [], forecast: value, tip: { title: when(time), rows: [{ value: rounded.format(value), label: t.marketForecast }] } });
  }

  const soFar = cumulative(current.map(([, v]) => v));
  const soFarBefore = before && cumulative(before);
  const subSeries: DotSeries[] = data.counters ? DOTS.map(({ category, sub }) => ({
    key: sub, color: sectorColor(category), values: valuesOf(subcategoryField(sub)), off: lab.category !== null && lab.category !== category,
  })) : [];

  const figures = activityFigures(data, campaigns, Date.now(), lab.compare);
  // Unidades de media al día: las del periodo entre sus días (hoy cuenta como uno).
  const units = Number(data.totals.current[field] ?? 0);
  const days = Math.max(1, data.current.length - 1);
  const whole = (n: number | null) => (n === null ? null : number.format(Math.round(n)));
  const demo = Number(data.demo?.current ?? 0);
  const flows = [
    { key: 'signals', label: t.lab.stats.signals, values: figures.signals.spark, color: 'var(--sector-electronics)' },
    { key: 'applications', label: t.lab.stats.applications, values: figures.applications.spark, color: 'var(--sector-sports)' },
    { key: 'redeemed', label: t.lab.stats.redeemed, values: figures.redeemed?.spark ?? [], color: 'var(--chart-up)' },
  ].filter(f => f.values.length > 1);

  const rows = sectorRows(data);
  const byUnits = [...rows].sort((a, b) => b.units - a.units);
  // Sin un periodo con el que comparar no hay subidas ni bajadas.
  const compared = lab.compare && comparable(data);

  return (
    <div className={styles.grid12}>
      <div className={styles.tiles}>
        <Tile
          label={t.lab.stats.units} info={<Info kind="units" lang={lang} />} value={number.format(units)}
          change={change !== null && <Change change={change} locale={t.locale} />} note={t.lab.statsFoot.perDay(whole(units / days)!)}
        />
        {([
          ['signals', t.lab.stats.signals, figures.signals, (n: string) => t.lab.statsFoot.ofSealed(n)],
          ['stores', t.lab.stats.stores, campaignsLoaded ? figures.stores : undefined, (n: string) => t.lab.statsFoot.withOffer(n)],
          ['offers', t.lab.stats.offers, campaignsLoaded ? figures.offers : undefined, (n: string) => t.lab.statsFoot.published(n)],
          ['applications', t.lab.stats.applications, campaignsLoaded ? figures.applications : undefined, (n: string) => t.lab.statsFoot.per100(n)],
          ['redeemed', t.lab.stats.redeemed, figures.redeemed, (n: string) => t.lab.statsFoot.ofIssued(n)],
        ] as const).map(([key, label, figure, note]) => (
          <Tile
            key={key} label={label} info={key === 'signals' ? <Info kind="signals" lang={lang} /> : undefined}
            value={figure ? number.format(figure.value) : '·'}
            change={figure && <TileChange figure={figure} locale={t.locale} />}
            note={figure && figure.foot !== null ? note(whole(figure.foot)!) : null}
          />
        ))}
      </div>

      <Panel
        title={t.lab.stats.units} span={6}
        hint={<>
          {lab.category && `${CATEGORY_LABELS[lang][lab.category]}, `}{mode === 'week' ? t.lab.charts.byWeekSector : t.lab.charts.byDaySector}
          {demo > 0 && <>, {t.marketDemoIncluded(number.format(demo))}</>}
        </>}
      >
        <BarsChart {...common} bars={bars} height={small ? 230 : 290} label={t.lab.stats.units} />
      </Panel>
      <Panel
        title={t.lab.charts.cumulative} span={6} hint={soFarBefore && t.lab.charts.previousBelow}
        extra={change !== null && <Change change={change} locale={t.locale} />}
      >
        <AreaChart
          {...common} height={small ? 210 : 290} label={t.lab.charts.cumulative} labels={labels}
          lines={[
            ...(soFarBefore ? [{ values: soFarBefore, color: 'var(--sector-other)' }] : []),
            { values: soFar, color: 'var(--accent)' },
          ]}
          tips={times.map((time, i) => ({
            title: when(time),
            rows: [
              { value: rounded.format(soFar[i]), label: t.marketCurrentName[data.range], color: 'var(--accent)' },
              ...(soFarBefore ? [{ value: rounded.format(soFarBefore[i] ?? 0), label: t.marketPreviousName[data.range], color: 'var(--sector-other)' }] : []),
            ],
          }))}
        />
      </Panel>

      {subSeries.length > 0 && (
        <Panel
          title={t.lab.charts.rhythm} span={12} hint={mode === 'week' ? t.lab.charts.dotWeek : t.lab.charts.dotDay}
          extra={<span className={styles.optional}>{t.lab.charts.logScale}</span>}
        >
          <DotsChart
            {...common} height={small ? 280 : 300} label={`${t.lab.charts.rhythm}. ${t.lab.charts.logScale}`} labels={labels} series={subSeries}
            tip={(s, i) => ({
              title: when(times[i]),
              rows: [{ value: rounded.format(subSeries[s].values[i]), label: SUBCATEGORY_LABELS[lang][DOTS[s].sub], color: subSeries[s].color }],
            })}
          />
        </Panel>
      )}

      {flows.map(f => (
        <Panel key={f.key} title={f.label} span={flows.length === 3 ? 4 : flows.length === 2 ? 6 : 12}>
          <BarsChart
            {...common} height={small ? 150 : 200} label={f.label}
            bars={f.values.map((value, i) => ({
              label: labels[i] ?? '', parts: [{ value, color: f.color }],
              tip: { title: times[i] === undefined ? '' : when(times[i]), rows: [{ value: rounded.format(value), label: f.label, color: f.color }] },
            }))}
          />
        </Panel>
      ))}

      <Panel title={t.lab.bySector} span={compared ? 4 : 12}>
        <table className={styles.rows}>
          <thead><tr><th scope="col">{t.lab.sector}</th><th scope="col">{t.lab.units}</th><th scope="col">%</th></tr></thead>
          <tbody>
            {byUnits.map(row => (
              <tr key={row.category} className={cx(lab.category !== null && lab.category !== row.category && styles.rowOff)}>
                <td>
                  <button type="button" aria-pressed={lab.category === row.category} onClick={() => onPick(lab.category === row.category ? null : row.category)}>
                    <SectorDot category={row.category} />{CATEGORY_LABELS[lang][row.category]}
                  </button>
                </td>
                <td>{number.format(row.units)}</td>
                <td>{percent.format(row.share)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      {compared && (
        <>
          <Movers lang={lang} title={t.lab.rising} empty={t.lab.noRising} rows={movers(rows, 'up', 6, lab.category)} />
          <Movers lang={lang} title={t.lab.falling} empty={t.lab.noFalling} rows={movers(rows, 'down', 6, lab.category)} />
        </>
      )}

      <LiveFeed lang={lang} category={lab.category} />
      <section className={cx(styles.panelCard, styles.col7, styles.agent)}>
        <InsightsReport lang={lang} heading={t.lab.agentReport} tour={false} onUseOffer={inTour ? undefined : draft => navigate(offersHref({ section: 'store' }, draftLink(draft)))} />
      </section>
    </div>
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
