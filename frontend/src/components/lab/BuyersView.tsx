import type { ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AGE_FIELDS, AMOUNT_FIELDS, AVG_FIELDS, CATEGORY_STATE_KEY, WEEKDAY_FIELDS, getCrosses, type AegisState, type CrossTable, type History, type Lang, type TimeRange } from '../../api.ts';
import { RequestError } from '../../backendError.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import type { LabState } from '../../lab.ts';
import { calendarMax, calendarSeries, datesForCategory, weekdayUnits } from '../../periodFigures.ts';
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
  // Redondeadas: las cifras por día de compra llevan decimales (una compra sin fecha suma 1/7 a cada día de su semana).
  const number = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0 });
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
  // Con una categoría elegida, las fechas de compra son solo las suyas (van
  // por subcategoría): el día de la semana sale de ellas, en unidades. Sin
  // categoría, el contador buys* (señales). En los dos, por día de compra:
  // lo que no compartió la fecha, repartido por la semana en que se publicó.
  const dates = data.dates && lab.category ? datesForCategory(data.dates, lab.category) : data.dates ?? null;
  const longDates = labData.long?.dates ?? null;
  const background = longDates && lab.category ? datesForCategory(longDates, lab.category) : longDates;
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
        {/* Como en la maqueta: los días de la semana a la izquierda y el calendario a la derecha. */}
        <div className={styles.whenSplit}>
          <div>
            {byWeekday ? (
              <BarList rows={byWeekday} locale={t.locale} compare={lab.compare} stale={stale} previousLabel={t.marketPreviousName[lab.range]} />
            ) : bars(WEEKDAY_FIELDS, t.weekdays, WEEK_ORDER)}
          </div>
          {dates && (
            <div>
              <div className={styles.heroNote}>
                <b>{number.format(total)}</b> {t.marketCurrentName[lab.range]}
                {lab.compare && datesChange !== null && <> · <Change change={datesChange} locale={t.locale} /> {t.marketVsPrevious[lab.range]}</>}
              </div>
              <CalendarHeat lang={lang} dates={dates} background={background} stale={stale} />
              <div className={styles.scale} aria-hidden="true">
                <span>0</span>
                {[1, 2, 3, 5, 6].map(k => <i key={k} style={{ background: `var(--seq-${k})` }} />)}
                <span>{number.format(calendarMax(calendarSeries(dates, background)))}</span>
              </div>
            </div>
          )}
        </div>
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
    // Al cambiar de periodo se queda el reparto anterior, atenuado, hasta
    // que llega el nuevo: si no, la tarjeta desaparece y salta la rejilla.
    placeholderData: keepPreviousData,
    // 503: el backend aún carga el historial (tras arrancar tarda); se
    // vuelve a pedir en vez de dejar «no disponible» hasta el minuto siguiente.
    retry: (failures, error) => error instanceof RequestError && error.status === 503 && failures < 30,
    retryDelay: 5_000,
  });
}

/** Las barras de un reparto de /crosses en el orden de sus tramos; una celda oculta (o que falta) va como null. */
export function crossBandRows(table: CrossTable, labels: readonly string[]): BarRow[] {
  return table.rows.map((key, i) => ({
    key, label: labels[Number(key)] ?? key, value: table.cells[i]?.[0] ?? null, previous: null, change: null,
  }));
}

/**
 * Las filas de «Qué comparte quien compra»: cuántas señales llevan cada dato
 * y su parte del total (null si viene oculto). Sin total (oculto o cero) no
 * hay nada que repartir: null, y la tarjeta no se pinta.
 */
export function sharingRows(table: CrossTable, labels: { category: string; date: string; amount: string; age: string; avg: string }): { label: string; count: number | null; share: number | null }[] | null {
  const total = table.signals;
  if (total === null || !(total > 0) || !table.sharing) return null;
  const sharing = table.sharing;
  const rows: [string, number | null][] = [
    [labels.category, total],
    [labels.date, sharing.weekday ?? null],
    [labels.amount, sharing.amount ?? null],
    [labels.age, sharing.age ?? null],
    [labels.avg, sharing.avg ?? null],
  ];
  return rows.map(([label, count]) => ({ label, count, share: count === null ? null : Math.min(1, count / total) }));
}

function CrossBands({ lang, range, family, category, labels }: {
  lang: Lang; range: TimeRange; family: 'amount' | 'age' | 'avg'; category: string; labels: readonly string[];
}) {
  const t = T[lang];
  const cross = useCross(range, family, category);
  const table = cross.data;
  if (!table) return <p className={styles.empty}>{cross.isError ? t.marketUnavailable : t.marketLoading}</p>;
  return (
    <BarList
      rows={crossBandRows(table, labels)} locale={t.locale} compare={false} stale={cross.isPlaceholderData}
      unitLabel={table.unit === 'units' ? t.lab.stats.units : t.lab.stats.signals}
    />
  );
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
  const rows = table ? sharingRows(table, { category: t.shareCategory, date: t.shareDate, amount: t.shareAmount, age: t.marketAge, avg: t.shareAvgTicket }) : null;
  if (!rows) return null;
  return (
    <section className={cx(styles.card, cross.isPlaceholderData && styles.stale)}>
      <div className={styles.cardHead}>
        <h3 className={styles.cardTitle}>{t.lab.sharing}</h3>
        <Badge kind="perSignal" lang={lang} />
      </div>
      <p className={styles.cardSub}>{t.lab.sharingHint}</p>
      <div className={styles.meters}>
        {rows.map(({ label, share }) => (
          <div key={label} className={styles.meterRow}>
            <span>{label}</span>
            <span className={styles.meter}><i style={{ width: `${(share ?? 0) * 100}%` }} /></span>
            <span className={styles.barValue}>{share === null ? '·' : percent.format(share)}</span>
          </div>
        ))}
      </div>
      <Source lang={lang} fields={['usedReceipts', 'tickets*', 'buys*', 'age*', 'avg*']} />
    </section>
  );
}
