import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { TimeRange } from '../../api.ts';
import { cx } from '../../cx.ts';
import { POINT_FORMAT, pointDate, smoothPath, tickDate, tickFormat, timeTicks } from '../../labCharts.ts';
import styles from './Lab.module.css';

export type Series = { key: string; name: string; color: string; points: [number, number][] };

const HEIGHT = 280;
const MARGIN = { top: 14, right: 50, bottom: 26, left: 6 };

/** Eje redondo: de 0 a un máximo con entre 3 y 5 tramos de 1, 2, 2,5 o 5 por una potencia de 10. */
export function niceMax(max: number): { max: number; ticks: number[] } {
  if (max <= 5) {
    const top = Math.max(1, Math.ceil(max));
    return { max: top, ticks: Array.from({ length: top + 1 }, (_, i) => i) };
  }
  let best: { top: number; step: number } | null = null;
  for (let k = Math.floor(Math.log10(max / 5)); k <= Math.ceil(Math.log10(max)); k++) {
    for (const m of [1, 2, 2.5, 5]) {
      const step = m * 10 ** k;
      if (step < 1 || !Number.isInteger(step)) continue;
      const top = Math.ceil(max / step) * step;
      const count = top / step;
      if (count >= 3 && count <= 5 && (!best || top < best.top)) best = { top, step };
    }
  }
  const b = best ?? { top: Math.ceil(max), step: Math.ceil(max) };
  const ticks: number[] = [];
  for (let v = 0; v <= b.top; v += b.step) ticks.push(v);
  return { max: b.top, ticks };
}

/**
 * Hasta tres series en la misma gráfica, cada una con su color de
 * identidad (siempre en el mismo orden), una cruceta que lee todas a la vez
 * con el puntero o con las flechas del teclado, y un solo cuadro de valores.
 */
export default function CompareChart({ series, range, locale, label, stale = false }: {
  series: readonly Series[];
  /** El periodo elegido: marca las fechas del eje (ver timeTicks). */
  range: TimeRange;
  locale: string;
  label: string;
  stale?: boolean;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const n = Math.max(0, ...series.map(s => s.points.length));
  if (n === 0) return null;
  // Las cifras por día llevan decimales (ver addContribution en el backend): se redondean al escribirlas.
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const times = (series.find(s => s.points.length === n) ?? series[0]).points.map(p => p[0]);
  // El día de compra de cada punto.
  const short = new Intl.DateTimeFormat(locale, POINT_FORMAT);
  const tickLabel = new Intl.DateTimeFormat(locale, tickFormat(range));
  const scale = niceMax(Math.max(1, ...series.flatMap(s => s.points.map(p => p[1]))));
  const W = Math.max(240, width);
  const iw = W - MARGIN.left - MARGIN.right;
  const ih = HEIGHT - MARGIN.top - MARGIN.bottom;
  const X = (i: number) => MARGIN.left + (n === 1 ? iw / 2 : (i * iw) / (n - 1));
  const Y = (v: number) => MARGIN.top + ih - (v / scale.max) * ih;
  // Una fecha por tramo del periodo (días, semanas, quincenas o meses), las que quepan.
  const ticks = timeTicks(times, range, Math.max(2, Math.floor(iw / 64)));
  // Curva monótona por todos los puntos (ver monotoneSegments): fluida, sin picos inventados.
  const path = (pts: [number, number][]) => smoothPath(pts.map(([, v], i): [number, number] => [X(i), Y(v)]));

  const at = (clientX: number) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    setActive(Math.max(0, Math.min(n - 1, Math.round(((clientX - r.left - MARGIN.left) / iw) * (n - 1)))));
  };
  const onKey = (e: KeyboardEvent) => {
    const move = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!move) return;
    e.preventDefault();
    setActive(i => Math.max(0, Math.min(n - 1, (i ?? n - 1) + move)));
  };
  const ax = active === null ? 0 : X(active);

  return (
    <div
      ref={box} className={cx(styles.plot, stale && styles.stale)} tabIndex={0}
      onPointerMove={e => at(e.clientX)} onPointerDown={e => at(e.clientX)}
      onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)}
      onFocus={() => setActive(i => i ?? n - 1)} onKeyDown={onKey}
    >
      {width > 0 && (
        <svg width={W} height={HEIGHT} role="img" aria-label={label}>
          {scale.ticks.map(v => (
            <g key={v}>
              <line className={cx(styles.gridLine, v === 0 && styles.gridBase)} x1={MARGIN.left} x2={MARGIN.left + iw} y1={Y(v)} y2={Y(v)} />
              <text className={styles.tick} x={W - MARGIN.right + 8} y={Y(v) + 4}>{compact.format(v)}</text>
            </g>
          ))}
          {ticks.map(i => (
            <text key={times[i]} className={styles.tick} x={X(i)} y={HEIGHT - 6} textAnchor={X(i) < MARGIN.left + 20 ? 'start' : X(i) > MARGIN.left + iw - 20 ? 'end' : 'middle'}>{tickLabel.format(tickDate(times[i]))}</text>
          ))}
          {[...series].reverse().map(s => (
            <g key={s.key}>
              <path d={path(s.points)} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
              {s.points.length > 0 && (
                <circle cx={X(s.points.length - 1)} cy={Y(s.points[s.points.length - 1][1])} r="4" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
              )}
            </g>
          ))}
          {active !== null && (
            <g>
              <line className={styles.cross} x1={ax} x2={ax} y1={MARGIN.top} y2={MARGIN.top + ih} />
              {series.map(s => s.points[active] && (
                <circle key={s.key} cx={ax} cy={Y(s.points[active][1])} r="4" fill={s.color} stroke="var(--surface)" strokeWidth="2" />
              ))}
            </g>
          )}
        </svg>
      )}
      {active !== null && (
        <div role="tooltip" className={styles.tip} style={{ position: 'absolute', left: Math.min(Math.max(0, ax + 14), Math.max(0, W - 220)), top: 0 }}>
          <div className={styles.tipTitle}>{short.format(pointDate(times[active]))}</div>
          {series.map(s => (
            <div key={s.key} className={styles.tipRow}>
              <span className={styles.tipKey} style={{ background: s.color }} />
              <strong>{number.format(s.points[active]?.[1] ?? 0)}</strong>
              <span>{s.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
