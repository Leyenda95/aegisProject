import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AGE_FIELDS, AMOUNT_FIELDS, AVG_FIELDS, CATEGORY_STATE_KEY, WEEKDAY_FIELDS, getCrosses, type AegisState, type History, type Lang, type TimeRange } from '../../api.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import type { LabState } from '../../lab.ts';
import { datesForCategory, weekdayUnits } from '../../periodFigures.ts';
import { counterChange } from '../../sectors.ts';
import BarList, { type BarRow } from './BarList.tsx';
import CalendarHeat from './CalendarHeat.tsx';
import { Badge, Change, Source, type Trust } from './parts.tsx';
import type { LabData } from './useLabData.ts';
import styles from './Lab.module.css';

// De lunes a domingo; el número es la posición en WEEKDAY_FIELDS (0 domingo, como el contrato).
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

/** Las barras de una familia de lo compartido, en el orden de sus tramos. */
export function bandRows(data: History, fields: readonly (keyof AegisState)[], labels: readonly string[], order?: readonly number[]): BarRow[] {
  const idx = order ?? fields.map((_, i) => i);
  return idx.map(i => {
    const field = fields[i];
    const previous = data.totals.previous ? Number(data.totals.previous[field] ?? 0) : null;
    return { key: String(field), label: labels[i], value: Number(data.totals.current[field] ?? 0), previous, change: counterChange(data, field) };
  });
}

function Block({ lang, title, trust, extra, fields, wide = false, children }: {
  lang: Lang; title: string; trust: Trust; extra?: Trust; fields: string[]; wide?: boolean; children: ReactNode;
}) {
  return (
    <section className={cx(styles.card, wide && styles.span2)}>
      <div className={styles.cardHead}>
        <h3 className={styles.cardTitle}>{title}</h3>
        {extra && <Badge kind={extra} lang={lang} />}
        <Badge kind={trust} lang={lang} />
      </div>
      {children}
      <Source lang={lang} fields={fields} />
    </section>
  );
}

/**
 * Quién compra: lo que comparten los clientes además de los productos en el
 * periodo elegido, siempre diciendo si lo prueba el recibo (importe, día) o
 * lo declara el cliente (edad, ticket medio). Se cuentan señales, salvo las
 * fechas de compra, que van en unidades.
 */
export default function BuyersView({ lang, lab, data: labData }: { lang: Lang; lab: LabState; data: LabData }) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  const { data, stale } = labData;
  if (!data) return <section className={styles.card}><p className={styles.empty}>{t.marketLoading}</p></section>;
  const categoryField = lab.category ? CATEGORY_STATE_KEY[lab.category] : null;
  // Con una categoría elegida, importe, edad y ticket medio dejan de ser un
  // contador: son las señales que llevan algo de ella, contadas una a una.
  const bandOf = (family: 'amount' | 'age' | 'avg', fields: readonly (keyof AegisState)[], labels: readonly string[]) => (categoryField
    ? <CrossBands lang={lang} range={lab.range} family={family} category={categoryField} labels={labels} />
    : bars(fields, labels));
  const bars = (fields: readonly (keyof AegisState)[], labels: readonly string[], order?: readonly number[]) => (
    <BarList
      rows={bandRows(data, fields, labels, order)} locale={t.locale} compare={lab.compare} stale={stale}
      previousLabel={t.marketPreviousName[lab.range]}
    />
  );
  // Con una categoría elegida, las fechas de compra son solo las suyas
  // (unitsByDay va por subcategoría): el día de la semana sale de ellas, en
  // unidades y exacto en cadena. Sin categoría, el contador buys* (señales).
  const dates = data.dates && lab.category ? datesForCategory(data.dates, lab.category) : data.dates ?? null;
  const total = dates ? dates.current.daily.reduce((a, b) => a + b, 0) : 0;
  const before = dates ? dates.previous.daily.reduce((a, b) => a + b, 0) : 0;
  const datesChange = before > 0 ? (total - before) / before : null;
  const byWeekday = lab.category && dates ? (() => {
    const now = weekdayUnits(dates.current.firstDay, dates.current.daily);
    const prev = weekdayUnits(dates.previous.firstDay, dates.previous.daily);
    // weekdayUnits va de lunes a domingo; t.weekdays, de domingo a sábado.
    return now.map((value, i): BarRow => {
      const previous = prev[i];
      return { key: String(i), label: t.weekdays[(i + 1) % 7], value, previous, change: previous > 0 ? (value - previous) / previous : null };
    });
  })() : null;
  return (
    <div className={cx(styles.grid, styles.grid2)}>
      <Sharing lang={lang} range={lab.range} category={categoryField} />
      <Block lang={lang} title={t.marketSpend} trust="proven" extra={categoryField ? 'perSignal' : undefined} fields={['tickets*']}>
        {bandOf('amount', AMOUNT_FIELDS, t.amountBands)}
      </Block>
      <Block lang={lang} title={t.marketWhen} trust="proven" extra={byWeekday ? 'exact' : undefined} fields={byWeekday ? ['unitsByDay'] : ['buys*', 'unitsByDay']} wide>
        {byWeekday ? (
          <BarList rows={byWeekday} locale={t.locale} compare={lab.compare} stale={stale} previousLabel={t.marketPreviousName[lab.range]} />
        ) : bars(WEEKDAY_FIELDS, t.weekdays, WEEK_ORDER)}
        {dates && (
          <>
            <div className={styles.heroNote}>
              <b>{number.format(total)}</b> {t.marketCurrentName[lab.range]}
              {lab.compare && datesChange !== null && <> · <Change change={datesChange} locale={t.locale} /> {t.marketVsPrevious[lab.range]}</>}
            </div>
            <CalendarHeat lang={lang} dates={dates} />
            <div className={styles.scale} aria-hidden="true">
              <span>0</span>
              {[1, 2, 3, 5, 6].map(k => <i key={k} style={{ background: `var(--seq-${k})` }} />)}
              <span>{number.format(Math.max(0, ...dates.current.daily, ...dates.previous.daily))}</span>
            </div>
          </>
        )}
      </Block>
      <Block lang={lang} title={t.marketAge} trust="declared" extra={categoryField ? 'perSignal' : undefined} fields={['age*']}>
        {bandOf('age', AGE_FIELDS, t.ageBands)}
      </Block>
      <Block lang={lang} title={t.marketAvgTicket} trust="declared" extra={categoryField ? 'perSignal' : undefined} fields={['avg*']}>
        {bandOf('avg', AVG_FIELDS, t.amountBands)}
      </Block>
    </div>
  );
}

