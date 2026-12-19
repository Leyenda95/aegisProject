import type { PointerEvent } from 'react';
import type { Lang, PurchaseDates } from '../../api.ts';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { isFinger, press, slides, useSmall } from '../../hooks/useSmall.ts';
import { useWidth } from '../../hooks/useWidth.ts';
import { T } from '../../i18n.ts';
import { CELLS_SPREAD, enterDelay } from '../../marketCharts.ts';
import { calendarSeries, mondayIndex, quantileLevels } from '../../periodFigures.ts';
import { Tip, useTip } from './Tip.tsx';
import styles from './Lab.module.css';

const GAP = 2;
const LEFT = 22;
const TOP = 18;
const DAY_MS = 86_400_000;
// Por debajo de este ancho, celdas más pequeñas para que quepan más semanas.
const NARROW = 480;
// En un móvil, las semanas de tres meses a todo el ancho: celdas más grandes. Un año no cabe y sigue con las pequeñas.
const SMALL_WEEKS = 14;
// De menos a más.
const LEVELS = [styles.cal1, styles.cal2, styles.cal3, styles.cal4, styles.cal5];

/**
 * Calendario de unidades por fecha de compra (unitsByDay): una columna por
 * semana, de lunes a domingo, con tantas semanas como quepan, todas con su dato
 * real. Solo el periodo elegido va a todo color; el resto de días (el periodo
 * anterior y, con `background`, los más antiguos) salen atenuados. El color va
 * en cinco pasos, por cuantiles de los días del periodo: las cifras van muy
 * juntas y en proporción al mejor día casi no se distinguían.
 */
export default function CalendarHeat({ lang, dates, background = null, stale = false }: { lang: Lang; dates: PurchaseDates; background?: PurchaseDates | null; stale?: boolean }) {
  const t = T[lang];
  // Redondeadas: las cifras por día de compra llevan decimales (una compra sin fecha suma 1/7 a cada día de su semana).
  const number = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0, useGrouping: true });
  const long = new Intl.DateTimeFormat(t.locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const month = new Intl.DateTimeFormat(t.locale, { month: 'short', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat(t.locale, { weekday: 'narrow', timeZone: 'UTC' });
  const [box, width] = useWidth<HTMLDivElement>();
  const { shown, bind, show } = useTip();
  const small = useSmall();
  const entering = useEntrance();

  // Todos los días de que hay dato: el periodo elegido, el anterior y la serie larga.
  const { first, values } = calendarSeries(dates, background);
  const today = dates.current.lastDay;
  const large = small && today - dates.current.firstDay <= (SMALL_WEEKS - 1) * 7;
  const pitch = large ? Math.max(14, Math.min(24, Math.floor((width - LEFT) / SMALL_WEEKS))) : width < NARROW ? 14 : 20;
  const cell = pitch - GAP;
  const weeks = Math.max(4, Math.min(53, Math.floor((width - LEFT) / pitch)));
  // Empieza en el lunes de la primera semana que cabe.
  const gridStart = today - mondayIndex(today) - (weeks - 1) * 7;
  const start = Math.max(first, gridStart);
  const cells: { day: number; value: number; out: boolean; col: number; row: number }[] = [];
  for (let day = start; day <= today; day++) {
    const i = day - first;
    const col = Math.floor((day - gridStart) / 7);
    cells.push({ day, value: values[i] ?? 0, out: day < dates.current.firstDay, col, row: mondayIndex(day) });
  }
  const dateOf = (day: number) => day * DAY_MS;
  const w = LEFT + weeks * pitch;
  const h = TOP + 7 * pitch;
  // Los pasos salen de los días del periodo que se ven; los de fuera usan los mismos.
  const levels = quantileLevels(cells.map(c => c.value), LEVELS.length, cells.filter(c => !c.out).map(c => c.value));
  const tipOf = (c: { day: number; value: number }) => ({ title: long.format(dateOf(c.day)), rows: [{ value: number.format(c.value), label: t.lab.stats.units }] });
  // Con el dedo se arrastra de un día a otro, aunque el toque sea del primero.
  const drag = (e: PointerEvent<SVGSVGElement>) => {
    if (!isFinger(e)) return;
    const r = e.currentTarget.getBoundingClientRect();
    const col = Math.floor((e.clientX - r.left - LEFT) / pitch);
    const row = Math.floor((e.clientY - r.top - TOP) / pitch);
    const c = cells.find(x => x.col === col && x.row === row);
    if (c) show(tipOf(c), e.clientX, e.clientY, true);
  };

  return (
    <div ref={box} className={cx(styles.cal, stale && styles.stale)}>
      {width > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t.lab.charts.calendar} onPointerDown={press} onPointerMove={e => { if (slides(e)) drag(e); }} onPointerUp={drag}>
          {[0, 2, 4, 6].map(row => (
            // Una fecha cualquiera de ese día de la semana (el 5-1-1970 fue lunes).
            <text key={row} className={styles.tick} x="0" y={TOP + row * pitch + pitch / 2 + 3}>{weekday.format(dateOf(4 + row))}</text>
          ))}
          <g className={cx(entering && styles.enter)}>{cells.map((c, i) => {
            const x = LEFT + c.col * pitch;
            const y = TOP + c.row * pitch;
            const date = new Date(dateOf(c.day));
            const animationDelay = enterDelay(c.col / weeks, CELLS_SPREAD);
            return (
              <g key={c.day}>
                {c.row === 0 && date.getUTCDate() <= 7 && <text className={styles.tick} x={x} y="10">{month.format(date)}</text>}
                <rect
                  x={x} y={y} width={cell} height={cell} rx="2" style={{ animationDelay }}
                  className={cx(LEVELS[levels[i] - 1] ?? styles.calZero, c.out && styles.calOut)}
                  {...bind(tipOf(c))}
                />
                {levels[i] === 0 && !c.out && <path className={styles.calDash} style={{ animationDelay }} d={`M${x + cell / 2 - 3} ${y + cell / 2}h6`} />}
              </g>
            );
          })}</g>
        </svg>
      )}
      <div className={styles.calLegend} aria-hidden="true">
        {t.lab.charts.less}
        <svg width={LEVELS.length * 13 - 2} height="11">
          {LEVELS.map((level, i) => <rect key={level} className={level} x={i * 13} width="11" height="11" rx="2" />)}
        </svg>
        {t.lab.charts.more}
      </div>
      <Tip shown={shown} />
    </div>
  );
}
