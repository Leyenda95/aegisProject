import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  AGE_FIELDS, AMOUNT_FIELDS, AVG_FIELDS, CATEGORIES, CATEGORY_LABELS, CATEGORY_STATE_KEY, SUBCATEGORIES, SUBCATEGORY_LABELS, WEEKDAY_FIELDS,
  getCrosses, type AegisState, type Category, type History, type Lang,
} from '../../api.ts';
import { RequestError } from '../../backendError.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import {
  DIMENSIONS, MAX_SERIES, addSeries, crossOptions, exactness, index100, isProduct, metricOf, sourceOf, trustOf,
  type Dimension, type LabState,
} from '../../lab.ts';
import { chartStep, datesForCategory, perBucket, weekdayUnits } from '../../periodFigures.ts';
import { counterChange, subcategoryField } from '../../sectors.ts';
import BarList, { visibleTotal, type BarRow } from './BarList.tsx';
import CompareChart from './CompareChart.tsx';
import HeatTable from './HeatTable.tsx';
import { dimensionName, keyLabel } from './labels.ts';
import { Badge, Change, Info, Source } from './parts.tsx';
import type { LabData } from './useLabData.ts';
import styles from './Lab.module.css';

const DAY_MS = 86_400_000;
// De lunes a domingo, por su posición en el orden del contrato (0 domingo).
const MONDAY_FIRST = [1, 2, 3, 4, 5, 6, 0];
const BAND_FIELDS: Record<'amount' | 'weekday' | 'age' | 'avg', readonly (keyof AegisState)[]> = {
  amount: AMOUNT_FIELDS, weekday: WEEKDAY_FIELDS, age: AGE_FIELDS, avg: AVG_FIELDS,
};
const SOURCE_FIELDS: Record<Dimension, string> = {
  cat: 'signals*', sub: 'signals*', amount: 'tickets*', weekday: 'buys*', age: 'age*', avg: 'avg*',
};

type Mode = 'breakdown' | 'time';
type Matrix = { rows: string[]; cols: string[]; colsShort?: string[]; cells: (number | null)[][] };

/** Claves de producto de una dimensión dentro del filtro de categoría: nombres de contador. */
function productKeys(dim: 'cat' | 'sub', category: Category | null): string[] {
  const cats = category ? [category] : [...CATEGORIES];
  return dim === 'cat'
    ? cats.map(c => CATEGORY_STATE_KEY[c])
    : cats.flatMap(c => SUBCATEGORIES[c].map(s => subcategoryField(s)));
}

/** Las barras de una dimensión leídas de los contadores del contrato (exacto en cadena). */
function counterRows(data: History, dim: Dimension, category: Category | null, lang: Lang): BarRow[] {
  const row = (field: keyof AegisState, label: string, sub?: string): BarRow => {
    const previous = data.totals.previous ? Number(data.totals.previous[field] ?? 0) : null;
    return { key: field, label, sub, value: Number(data.totals.current[field] ?? 0), previous, change: counterChange(data, field) };
  };
  if (dim === 'cat' || dim === 'sub') {
    return productKeys(dim, category)
      .map(field => {
        const sub = dim === 'sub' ? CATEGORIES.find(c => SUBCATEGORIES[c].some(s => subcategoryField(s) === field)) : undefined;
        return row(field as keyof AegisState, keyLabel(dim, field, lang), sub && !category ? CATEGORY_LABELS[lang][sub] : undefined);
      })
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  }
  const fields = BAND_FIELDS[dim];
  const order = dim === 'weekday' ? MONDAY_FIRST : fields.map((_, i) => i);
  return order.map(i => row(fields[i]!, keyLabel(dim, String(i), lang)));
}

/** Unidades por día de la semana de compra de un producto (o de todo), de unitsByDay. */
function weekdayOf(period: NonNullable<History['dates']>['current'], keys: readonly string[] | null): number[] {
  if (keys === null) return weekdayUnits(period.firstDay, period.daily);
  const sum = period.daily.map(() => 0);
  for (const k of keys) (period.dailyBySub?.[k as keyof AegisState] ?? []).forEach((v, i) => { sum[i] += v; });
  return weekdayUnits(period.firstDay, sum);
}