/** Un reparto contado señal a señal (GET /crosses): de las señales con algo de la categoría, cuántas en cada tramo. */
function useCross(range: TimeRange, a: string, category: string | null) {
  return useQuery({
    queryKey: ['crosses', range, a, null, category],
    queryFn: () => getCrosses(range, a, null, category),
    refetchInterval: 60_000,
    retry: false,
  });
}

function CrossBands({ lang, range, family, category, labels }: {
  lang: Lang; range: TimeRange; family: 'amount' | 'age' | 'avg'; category: string; labels: readonly string[];
}) {
  const t = T[lang];
  const cross = useCross(range, family, category);
  const table = cross.data;
  if (!table) return <p className={styles.empty}>{cross.isError ? t.marketUnavailable : t.marketLoading}</p>;
  const rows: BarRow[] = table.rows.map((key, i) => ({
    key, label: labels[Number(key)] ?? key, value: table.cells[i]?.[0] ?? null, previous: null, change: null,
  }));
  return <BarList rows={rows} locale={t.locale} compare={false} unitLabel={table.unit === 'units' ? t.lab.stats.units : t.lab.stats.signals} />;
}

/**
 * Qué comparte quien compra: de cada 100 señales del periodo, cuántas llevan
 * cada dato (categoría y subcategoría van siempre). Contado señal a señal;
 * no se pinta con menos señales del mínimo.
 */
function Sharing({ lang, range, category }: { lang: Lang; range: TimeRange; category: string | null }) {
  const t = T[lang];
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 0 });
  const cross = useCross(range, 'cat', category);
  const table = cross.data;
  if (!table || table.signals === null || !table.sharing) return null;
  const total = table.signals;
  const rows: [string, number | null][] = [
    [t.shareCategory, total],
    [t.shareDate, table.sharing.weekday],
    [t.shareAmount, table.sharing.amount],
    [t.marketAge, table.sharing.age],
    [t.shareAvgTicket, table.sharing.avg],
  ];
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h3 className={styles.cardTitle}>{t.lab.sharing}</h3>
        <Badge kind="perSignal" lang={lang} />
      </div>
      <p className={styles.cardSub}>{t.lab.sharingHint}</p>
      <div className={styles.meters}>
        {rows.map(([label, n]) => (
          <div key={label} className={styles.meterRow}>
            <span>{label}</span>
            <span className={styles.meter}><i style={{ width: `${n === null ? 0 : (n / total) * 100}%` }} /></span>
            <span className={styles.barValue}>{n === null ? '·' : percent.format(n / total)}</span>
          </div>
        ))}
      </div>
      <Source lang={lang} fields={['usedReceipts', 'tickets*', 'buys*', 'age*', 'avg*']} />
    </section>
  );
}
