import { useLayoutEffect, useRef, useState } from 'react';
import type { Lang, PurchaseDates } from '../../api.ts';
import { T } from '../../i18n.ts';
import { mondayIndex, quantileLevels } from '../../periodFigures.ts';
import { Tip, useTip } from './Tip.tsx';
import styles from './Lab.module.css';

const CELL = 12;
const GAP = 2;
const LEFT = 20;
const TOP = 16;
const DAY_MS = 86_400_000;
// La rampa de un tono: nada, y cinco niveles de menos a más.
const FILL = ['var(--seq-0)', 'var(--seq-1)', 'var(--seq-2)', 'var(--seq-3)', 'var(--seq-5)', 'var(--seq-6)'];

/**
 * Calendario de unidades por fecha de compra (unitsByDay): una columna por
 * semana, de lunes a domingo, con tantas semanas como quepan. Los días del
 * periodo anterior salen atenuados. El nivel de cada día va por cuantiles.
 */
export default function CalendarHeat({ lang, dates }: { lang: Lang; dates: PurchaseDates }) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  const long = new Intl.DateTimeFormat(t.locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
  const month = new Intl.DateTimeFormat(t.locale, { month: 'short', timeZone: 'UTC' });
  const weekday = new Intl.DateTimeFormat(t.locale, { weekday: 'narrow', timeZone: 'UTC' });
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

  // Los dos periodos seguidos: el anterior y el actual, hasta hoy.
  const first = dates.previous.firstDay;
  const values = [...dates.previous.daily, ...dates.current.daily];
  const today = dates.current.lastDay;
  const weeks = Math.max(4, Math.min(53, Math.floor((width - LEFT) / (CELL + GAP))));
  // Empieza en el lunes de la primera semana que cabe.
  const start = Math.max(first, today - mondayIndex(today) - (weeks - 1) * 7);
  const levels = quantileLevels(values);
  const cells: { day: number; value: number; level: number; out: boolean; col: number; row: number }[] = [];
  for (let day = start; day <= today; day++) {
    const i = day - first;
    const col = Math.floor((day - (today - mondayIndex(today) - (weeks - 1) * 7)) / 7);
    cells.push({ day, value: values[i] ?? 0, level: levels[i] ?? 0, out: day < dates.current.firstDay, col, row: mondayIndex(day) });
  }
  const dateOf = (day: number) => day * DAY_MS;
  const w = LEFT + weeks * (CELL + GAP);
  const h = TOP + 7 * (CELL + GAP);

  return (
    <div ref={box} className={styles.cal}>
      {width > 0 && (
        <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={t.marketWhen}>
          {[0, 2, 4, 6].map(row => (
            // Una fecha cualquiera de ese día de la semana (el 5-1-1970 fue lunes).
            <text key={row} className={styles.tick} x="0" y={TOP + row * (CELL + GAP) + 10}>{weekday.format(dateOf(4 + row))}</text>
          ))}
          {cells.map(c => {
            const x = LEFT + c.col * (CELL + GAP);
            const y = TOP + c.row * (CELL + GAP);
            const date = new Date(dateOf(c.day));
            return (
              <g key={c.day}>
                {c.row === 0 && date.getUTCDate() <= 7 && <text className={styles.tick} x={x} y="10">{month.format(date)}</text>}
                <rect
                  x={x} y={y} width={CELL} height={CELL} rx="2"
                  fill={FILL[c.level]} className={c.out ? styles.calOut : undefined}
                  {...bind({ title: long.format(date), rows: [{ value: number.format(c.value), label: t.lab.stats.units }] })}
                />
              </g>
            );
          })}
        </svg>
      )}
      <Tip shown={shown} />
    </div>
  );
}