/** Los campos de subcategoría que suma una clave de producto (una categoría suma las suyas). */
function subFieldsOf(dim: 'cat' | 'sub', key: string): string[] {
  if (dim === 'sub') return [key];
  const category = CATEGORIES.find(c => CATEGORY_STATE_KEY[c] === key);
  return category ? SUBCATEGORIES[category].map(s => subcategoryField(s)) : [];
}

/**
 * El constructor: desglosar por una dimensión (y cruzarla con otra), o
 * comparar en el tiempo hasta tres subcategorías. Cada resultado dice de
 * dónde sale (exacto en cadena o calculado señal a señal) y si lo prueba el
 * recibo o lo declara el cliente; la métrica la pone el dato (unidades o
 * señales).
 */
export default function BuilderView({ lang, lab, data: labData }: { lang: Lang; lab: LabState; data: LabData }) {
  const t = T[lang];
  const [mode, setMode] = useState<Mode>('breakdown');
  const [a, setA] = useState<Dimension>('cat');
  const [b, setB] = useState<Dimension | null>('age');
  const [readAs, setReadAs] = useState<'total' | 'row'>('total');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [series, setSeries] = useState<string[]>(['signalsShoes', 'signalsCafes', 'signalsMobile']);
  const [scale, setScale] = useState<'units' | 'index'>('units');
  const { data, stale } = labData;
  const options = crossOptions(a);
  const cross = b !== null && options.includes(b) ? b : null;
  const categoryField = lab.category ? CATEGORY_STATE_KEY[lab.category] : null;
  const source = sourceOf(a, cross, categoryField);
  const metric = metricOf(a, cross, categoryField);
  const unitLabel = metric === 'units' ? t.lab.stats.units : t.lab.stats.signals;

  const crosses = useQuery({
    queryKey: ['crosses', lab.range, a, cross, categoryField],
    queryFn: () => getCrosses(lab.range, a, cross, categoryField),
    enabled: mode === 'breakdown' && source === 'perSignal',
    refetchInterval: 60_000,
    // Al cambiar de periodo o de categoría se queda la tabla anterior,
    // atenuada, hasta que llega la nueva; con otras dimensiones no, porque
    // sus filas y columnas serían otras.
    placeholderData: (previous, query) => (query?.queryKey[2] === a && query.queryKey[3] === cross ? previous : undefined),
    retry: (failures, error) => error instanceof RequestError && error.status === 503 && failures < 30,
    retryDelay: 5_000,
  });

  const selectDim = (value: string, set: (d: Dimension) => void) => set(value as Dimension);

  // --- Resultado de «Desglosar» ---
  let body: ReactNode = null;
  let fields: string[] = [SOURCE_FIELDS[a]];
  if (mode === 'breakdown' && data) {
    if (source === 'counters') {
      const rows = counterRows(data, a, lab.category, lang);
      body = view === 'chart'
        ? <BarList rows={rows} locale={t.locale} compare={lab.compare} stale={stale} previousLabel={t.marketPreviousName[lab.range]} />
        : <ResultTable lang={lang} name={dimensionName(a, lang)} unitLabel={unitLabel} metric={metric} rows={rows} compare={lab.compare} previousLabel={t.marketPreviousName[lab.range]} />;
    } else if (source === 'unitsByDay') {
      fields = ['unitsByDay'];
      const dates = data.dates ?? null;
      if (!dates || !dates.current.dailyBySub) {
        body = <p className={styles.empty}>{t.marketUnavailable}</p>;
      } else if (cross === null) {
        // Día de la semana de una categoría: suma de sus subcategorías.
        const own = lab.category ? datesForCategory(dates, lab.category) : dates;
        const now = own ? weekdayUnits(own.current.firstDay, own.current.daily) : [];
        const before = own ? weekdayUnits(own.previous.firstDay, own.previous.daily) : [];
        const rows = now.map((value, i): BarRow => ({
          key: String(i), label: t.weekdays[(i + 1) % 7], value, previous: before[i] ?? null,
          change: before[i] ? (value - before[i]) / before[i] : null,
        }));
        body = view === 'chart'
          ? <BarList rows={rows} locale={t.locale} compare={lab.compare} stale={stale} previousLabel={t.marketPreviousName[lab.range]} />
          : <ResultTable lang={lang} name={dimensionName(a, lang)} unitLabel={unitLabel} metric={metric} rows={rows} compare={lab.compare} previousLabel={t.marketPreviousName[lab.range]} />;
      } else {
        // Producto por día de la semana, exacto en cadena desde unitsByDay.
        const productDim = (isProduct(a) ? a : cross) as 'cat' | 'sub';
        const keys = productKeys(productDim, lab.category);
        const days = MONDAY_FIRST.map(i => t.weekdays[i]!);
        const matrix: Matrix = {
          rows: keys.map(k => keyLabel(productDim, k, lang)),
          cols: days,
          colsShort: days.map(d => d.slice(0, 3)),
          cells: keys.map(k => weekdayOf(dates.current, subFieldsOf(productDim, k))),
        };
        body = <Heat lang={lang} matrix={isProduct(a) ? matrix : transpose(matrix)} readAs={readAs} plain={view === 'table'} unitLabel={unitLabel} stale={stale} />;
      }
    } else {
      fields = ['signals*', 'tickets*', 'buys*', 'age*', 'avg*'];
      const table = crosses.data;
      if (crosses.isError) body = <p className={styles.empty}>{t.marketUnavailable}</p>;
      else if (!table) body = <p className={styles.empty}>{t.marketLoading}</p>;
      else if (table.cols === null) {
        const order = a === 'weekday' ? MONDAY_FIRST.map(String) : table.rows;
        const rows = order.map((key): BarRow => {
          const i = table.rows.indexOf(key);
          return { key, label: keyLabel(a, key, lang), value: table.cells[i]?.[0] ?? null, previous: null, change: null };
        });
        body = view === 'chart'
          ? <BarList rows={rows} locale={t.locale} compare={false} stale={crosses.isPlaceholderData} unitLabel={unitLabel} />
          : <ResultTable lang={lang} name={dimensionName(a, lang)} unitLabel={unitLabel} metric={metric} rows={rows} compare={false} />;
      } else {
        const rowOrder = a === 'weekday' ? MONDAY_FIRST.map(String) : table.rows;
        const colOrder = cross === 'weekday' ? MONDAY_FIRST.map(String) : table.cols;
        const matrix: Matrix = {
          rows: rowOrder.map(k => keyLabel(a, k, lang)),
          cols: colOrder.map(k => keyLabel(cross!, k, lang)),
          cells: rowOrder.map(rk => colOrder.map(ck => table.cells[table.rows.indexOf(rk)]?.[table.cols!.indexOf(ck)] ?? null)),
        };
        body = <Heat lang={lang} matrix={matrix} readAs={readAs} plain={view === 'table'} unitLabel={unitLabel} stale={crosses.isPlaceholderData} />;
      }
    }
  }

  // --- Resultado de «Comparar en el tiempo» ---
  // En el tramo de la serie: un día de compra (ver chartStep).
  const bucketMs = data ? chartStep(data) : DAY_MS;
  const timeSeries = mode === 'time' && data?.counters
    ? series.map((field, i) => {
      const cumulative = data.counters!.current[field as keyof AegisState] ?? data.current.map(() => 0);
      const points = perBucket(data.current.map(([time], k): [number, number] => [time, cumulative[k] ?? 0]), bucketMs);
      const values = scale === 'index' ? index100(points.map(p => p[1])) : points.map(p => p[1]);
      return {
        key: field,
        name: keyLabel('sub', field, lang),
        color: `var(--series-${i + 1})`,
        points: points.map(([time], k): [number, number] => [time, values[k]!]),
      };
    })
    : [];

  const title = mode === 'time' ? t.lab.overTime : cross ? `${dimensionName(a, lang)} × ${dimensionName(cross, lang)}` : dimensionName(a, lang);
  const kinds = mode === 'time' ? ['proven' as const] : trustOf(a, cross);

  return (
    <div className={cx(styles.grid, styles.gridLab)}>
      <aside className={cx(styles.card, styles.panel)}>
        <div className={styles.seg} role="group">
          <button type="button" aria-pressed={mode === 'breakdown'} onClick={() => setMode('breakdown')}>{t.lab.breakdown}</button>
          <button type="button" aria-pressed={mode === 'time'} onClick={() => setMode('time')}>{t.lab.overTime}</button>
        </div>
        {mode === 'breakdown' ? (
          <>
            <label className={styles.panelField}>
              <span>{t.lab.breakdown}</span>
              <select className={styles.select} value={a} onChange={e => selectDim(e.target.value, setA)}>
                {DIMENSIONS.map(d => <option key={d} value={d}>{dimensionName(d, lang)}</option>)}
              </select>
            </label>
            <label className={styles.panelField}>
              <span>{t.lab.crossWith}</span>
              <select className={styles.select} value={cross ?? ''} onChange={e => setB(e.target.value ? e.target.value as Dimension : null)}>
                <option value="">-</option>
                {options.map(d => <option key={d} value={d}>{dimensionName(d, lang)}</option>)}
              </select>
            </label>
            {cross && (
              <div className={styles.panelField}>
                <span>{t.lab.readAs}</span>
                <div className={styles.seg} role="group">
                  <button type="button" aria-pressed={readAs === 'total'} onClick={() => setReadAs('total')}>{t.lab.total}</button>
                  <button type="button" aria-pressed={readAs === 'row'} onClick={() => setReadAs('row')}>{t.lab.rowShare}</button>
                </div>
              </div>
            )}
            <div className={styles.panelField}>
              <div className={styles.seg} role="group">
                <button type="button" aria-pressed={view === 'chart'} onClick={() => setView('chart')}>{t.lab.chart}</button>
                <button type="button" aria-pressed={view === 'table'} onClick={() => setView('table')}>{t.lab.table}</button>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={styles.chips}>
              {series.map((field, i) => (
                <span key={field} className={styles.chip}>
                  <i className={styles.dot} style={{ background: `var(--series-${i + 1})` }} />
                  {keyLabel('sub', field, lang)}
                  <button type="button" aria-label={`× ${keyLabel('sub', field, lang)}`} onClick={() => setSeries(s => s.filter(f => f !== field))}>×</button>
                </span>
              ))}
            </div>
            {series.length < MAX_SERIES && (
              <select className={styles.select} value="" aria-label={t.shareSubcategory} onChange={e => e.target.value && setSeries(s => addSeries(s, e.target.value))}>
                <option value="">+ {t.shareSubcategory}</option>
                {CATEGORIES.map(c => (
                  <optgroup key={c} label={CATEGORY_LABELS[lang][c]}>
                    {SUBCATEGORIES[c].filter(s => !series.includes(subcategoryField(s))).map(s => (
                      <option key={s} value={subcategoryField(s)}>{SUBCATEGORY_LABELS[lang][s]}</option>
                    ))}
                  </optgroup>
                ))}
              </select>
            )}
            <div className={styles.seg} role="group">
              <button type="button" aria-pressed={scale === 'units'} onClick={() => setScale('units')}>{t.lab.stats.units}</button>
              <button type="button" aria-pressed={scale === 'index'} onClick={() => setScale('index')}>{t.lab.index100}</button>
            </div>
            <Info kind="units" lang={lang} />
          </>
        )}
      </aside>

      <section className={styles.card}>
        <div className={styles.cardHead}><h2 className={styles.cardTitle}>{title}</h2></div>
        <div className={styles.honesty}>
          <Badge kind={mode === 'time' ? 'exact' : exactness(source)} lang={lang} />
          {kinds.map(k => <Badge key={k} kind={k} lang={lang} />)}
          <span>{t.marketCurrentName[lab.range]}{lab.category && ` · ${CATEGORY_LABELS[lang][lab.category]}`}</span>
          {/* Qué se cuenta: unidades o señales, según el dato (ver metricOf). */}
          <span>{mode === 'time' ? t.lab.stats.units : unitLabel}<Info kind={mode === 'time' ? 'units' : metric} lang={lang} /></span>
        </div>
        {!data ? <p className={styles.empty}>{t.marketLoading}</p> : mode === 'breakdown' ? body : (
          timeSeries.length === 0 ? (
            <p className={styles.empty}>{data.counters ? '' : t.marketUnavailable}</p>
          ) : (
            <>
              <div className={styles.legend}>
                {timeSeries.map(s => <span key={s.key}><i style={{ background: s.color }} />{s.name}</span>)}
              </div>
              <CompareChart series={timeSeries} range={lab.range} locale={t.locale} label={title} stale={stale} />
              {/* Las series cuentan también la carga de demo del periodo: se avisa, como en Pulso. */}
              {Number(data.demo?.current ?? 0) > 0 && (
                <div className={styles.heroNote}>{t.marketDemoIncluded(new Intl.NumberFormat(t.locale).format(Number(data.demo.current)))}</div>
              )}
            </>
          )
        )}
        <Source lang={lang} fields={mode === 'time' ? ['signals*'] : fields} />
      </section>
    </div>
  );
}

