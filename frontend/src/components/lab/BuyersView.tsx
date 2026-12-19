import { useEffect, useLayoutEffect, useRef, type CSSProperties } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AGE_FIELDS, AMOUNT_FIELDS, AVG_FIELDS, CATEGORY_STATE_KEY, WEEKDAY_FIELDS, getCrosses, type AegisState, type CrossTable, type History, type Lang, type TimeRange } from '../../api.ts';
import { RequestError } from '../../backendError.ts';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { T } from '../../i18n.ts';
import type { LabState } from '../../lab.ts';
import { BARS_SPREAD, enterDelay } from '../../marketCharts.ts';
import { datesForCategory, weekdayUnits } from '../../periodFigures.ts';
import { counterChange } from '../../sectors.ts';
import { visibleTotal, type BarRow } from './BarList.tsx';
import CalendarHeat from './CalendarHeat.tsx';
import { Change, Panel } from './parts.tsx';
import { Tip, useTip } from './Tip.tsx';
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

/**
 * Las filas de una familia: nombre del tramo, su barra (con una marca en el
 * periodo anterior), qué parte es del total y cuánto ha cambiado. El número de
 * señales va en el cuadro de valores.
 */
function Bands({ rows, name, color, unit, compare, lang, range, stale }: {
  rows: readonly BarRow[]; name: string; color: string; unit: string; compare: boolean;
  lang: Lang; range: TimeRange; stale?: boolean;
}) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0, useGrouping: true });
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 0 });
  const { shown, bind } = useTip();
  const entering = useEntrance();
  const total = visibleTotal(rows);
  const compared = compare && rows.some(r => r.previous !== null);
  const max = Math.max(1, ...rows.map(r => Math.max(r.value ?? 0, compared ? r.previous ?? 0 : 0)));
  // Al salir o entrar la columna de la variación cambia el sitio de las barras: se estira o encoge poco a poco.
  const body = useRef<HTMLTableSectionElement>(null);
  const before = useRef({ compared, column: 0 });
  useLayoutEffect(() => {
    const column = body.current!.querySelector<HTMLElement>('td:nth-child(3)')?.offsetWidth ?? before.current.column;
    if (before.current.compared !== compared) {
      for (const m of body.current!.querySelectorAll<HTMLElement>(`.${styles.mix}`)) {
        // Desde donde esté, también si la anterior va a medias.
        const from = parseFloat(getComputedStyle(m).marginRight) + (compared ? -column : column);
        m.getAnimations().forEach(a => a.cancel());
        m.animate([{ marginRight: `${from}px` }, { marginRight: 0 }], { duration: 950, easing: 'cubic-bezier(0.45, 0, 0.35, 1)' });
      }
    }
    before.current = { compared, column };
  });
  return (
    <>
      <table className={cx(styles.rows, styles.bands, stale && styles.stale)} style={{ '--band': color } as CSSProperties}>
        <thead>
          <tr><th scope="col">{name}</th><th scope="col">{t.lab.charts.share}</th>{compared && <th scope="col">{t.lab.change}</th>}</tr>
        </thead>
        <tbody ref={body} className={cx(entering && styles.enter)}>
          {rows.map((row, i) => {
            const animationDelay = enterDelay(i / rows.length, BARS_SPREAD);
            return (
              <tr
                key={i} tabIndex={0}
                {...bind({
                  title: row.label,
                  rows: row.value === null ? [{ value: '< 5', label: unit }] : [
                    { value: number.format(row.value), label: unit, color },
                    { value: percent.format(row.value / total), label: t.lab.charts.share },
                    ...(compared && row.previous !== null ? [{ value: number.format(row.previous), label: t.marketPreviousName[range] }] : []),
                  ],
                })}
              >
                <td>{row.label}</td>
                <td>
                  <span className={styles.mix}>
                    <span>
                      <i style={{ width: `${((row.value ?? 0) / max) * 100}%`, animationDelay }} />
                      {/* Sin periodo anterior se apaga en la punta de la barra. */}
                      <u style={{ left: `${((row.previous ?? row.value ?? 0) / max) * 100}%`, opacity: compared && row.previous !== null ? undefined : 0, animationDelay }} />
                    </span>
                    <b>{row.value === null ? '·' : percent.format(row.value / total)}</b>
                  </span>
                </td>
                {compared && <td><Change change={row.change} locale={t.locale} /></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      <Tip shown={shown} />
    </>
  );
}

/**
 * Quién compra: lo que comparten los clientes además de los productos en el
 * periodo (importe y fecha, probados desde el recibo; edad, declarada; y
 * ticket medio, calculado en el móvil con sus recibos). Se cuentan señales,
 * salvo las fechas de compra, que van en unidades.
 */
export default function BuyersView({ lang, lab, data: labData }: { lang: Lang; lab: LabState; data: LabData }) {
  const t = T[lang];
  const { data, stale } = labData;
  if (!data) return <section className={styles.card}><p className={styles.empty}>{t.marketLoading}</p></section>;
  const categoryField = lab.category ? CATEGORY_STATE_KEY[lab.category] : null;
  const common = { lang, range: lab.range, compare: lab.compare };
  // Con una categoría elegida, importe, edad y ticket medio dejan de ser un
  // contador: son las señales que llevan algo de ella, contadas una a una.
  const bandOf = (family: 'amount' | 'age' | 'avg', fields: readonly (keyof AegisState)[], names: readonly string[], color: string, name: string) => (
    // Siempre el mismo componente, para que las barras pasen de un caso a otro.
    <CrossBands {...common} family={family} category={categoryField} all={bandRows(data, fields, names)} allStale={stale} names={names} color={color} name={name} />
  );
  // Con una categoría elegida, las fechas de compra son solo las suyas (van
  // por subcategoría): el día de la semana sale de ellas, en unidades. Sin
  // categoría, el contador buys* (señales). En los dos, por día de compra:
  // lo que no compartió la fecha, repartido por la semana en que se publicó.
  const dates = data.dates && lab.category ? datesForCategory(data.dates, lab.category) : data.dates ?? null;
  const longDates = labData.long?.dates ?? null;
  const background = longDates && lab.category ? datesForCategory(longDates, lab.category) : longDates;
  const byWeekday = lab.category && dates ? (() => {
    const now = weekdayUnits(dates.current.firstDay, dates.current.daily);
    const prev = weekdayUnits(dates.previous.firstDay, dates.previous.daily);
    // weekdayUnits va de lunes a domingo; t.weekdays, de domingo a sábado.
    return now.map((value, i): BarRow => {
      const previous = prev[i];
      return { key: String(i), label: t.weekdays[(i + 1) % 7], value, previous, change: previous > 0 ? (value - previous) / previous : null };
    });
  })() : null;
  // La marca del periodo anterior; un reparto de /crosses no lo trae.
  const before = <span className={styles.bandKey}>{t.marketPreviousName[lab.range]}</span>;
  const bandKey = lab.compare && !categoryField && data.totals.previous && before;
  return (
    <div className={styles.grid12}>
      <Panel title={t.marketSpend} hint={t.lab.charts.inEuros} extra={bandKey} span={6}>
        {bandOf('amount', AMOUNT_FIELDS, t.amountBands, 'var(--accent)', t.lab.charts.amount)}
      </Panel>
      <Panel title={t.marketAvgTicket} hint={t.lab.charts.inEuros} extra={bandKey} span={6}>
        {bandOf('avg', AVG_FIELDS, t.amountBands, 'var(--sector-electronics)', t.shareAvgTicket)}
      </Panel>
      <Panel title={t.marketAge} extra={bandKey} span={6}>
        {bandOf('age', AGE_FIELDS, t.ageBands, 'var(--sector-home)', t.lab.charts.age)}
      </Panel>
      <Panel title={t.lab.charts.weekday} extra={byWeekday && lab.compare ? before : bandKey} span={6}>
        <Bands
          {...common} rows={byWeekday ?? bandRows(data, WEEKDAY_FIELDS, t.weekdays, WEEK_ORDER)}
          color="var(--sector-sports)" name={t.lab.charts.day} unit={byWeekday ? t.lab.stats.units : t.lab.stats.signals} stale={stale}
        />
      </Panel>
      {dates && (
        <Panel title={t.lab.charts.calendar} hint={t.lab.charts.calendarHint} span={7}>
          <CalendarHeat lang={lang} dates={dates} background={background} stale={stale} />
        </Panel>
      )}
      <Sharing lang={lang} range={lab.range} category={categoryField} />
    </div>
  );
}

/** Un reparto contado señal a señal (GET /crosses): de las señales con algo de la categoría, cuántas en cada tramo. */
function useCross(range: TimeRange, a: string, category: string | null, enabled = true) {
  return useQuery({
    queryKey: ['crosses', range, a, null, category],
    queryFn: () => getCrosses(range, a, null, category),
    enabled,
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

/**
 * Una familia de lo compartido: sin categoría, las filas `all` (los
 * contadores); con ella, su reparto. Mientras llega se quedan las barras que
 * había, atenuadas.
 */
function CrossBands({ lang, range, compare, family, category, all, allStale, names, color, name }: {
  lang: Lang; range: TimeRange; compare: boolean; family: 'amount' | 'age' | 'avg'; category: string | null;
  all: readonly BarRow[]; allStale: boolean;
  names: readonly string[]; color: string; name: string;
}) {
  const t = T[lang];
  const cross = useCross(range, family, category, category !== null);
  const table = cross.data;
  const now = category === null ? { rows: all, unit: t.lab.stats.signals, stale: allStale } : table && {
    rows: crossBandRows(table, names), unit: table.unit === 'units' ? t.lab.stats.units : t.lab.stats.signals, stale: cross.isPlaceholderData,
  };
  const last = useRef(now);
  useEffect(() => { if (now) last.current = now; });
  const shown = now ?? (cross.isError || !last.current ? null : { ...last.current, stale: true });
  if (!shown) return <p className={styles.empty}>{cross.isError ? t.marketUnavailable : t.marketLoading}</p>;
  return (
    <Bands
      lang={lang} range={range} compare={compare} rows={shown.rows} color={color} name={name}
      unit={shown.unit} stale={shown.stale}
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
  const cross = useCross(range, 'cat', category);
  const table = cross.data;
  const rows = table ? sharingRows(table, { category: t.shareCategory, date: t.shareDate, amount: t.shareAmount, age: t.marketAge, avg: t.shareAvgTicket }) : null;
  const entering = useEntrance(rows !== null);
  if (!rows) return null;
  return (
    <Panel title={t.lab.sharing} hint={t.marketCurrentName[range]} span={5} className={cross.isPlaceholderData ? styles.stale : undefined}>
      <table className={cx(styles.rows, styles.rowsHalf)}>
        <thead><tr><th scope="col">{t.lab.datum}</th><th scope="col">{t.lab.outOf100}</th></tr></thead>
        <tbody className={cx(entering && styles.enter)}>
          {rows.map(({ label, share }, i) => (
            <tr key={label}>
              <td>{label}</td>
              <td>
                <span className={styles.mix}>
                  <span><i style={{ width: `${(share ?? 0) * 100}%`, animationDelay: enterDelay(i / rows.length, BARS_SPREAD) }} /></span>
                  <b>{share === null ? '·' : Math.round(share * 100)}</b>
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}
