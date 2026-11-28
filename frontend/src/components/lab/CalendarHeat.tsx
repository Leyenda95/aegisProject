import { useLayoutEffect, useRef, useState } from 'react';
import type { DatePeriod, Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import { CAL_LEFT, CAL_TOP, calendarLayout } from '../../labCharts.ts';
import { Tip, useTip } from './Tip.tsx';
import styles from './Lab.module.css';

const DAY_MS = 86_400_000;
// La rampa de un tono: nada, y cinco niveles de menos a más.
const FILL = ['var(--seq-0)', 'var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-5)', 'var(--seq-6)'];
// El texto dentro de una celda: oscuro en los tonos claros, claro en los oscuros.
const INK = ['var(--seq-ink-lo)', 'var(--seq-ink-lo)', 'var(--seq-ink-lo)', 'var(--seq-ink-3)', 'var(--seq-ink-hi)', 'var(--seq-ink-hi)'];
// Alto de la fila de nombres de los días encima de una semana o un mes.
const HEAD = 18;

/**
 * Calendario de unidades por fecha de compra (unitsByDay) de los días del
 * periodo elegido, con la forma que mejor se lee para su largo (ver
 * calendarLayout): una semana en una fila de días grandes, un mes como un
 * calendario de pared y tres meses o un año con una columna por semana. El
 * nivel de cada día va por cuantiles de lo que se ve.
 */
export default function CalendarHeat({ lang, period, stale = false }: { lang: Lang; period: DatePeriod; stale?: boolean }) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  const long = new Intl.DateTimeFormat(t.locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const month = new Intl.DateTimeFormat(t.locale, { month: 'short', timeZone: 'UTC' });
  const dayMonth = new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'short', timeZone: 'UTC' });
  const weekdayShort = new Intl.DateTimeFormat(t.locale, { weekday: 'short', timeZone: 'UTC' });
  const weekdayNarrow = new Intl.DateTimeFormat(t.locale, { weekday: 'narrow', timeZone: 'UTC' });
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const { shown, bind } = useTip();

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const layout = calendarLayout(period.firstDay, period.daily, width);
  const { cell, gap } = layout;
  const step = cell + gap;
  const dateOf = (day: number) => new Date(day * DAY_MS);
  const grid = layout.kind === 'weeks';
  const left = grid ? CAL_LEFT : 0;
  const top = grid ? CAL_TOP : HEAD;
  const w = left + layout.cols * step - gap;
  const h = top + layout.rows * step - gap;
  // Con celdas grandes caben el día y el mes; si no, solo el número del día.
  const roomy = cell >= 44;

  return (
    <div ref={box} className={cx(styles.cal, stale && styles.stale)}>
      {width > 0 && layout.cells.length > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t.marketWhen}>
          {grid && [0, 2, 4, 6].map(row => (
            // Una fecha cualquiera de ese día de la semana (el 5-1-1970 fue lunes).
            <text key={row} className={styles.tick} x="0" y={top + row * step + Math.min(cell, 12) - 2}>{weekdayNarrow.format(dateOf(4 + row))}</text>
          ))}
          {layout.kind === 'month' && Array.from({ length: 7 }, (_, col) => (
            <text key={col} className={styles.tick} x={col * step + cell / 2} y="12" textAnchor="middle">{weekdayNarrow.format(dateOf(4 + col))}</text>
          ))}
          {layout.cells.map((c, i) => {
            const x = left + c.col * step;
            const y = top + c.row * step;
            const date = dateOf(c.day);
            const first = i === 0 || date.getUTCDate() === 1;
            return (
              <g key={c.day}>
                {grid && c.row === 0 && date.getUTCDate() <= 7 && <text className={styles.tick} x={x} y="10">{month.format(date)}</text>}
                {layout.kind === 'strip' && <text className={styles.tick} x={x + cell / 2} y="12" textAnchor="middle">{weekdayShort.format(date)}</text>}
                {/* El color va en style: var() en el atributo fill no lo leen todos los navegadores. */}
                <rect
                  x={x} y={y} width={cell} height={cell} rx={grid ? 2 : 4}
                  style={{ fill: FILL[c.level] }}
                  {...bind({ title: long.format(date), rows: [{ value: number.format(c.value), label: t.lab.stats.units }] })}
                />
                {!grid && (
                  <text
                    className={styles.calDay} x={x + cell / 2} y={y + cell / 2} textAnchor="middle" dominantBaseline="central"
                    style={{ fill: INK[c.level] }} aria-hidden="true"
                  >
                    {roomy && first ? dayMonth.format(date) : date.getUTCDate()}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {width > 0 && layout.cells.length > 0 && (
        // La escala va de 0 al día más alto de lo que se ve, no de todo el historial.
        <div className={styles.scale} aria-hidden="true">
          <span>0</span>
          {[1, 2, 3, 5, 6].map(k => <i key={k} style={{ background: `var(--seq-${k})` }} />)}
          <span>{number.format(layout.max)}</span>
        </div>
      )}
      <Tip shown={shown} />
    </div>
  );
}
