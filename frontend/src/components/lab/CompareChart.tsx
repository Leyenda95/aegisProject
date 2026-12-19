import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { TimeRange } from '../../api.ts';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { isFinger, useSmall } from '../../hooks/useSmall.ts';
import { useMotion } from '../../hooks/useMotion.ts';
import { betweenMarks, dateMarks, mix, wave, type AxisMark } from '../../marketCharts.ts';
import { POINT_FORMAT, curveSample, pointDate, smoothPath, tickDate, tickFormat, timeTicks } from '../../labCharts.ts';
import { child, set, trim, write } from './svgPaint.ts';
import { byPointer } from './charts.tsx';
import { Tip, useTip } from './Tip.tsx';
import styles from './Lab.module.css';

export type Series = { key: string; name: string; color: string; points: [number, number][] };

const MARGIN = { top: 14, right: 50, bottom: 26, left: 6 };
// Con cuántos puntos se dibuja una línea mientras pasa a otra.
const DENSE = 120;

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

/** Lo que se ve, con las líneas en píxeles; `inv` es el inverso del tope del eje (así las marcas viajan en píxeles). */
type Frame = { inv: number; values: AxisMark[]; dates: AxisMark[]; lines: { key: string; ys: number[] }[] };

function between(from: Frame, to: Frame, p: number): Frame {
  return {
    inv: mix(from.inv, to.inv, wave(p, 0, 1)), values: betweenMarks(from.values, to.values, p), dates: betweenMarks(from.dates, to.dates, p),
    lines: to.lines.map(l => {
      const old = from.lines.find(f => f.key === l.key)?.ys ?? l.ys;
      // Las dos con muchos puntos sacados de su curva, para no cambiar la forma de ninguna.
      const count = Math.max(old.length, l.ys.length, DENSE);
      const [a, b] = [curveSample(old, count), curveSample(l.ys, count)];
      return { key: l.key, ys: b.map((v, i) => mix(a[i], v, wave(p, i, count))) };
    }),
  };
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
  const entering = useEntrance();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const HEIGHT = useSmall() ? 240 : 280;
  const [picked, setActive] = useState<number | null>(null);
  // Con el dedo, el cuadro de las demás gráficas, que se aparta de él; lo señalado dura lo que el cuadro.
  const { shown, show, hide } = useTip();
  const [byFinger, setByFinger] = useState(false);
  const active = byFinger && !shown ? null : picked;
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const n = Math.max(0, ...series.map(s => s.points.length));
  // Las cifras por día llevan decimales (ver addContribution en el backend): se redondean al escribirlas.
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const times = (series.find(s => s.points.length === n)?.points ?? []).map(p => p[0]);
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
  const target: Frame = {
    inv: 1 / scale.max,
    values: scale.ticks.map(v => ({ id: String(v), text: compact.format(v), at: v, alpha: 1 })),
    dates: dateMarks(ticks.map(i => ({ text: tickLabel.format(tickDate(times[i])), at: X(i) }))),
    lines: series.map(s => ({ key: s.key, ys: s.points.map(p => Y(p[1])) })),
  };
  const values = useRef<SVGGElement>(null);
  const dates = useRef<SVGGElement>(null);
  const curves = useRef<SVGGElement>(null);
  // Curva monótona por todos los puntos (ver monotoneSegments): fluida, sin picos inventados.
  const path = (ys: number[]) => smoothPath(ys.map((y, i): [number, number] => [ys.length === 1 ? X(0) : MARGIN.left + (i * iw) / (ys.length - 1), y]));
  useMotion(target, JSON.stringify(target), `${width} ${locale}`, between, f => {
    if (!values.current || !dates.current || !curves.current) return;
    let rows = 0;
    for (const m of f.values) {
      const y = MARGIN.top + ih - m.at * Math.max(0, f.inv) * ih;
      if (!(y > 4)) continue;
      const row = child(values.current, rows++, 'g');
      set(row, { opacity: m.alpha });
      set(child(row, 0, 'line'), { class: cx(styles.gridLine, m.at === 0 && styles.gridBase), x1: MARGIN.left, x2: MARGIN.left + iw, y1: y, y2: y });
      const text = child(row, 1, 'text');
      set(text, { class: styles.tick, x: W - MARGIN.right + 8, y: y + 4 });
      write(text, m.text);
    }
    trim(values.current, rows);
    f.dates.forEach((m, i) => {
      const text = child(dates.current!, i, 'text');
      set(text, { opacity: m.alpha, class: styles.tick, x: m.at, y: HEIGHT - 6, 'text-anchor': m.at < MARGIN.left + 20 ? 'start' : m.at > MARGIN.left + iw - 20 ? 'end' : 'middle' });
      write(text, m.text);
    });
    trim(dates.current, f.dates.length);
    [...series].reverse().forEach((s, k) => {
      const ys = f.lines.find(l => l.key === s.key)?.ys ?? s.points.map(p => Y(p[1]));
      const g = child(curves.current!, k, 'g');
      set(child(g, 0, 'path'), { d: path(ys), fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      if (ys.length > 0) set(child(g, 1, 'circle'), { cx: X(n - 1), cy: ys[ys.length - 1], r: 4, fill: s.color, stroke: 'var(--surface)', 'stroke-width': 2 });
      trim(g, ys.length > 0 ? 2 : 1);
    });
    trim(curves.current, series.length);
  });
  if (n === 0) return null;

  const tipOf = (i: number) => ({
    title: short.format(pointDate(times[i])),
    rows: series.map(s => ({ value: number.format(s.points[i]?.[1] ?? 0), label: s.name, color: s.color })),
  });
  const at = (e: PointerEvent) => {
    const r = box.current?.getBoundingClientRect();
    if (!r) return;
    const i = Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - MARGIN.left) / iw) * (n - 1))));
    const finger = isFinger(e);
    setActive(i);
    setByFinger(finger);
    if (finger) show(tipOf(i), e.clientX, e.clientY, true);
  };
  const leave = () => { setActive(null); setByFinger(false); hide(); };
  const onKey = (e: KeyboardEvent) => {
    const move = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!move) return;
    e.preventDefault();
    setByFinger(false);
    setActive(i => Math.max(0, Math.min(n - 1, (i ?? n - 1) + move)));
  };
  const ax = active === null ? 0 : X(active);

  return (
    <div
      ref={box} className={cx(styles.plot, stale && styles.stale)} tabIndex={0}
      {...byPointer(at, leave)} onBlur={leave}
      onFocus={() => setActive(i => i ?? n - 1)} onKeyDown={onKey}
    >
      {width > 0 && (
        <svg width={W} height={HEIGHT} role="img" aria-label={label}>
          <g ref={values} />
          <g ref={dates} />
          <g ref={curves} className={cx(entering && styles.wipe)} />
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
      <Tip shown={shown} />
      {active !== null && !byFinger && (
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