function transpose(m: Matrix): Matrix {
  return { rows: m.cols, cols: m.rows, cells: m.cols.map((_, j) => m.rows.map((__, i) => m.cells[i]?.[j] ?? null)) };
}

function Heat({ lang, matrix, readAs, plain, unitLabel, stale }: {
  lang: Lang; matrix: Matrix; readAs: 'total' | 'row'; plain: boolean; unitLabel: string; stale: boolean;
}) {
  const t = T[lang];
  return (
    <>
      <HeatTable
        rows={matrix.rows} cols={matrix.cols} colsShort={matrix.colsShort} cells={matrix.cells}
        readAs={readAs} plain={plain} locale={t.locale} unitLabel={unitLabel} stale={stale}
      />
      {!plain && (
        <div className={styles.scale} aria-hidden="true">
          <span>0</span>
          {[1, 2, 3, 4, 5, 6].map(k => <i key={k} style={{ background: `var(--seq-${k})` }} />)}
        </div>
      )}
    </>
  );
}

/** El resultado de una sola dimensión como tabla: valor, cuota, anterior y variación. */
function ResultTable({ lang, name, unitLabel, metric, rows, compare, previousLabel }: {
  lang: Lang; name: string; unitLabel: string; metric: 'units' | 'signals'; rows: readonly BarRow[]; compare: boolean; previousLabel?: string;
}) {
  const t = T[lang];
  // Redondeadas: las cifras por día de compra llevan decimales (una compra sin fecha suma 1/7 a cada día de su semana).
  const number = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1 });
  const total = visibleTotal(rows);
  return (
    <div className={styles.tableWrap}>
      <table className={styles.table}>
        <thead>
          <tr>
            <th>{name}</th>
            <th>{unitLabel}<Info kind={metric} lang={lang} /></th>
            <th>%</th>
            {compare && <th>{previousLabel}</th>}
            {compare && <th>{t.marketPeriod}</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.key}>
              <td>{r.label}{r.sub && <span className={styles.faint}> {r.sub}</span>}</td>
              <td>{r.value === null ? '·' : number.format(r.value)}</td>
              <td>{r.value === null ? '·' : percent.format(r.value / total)}</td>
              {compare && <td>{r.previous === null ? '·' : number.format(r.previous)}</td>}
              {compare && <td><Change change={r.change} locale={t.locale} /></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
