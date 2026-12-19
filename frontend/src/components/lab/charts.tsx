// Las gráficas del mercado: barras finas, área acumulada y puntos, dibujadas
// en SVG. Las tres comparten la entrada animada (useEntrance), el paso de unos
// datos a otros (useMotion, que pinta fuera de React) y el cuadro de valores al
// pasar el ratón.
import { memo, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { useMotion } from '../../hooks/useMotion.ts';
import { useSeen } from '../../hooks/useSeen.ts';
import { isFinger, press, slides, useSmall } from '../../hooks/useSmall.ts';
import { useWidth } from '../../hooks/useWidth.ts';
import { curveSample, smoothPath } from '../../labCharts.ts';
import { BARS_SPREAD, CELLS_SPREAD, axisScale, betweenMarks, dateMarks, dotOffset, enterDelay, labelled, logScale, mix, pairUp, percentile, stackStops, wave, type AxisMark } from '../../marketCharts.ts';
import { Tip, useTip, type TipContent } from './Tip.tsx';
import { child, set, trim, write } from './svgPaint.ts';
import styles from './charts.module.css';

const TOP = 6;
const BOTTOM = 22;
// Ancho mínimo por fecha del eje; con pocas barras (tramos, días) caben todas.
const DATE_SPACE = 84;
// Con cuántos puntos se dibuja una curva mientras pasa a otra.
const DENSE = 120;

type Common = {
  height: number;
  /** Qué enseña la gráfica, para lectores de pantalla. */
  label: string;
  locale: string;
  /** Son los datos de otro periodo mientras llegan los del elegido. */
  stale?: boolean;
};

/** Medidas de un eje lineal ceñido a los datos, con las cifras a la derecha. */
function useAxis(width: number, height: number, max: number, locale: string) {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: true });
  const { top, ticks } = axisScale(max);
  const plotW = Math.max(0, width - Math.max(34, number.format(ticks[ticks.length - 1]).length * 6.6 + 10));
  const base = height - BOTTOM;
  const marks = ticks.map((v): AxisMark => ({ id: String(v), text: number.format(v), at: v, alpha: 1 }));
  return { plotW, base, top, y: (v: number) => base - (v / top) * (base - TOP), marks };
}

/** Pinta las líneas y cifras del eje de la derecha; `y` da el alto de cada una en la escala que se ve, que viaja con los datos. */
function paintGrid(box: SVGElement, marks: readonly AxisMark[], y: (v: number) => number, zero: number, plotW: number, width: number, entering: boolean) {
  let n = 0;
  for (const m of marks) {
    const at = y(m.at);
    // Las que llegan por arriba salen poco a poco.
    const alpha = m.alpha * Math.min(1, (at - TOP + 8) / 8);
    if (!(alpha > 0)) continue;
    const row = child(box, n++, 'g');
    set(row, { opacity: alpha, class: entering && styles.appear });
    set(child(row, 0, 'line'), { class: m.at === zero ? styles.baseLine : styles.gridLine, x1: 0, x2: plotW, y1: at, y2: at });
    const text = child(row, 1, 'text');
    set(text, { class: styles.tick, x: width, y: at + 4, 'text-anchor': 'end' });
    write(text, m.text);
  }
  trim(box, n);
}

/** Pinta las fechas de debajo. */
function paintDates(box: SVGElement, marks: readonly AxisMark[], height: number, entering: boolean) {
  marks.forEach((m, i) => {
    const row = child(box, i, 'g');
    set(row, { opacity: m.alpha, class: entering && styles.appear });
    const text = child(row, 0, 'text');
    set(text, { class: styles.tick, x: m.at, y: height - 4, 'text-anchor': 'middle' });
    write(text, m.text);
  });
  trim(box, marks.length);
}

/** Avisa de qué dato está señalado, para quien pinta fuera de React. */
function Active({ active, apply }: { active: number | null; apply: (active: number | null) => void }) {
  useLayoutEffect(() => apply(active));
  return null;
}

/** Los mismos datos del cuadro de valores, uno por punto, para lectores de pantalla. Con memo: no se rehace en cada fotograma. */
const Reading = memo(function Reading({ label, tips }: { label: string; tips: readonly TipContent[] }) {
  return (
    <ul className={styles.srOnly} aria-label={label}>
      {tips.map((tip, i) => <li key={i}>{tip.title}: {tip.rows.map(r => `${r.label} ${r.value}`).join(', ')}</li>)}
    </ul>
  );
});

/** Lo que hace una gráfica con el puntero. Con el dedo, en un móvil, no responde al apoyarlo (puede ser un desplazamiento) y lo señalado se queda al levantarlo. */
export const byPointer = (point: (e: PointerEvent) => void, leave: () => void) => ({
  onPointerMove: (e: PointerEvent) => { if (!isFinger(e) || slides(e)) point(e); },
  onPointerDown: (e: PointerEvent) => { if (isFinger(e)) press(e); else point(e); },
  onPointerUp: (e: PointerEvent) => { if (isFinger(e)) point(e); },
  onPointerCancel: leave,
  onPointerLeave: (e: PointerEvent) => { if (!isFinger(e)) leave(); },
});

/**
 * La caja de una gráfica con un dato por columna: sigue al puntero y a las
 * flechas del teclado, y dice cuál es el dato señalado. `step` es el ancho de
 * cada columna y `origin` el centro de la primera.
 */
function Plot({ height, stale, tips, label, width, box, step, origin, children }: {
  height: number; stale?: boolean; tips: readonly TipContent[]; label: string; width: number;
  box: React.RefObject<HTMLDivElement | null>; step: number; origin: number;
  children: (active: number | null) => ReactNode;
}) {
  const [picked, setActive] = useState<number | null>(null);
  const { shown, show, hide } = useTip();
  // Al cerrarse el cuadro (otro toque, en el móvil) deja de estar señalado.
  const active = shown ? picked : null;
  const clamp = (i: number) => Math.min(tips.length - 1, Math.max(0, i));
  const leave = () => { setActive(null); hide(); };
  const point = (e: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || tips.length === 0) return;
    const x = e.clientX - rect.left;
    if (x > origin + step * (tips.length - 0.5) + 1) { leave(); return; }
    const i = clamp(Math.round((x - origin) / (step || 1)));
    setActive(i);
    show(tips[i], e.clientX, e.clientY, isFinger(e));
  };
  const focusOn = (i: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || tips.length === 0) return;
    setActive(i);
    show(tips[i], rect.left + origin + step * i, rect.top + 40);
  };
  const onKeyDown = (e: KeyboardEvent) => {
    const now = active ?? tips.length - 1;
    const next = { ArrowLeft: now - 1, ArrowRight: now + 1, Home: 0, End: tips.length - 1 }[e.key];
    if (next === undefined) { if (e.key === 'Escape') leave(); return; }
    e.preventDefault();
    focusOn(clamp(next));
  };
  return (
    <div className={cx(styles.frame, stale && styles.stale)}>
      <div
        ref={box} className={styles.plot} style={{ height }} tabIndex={0} role="group" aria-label={label}
        {...byPointer(point, leave)}
        onKeyDown={onKeyDown} onBlur={leave}
        onFocus={e => { if (e.currentTarget.matches(':focus-visible')) focusOn(tips.length - 1); }}
      >
        {width > 0 && <svg width={width} height={height} aria-hidden="true">{children(active !== null && active < tips.length ? active : null)}</svg>}
      </div>
      <Reading label={label} tips={tips} />
      <Tip shown={shown} />
    </div>
  );
}

export type Bar = {
  /** Etiqueta del eje. */
  label: string;
  tip: TipContent;
  /** De abajo arriba; vacío si no hay dato. */
  parts: readonly { value: number; color: string }[];
  /** Lo previsto: una línea de puntos en vez de una barra. */
  forecast?: number;
};

/** Una barra ya en píxeles: lo que se dibuja y lo que se anima. */
// `solo`: 1 si es de un solo color (se aclara hacia la base), 0 si va apilada.
type Drawn = { x: number; w: number; alpha: number; solo: number; parts: { color: string; value: number }[]; forecast: number };
// `inv`: el inverso del tope del eje. Al pasarlo en línea recta, las marcas viajan en píxeles al paso de los datos.
type BarsFrame = { inv: number; plotW: number; ticks: AxisMark[]; dates: AxisMark[]; bars: Drawn[] };

const betweenAxes = (from: Omit<BarsFrame, 'bars'>, to: Omit<BarsFrame, 'bars'>, p: number) => {
  const q = wave(p, 0, 1);
  return { inv: mix(from.inv, to.inv, q), plotW: mix(from.plotW, to.plotW, q), ticks: betweenMarks(from.ticks, to.ticks, p), dates: betweenMarks(from.dates, to.dates, p) };
};

function betweenBars(from: BarsFrame, to: BarsFrame, p: number): BarsFrame {
  const pairs = pairUp(from.bars.length, to.bars.length);
  if (pairs.length === 0) return to;
  return {
    ...betweenAxes(from, to, p),
    bars: pairs.map(({ a, b, firstFrom, firstTo }, k) => {
      const [f, t] = [from.bars[a], to.bars[b]];
      const q = wave(p, k, pairs.length);
      // Los colores que se van encogen encima de los que se quedan.
      const gone = f.parts.filter(x => !t.parts.some(y => y.color === x.color)).map(x => ({ color: x.color, value: 0 }));
      return {
        x: mix(f.x, t.x, q), w: mix(f.w, t.w, q), alpha: mix(firstFrom ? f.alpha : 0, firstTo ? 1 : 0, q), solo: mix(f.solo, t.solo, q),
        parts: [...t.parts, ...gone].map(x => ({ color: x.color, value: mix(f.parts.find(y => y.color === x.color)?.value ?? 0, x.value, q) })),
        forecast: mix(f.forecast, t.forecast, q),
      };
    }),
  };
}

/** Barras verticales finas, de un color o apiladas por sector con corte seco entre colores. */
export function BarsChart({ bars, height, label, locale, stale }: Common & { bars: readonly Bar[] }) {
  const id = useId();
  const [box, width] = useWidth<HTMLDivElement>();
  const seen = useSeen(box);
  const tips = useMemo(() => bars.map(b => b.tip), [bars]);
  const sum = (parts: Bar['parts']) => parts.reduce((s, p) => s + p.value, 0);
  const max = Math.max(1, ...bars.map(b => Math.max(sum(b.parts), b.forecast ?? 0)));
  const { plotW, base, top, marks } = useAxis(width, height, max, locale);
  const entering = useEntrance();
  const step = plotW / Math.max(1, bars.length);
  // En un móvil, barras más anchas: con la proporción de la de escritorio son hilos.
  const bar = useSmall() ? Math.max(3, Math.min(8, step * 0.42)) : Math.max(2.5, Math.min(5, step * 0.17));
  // Los altos van en píxeles: el paso de un periodo a otro no depende de la escala de cada uno.
  const tall = (v: number) => (v / top) * (base - TOP);
  const target: BarsFrame = {
    inv: 1 / top, plotW, ticks: marks,
    dates: dateMarks(labelled(bars.length, plotW, DATE_SPACE).map(i => ({ text: bars[i].label, at: step * (i + 0.5) })).filter(m => m.at > 22)),
    bars: bars.map((b, i) => ({
      x: step * (i + 0.5), w: bar, alpha: 1, solo: b.parts.filter(p => p.value > 0).length === 1 ? 1 : 0,
      parts: b.parts.map(p => ({ color: p.color, value: tall(p.value) })),
      forecast: tall(b.forecast ?? 0),
    })),
  };
  const defs = useRef<SVGDefsElement>(null);
  const grid = useRef<SVGGElement>(null);
  const dates = useRef<SVGGElement>(null);
  const marks_ = useRef<SVGGElement>(null);
  const active = useRef<number | null>(null);
  const markClass = (i: number) => cx(styles.mark, active.current !== null && active.current !== i && styles.dim);
  const dim = (now: number | null) => {
    active.current = now;
    [...(marks_.current?.children ?? [])].forEach((g, i) => g.querySelector('rect')?.setAttribute('class', markClass(i)));
  };
  useMotion(target, JSON.stringify(target), `${width} ${locale}`, betweenBars, f => {
    if (!defs.current || !grid.current || !dates.current || !marks_.current) return;
    paintGrid(grid.current, f.ticks, v => base - v * Math.max(0, f.inv) * (base - TOP), 0, f.plotW, width, entering);
    paintDates(dates.current, f.dates, height, entering);
    f.bars.forEach((b, i) => {
      const parts = b.parts.map(p => ({ color: p.color, value: Math.max(0, p.value) }));
      const h = sum(parts);
      paintStops(child(defs.current!, i, 'linearGradient'), `${id}${i}`, base, h, stackStops(parts), b.solo);
      const g = child(marks_.current!, i, 'g');
      set(g, {
        class: styles.grows, opacity: b.alpha,
        style: `transform-origin:0 ${base}px;animation-delay:${enterDelay(i / Math.max(1, f.bars.length - 1), BARS_SPREAD)}`,
      });
      let n = 0;
      if (b.forecast > 0) set(child(g, n++, 'line'), { class: styles.forecast, x1: b.x, x2: b.x, y1: base - b.forecast, y2: base });
      if (h > 0) set(child(g, n++, 'rect'), { class: markClass(i), x: b.x - b.w / 2, y: base - h, width: b.w, height: h, rx: 1, fill: `url(#${id}${i})` });
      trim(g, n);
    });
    trim(defs.current, f.bars.length);
    trim(marks_.current, f.bars.length);
  }, { seen });
  return (
    <Plot height={height} stale={stale} tips={tips} label={label} width={width} box={box} step={step} origin={step / 2}>
      {now => (
        <>
          <defs ref={defs} />
          <g ref={grid} />
          <g ref={dates} />
          <g ref={marks_} className={cx(entering && styles.enter)} />
          <Active active={now} apply={dim} />
        </>
      )}
    </Plot>
  );
}

/**
 * Pinta el relleno de una barra: apilada, un tramo por color con corte seco;
 * de un solo color, se aclara hacia la base. `solo` va de una a otra.
 */
function paintStops(box: SVGElement, id: string, base: number, h: number, stops: ReturnType<typeof stackStops>, solo: number) {
  set(box, { id, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: base, y2: base - h - 0.01 });
  const s = Math.min(1, Math.max(0, solo));
  const opacity = (offset: number) => 1 - 0.45 * s * Math.max(0, 1 - offset / 0.7);
  const list = stops.length === 1 && s === 1
    ? [{ at: 0, color: stops[0].color }, { at: 0.7, color: stops[0].color }]
    : stops.flatMap(({ color, from, to }) => [from, ...(s > 0 && from < 0.7 && to > 0.7 ? [0.7] : []), to].map(at => ({ at, color })));
  list.forEach(({ at, color }, k) => set(child(box, k, 'stop'), { offset: at, style: `stop-color:${color};stop-opacity:${opacity(at)}` }));
  trim(box, list.length);
}

export type AreaLine = { values: readonly number[]; color: string };
type AreaFrame = Omit<BarsFrame, 'bars'> & { lines: { color: string; ys: number[] }[] };

/** Áreas con el borde marcado; `lines` va de atrás adelante (el periodo anterior y el actual). */
export function AreaChart({ lines, tips, labels, height, label, locale, stale }: Common & {
  lines: readonly AreaLine[]; tips: readonly TipContent[]; labels: readonly string[];
}) {
  const id = useId();
  const [box, width] = useWidth<HTMLDivElement>();
  const seen = useSeen(box);
  const { plotW, base, top, y, marks } = useAxis(width, height, Math.max(1, ...lines.flatMap(l => l.values)), locale);
  const entering = useEntrance();
  const n = labels.length;
  const step = plotW / Math.max(1, n - 1);
  const target: AreaFrame = {
    inv: 1 / top, plotW, ticks: marks, lines: lines.map(l => ({ color: l.color, ys: l.values.map(y) })),
    dates: dateMarks(labelled(n, plotW, DATE_SPACE).filter(i => i * step > 24).map(i => ({ text: labels[i], at: Math.min(i * step, plotW - 16) }))),
  };
  const defs = useRef<SVGDefsElement>(null);
  const grid = useRef<SVGGElement>(null);
  const dates = useRef<SVGGElement>(null);
  const curves = useRef<SVGGElement>(null);
  useMotion(target, JSON.stringify(target), `${width} ${locale}`, (from, to, p) => ({
    ...betweenAxes(from, to, p),
    lines: [
      // La que sobra (el periodo anterior, al dejar de comparar) baja a la base, por detrás.
      ...from.lines.filter(f => !to.lines.some(l => l.color === f.color)).map(f => ({ color: f.color, ys: f.ys.map(() => base) })),
      ...to.lines,
    ].map(l => {
      const old = from.lines.find(f => f.color === l.color)?.ys ?? [base];
      // Las dos con muchos puntos sacados de su curva, para no cambiar la forma de ninguna.
      const count = Math.max(old.length, l.ys.length, DENSE);
      const [start, end] = [curveSample(old, count), curveSample(l.ys, count)];
      return { color: l.color, ys: end.map((v, i) => mix(start[i], v, wave(p, i, count))) };
    }),
  }), f => {
    if (!defs.current || !grid.current || !dates.current || !curves.current) return;
    paintGrid(grid.current, f.ticks, v => base - v * Math.max(0, f.inv) * (base - TOP), 0, f.plotW, width, entering);
    f.lines.forEach((l, k) => {
      const fill = child(defs.current!, k, 'linearGradient');
      set(fill, { id: `${id}${k}`, gradientUnits: 'userSpaceOnUse', x1: 0, x2: 0, y1: Math.min(base - 1, ...l.ys), y2: base });
      set(child(fill, 0, 'stop'), { offset: 0, style: `stop-color:${l.color};stop-opacity:${f.lines.length > 1 && k === 0 ? 0.28 : 0.62}` });
      set(child(fill, 1, 'stop'), { offset: 1, style: `stop-color:${l.color};stop-opacity:0.03` });
      const gap = f.plotW / Math.max(1, l.ys.length - 1);
      const d = smoothPath(l.ys.map((v, i): [number, number] => [i * gap, v]));
      const g = child(curves.current!, k, 'g');
      set(g, { fill: 'none', style: `stroke:${l.color}` });
      set(child(g, 0, 'path'), { d: `${d}V${base}H0Z`, stroke: 'none', fill: `url(#${id}${k})` });
      set(child(g, 1, 'path'), { d, 'stroke-width': 1.6 });
    });
    trim(defs.current, f.lines.length);
    trim(curves.current, f.lines.length);
    paintDates(dates.current, f.dates, height, entering);
  }, { seen });
  return (
    <Plot height={height} stale={stale} tips={tips} label={label} width={width} box={box} step={step} origin={0}>
      {active => (
        <>
          <defs ref={defs} />
          <g ref={grid} />
          <g ref={curves} className={cx(entering && styles.wipe)} />
          <g ref={dates} />
          {active !== null && lines.map((l, k) => <circle key={k} cx={active * step} cy={y(l.values[active] ?? 0)} r="3.5" style={{ fill: l.color }} />)}
        </>
      )}
    </Plot>
  );
}

export type DotSeries = {
  key: string;
  color: string;
  values: readonly number[];
  /** Fuera del sector elegido: casi apagada y sin cuadro de valores. */
  off?: boolean;
};

const DOTS_RIGHT = 34;
// Hasta dónde llega el puntero para coger un punto, en píxeles.
const REACH = 14;
const FINGER_REACH = 28;
// El radio de un punto en un móvil.
const SMALL_DOT = 1.8;

// Una lista por serie; un punto que no existe (menos de una unidad) tiene alpha 0.
// `on`: si su alto vale (el punto existe, o existía, en alguno de los dos extremos del paso).
type Spot = { x: number; y: number; alpha: number; on: boolean };
// `low` y `top`, en logaritmos: el eje es logarítmico, y su paso también.
type DotsFrame = { low: number; top: number; ticks: AxisMark[]; dates: AxisMark[]; spots: Spot[][] };

function betweenDots(from: DotsFrame, to: DotsFrame, p: number): DotsFrame {
  const q0 = wave(p, 0, 1);
  return {
    low: mix(from.low, to.low, q0), top: mix(from.top, to.top, q0),
    ticks: betweenMarks(from.ticks, to.ticks, p), dates: betweenMarks(from.dates, to.dates, p),
    spots: to.spots.map((list, s) => {
      const old = from.spots[s] ?? [];
      const pairs = pairUp(old.length, list.length);
      return pairs.length === 0 ? list : pairs.map(({ a, b }, k) => {
        const q = wave(p, k, pairs.length);
        const [f, t] = [old[a], list[b]];
        return { x: mix(f.x, t.x, q), y: !f.on ? t.y : !t.on ? f.y : mix(f.y, t.y, q), alpha: mix(f.alpha, t.alpha, q), on: f.on || t.on };
      });
    }),
  };
}

/** Los puntos como trazos de largo cero, juntos los que se ven igual (en décimas). */
function dotPaths(list: readonly Spot[]): Map<number, string> {
  const paths = new Map<number, string>();
  for (const d of list) {
    const alpha = Math.round(d.alpha * 10) / 10;
    if (alpha > 0) paths.set(alpha, `${paths.get(alpha) ?? ''}M${d.x.toFixed(1)} ${d.y.toFixed(1)}h0`);
  }
  return paths;
}

/**
 * Un punto por serie y fecha, en escala logarítmica para que quepan juntas
 * las que venden 2 y las que venden 200. Al acercarse a uno se enciende toda
 * su serie y salen los percentiles de lo que se ve.
 */
export function DotsChart({ series, labels, tip, height, label, locale, stale }: Common & {
  series: readonly DotSeries[]; labels: readonly string[]; tip: (series: number, at: number) => TipContent;
}) {
  const [box, width] = useWidth<HTMLDivElement>();
  const seen = useSeen(box);
  const entering = useEntrance();
  const small = useSmall();
  const [picked, setOn] = useState<{ s: number; i: number } | null>(null);
  const { shown, show, hide } = useTip();
  const on = shown ? picked : null;
  const number = new Intl.NumberFormat(locale, { useGrouping: true });
  const n = labels.length;
  const plotW = Math.max(0, width - DOTS_RIGHT);
  const base = height - BOTTOM;
  const step = plotW / Math.max(1, n);
  // Las cifras por día llevan decimales: por debajo de una unidad no hay punto.
  const dots = useMemo(() => series.flatMap((line, s) => line.values.flatMap((v, i) => (v >= 1 ? [{ s, i, v }] : []))), [series]);
  const { low, top, ticks } = useMemo(() => logScale(dots.map(d => d.v)), [dots]);
  const yIn = (v: number, min: number, max: number) => base - ((Math.log(v) - min) / (max - min)) * (base - TOP);
  const y = (v: number) => yIn(v, Math.log(low), Math.log(top));
  const x = (d: { s: number; i: number }) => step * (d.i + 0.5 + dotOffset(d.s));
  const target: DotsFrame = {
    low: Math.log(low), top: Math.log(top), ticks: ticks.map(v => ({ id: String(v), text: number.format(v), at: v, alpha: 1 })),
    dates: dateMarks(labelled(n, plotW, DATE_SPACE).map(i => ({ text: labels[i], at: step * (i + 0.5) })).filter(m => m.at > 22)),
    spots: series.map((line, s) => line.values.map((v, i) => ({ x: x({ s, i }), y: y(Math.max(v, low)), alpha: v >= 1 ? 1 : 0, on: v >= 1 }))),
  };
  const grid = useRef<SVGGElement>(null);
  const dates = useRef<SVGGElement>(null);
  const spots = useRef<SVGGElement>(null);
  useMotion(target, JSON.stringify(target), `${width} ${locale}`, betweenDots, (f, moving) => {
    if (!grid.current || !dates.current || !spots.current) return;
    const at = (v: number) => yIn(v, f.low, f.top);
    paintGrid(grid.current, f.ticks.filter(m => at(m.at) <= base + 1), at, low, plotW, width, entering);
    paintDates(dates.current, f.dates, height, entering);
    // Un grupo por serie: sus puntos no cambian de aspecto al cambiar cuántos hay.
    f.spots.forEach((list, s) => {
      const g = child(spots.current!, s, 'g');
      const line = series[s];
      let n = 0;
      if (small && moving) {
        // En un móvil, de paso, los puntos de una serie van en unos pocos trazos según lo que se ven: cientos de círculos a la vez dan tirones.
        for (const [alpha, d] of line ? dotPaths(list) : []) {
          set(child(g, n++, 'path'), {
            class: cx(styles.dot, line.off && styles.dotOff), d, fill: 'none', 'stroke-linecap': 'round', 'stroke-width': 2 * SMALL_DOT,
            'stroke-opacity': alpha, style: `stroke:${line.color}`,
          });
        }
      } else if (line) list.forEach((d, i) => {
        if (!(d.alpha > 0)) return;
        const dot = child(g, n++, 'g');
        set(dot, { opacity: d.alpha });
        set(child(dot, 0, 'circle'), {
          class: cx(styles.dot, line.off ? styles.dotOff : on && on.s !== s && styles.dotDim),
          cx: d.x.toFixed(1), cy: d.y.toFixed(1), r: on?.s === s && on.i === i ? 4.5 : small ? SMALL_DOT : 2.1,
          // El retraso solo cuenta en la entrada.
          style: `fill:${line.color}${entering ? `;animation-delay:${enterDelay(d.x / plotW, CELLS_SPREAD)}` : ''}`,
        });
      });
      trim(g, n);
    });
    trim(spots.current, f.spots.length);
  }, { seen });
  const visible = dots.filter(d => !series[d.s].off);
  const bands = visible.length > 0 ? [0.25, 0.5, 0.75, 0.95].map(p => ({ p, v: percentile(visible.map(d => d.v), p) })) : [];
  const leave = () => { setOn(null); hide(); };
  const point = (e: PointerEvent) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    let best: typeof visible[number] | null = null;
    let near = (isFinger(e) ? FINGER_REACH : REACH) ** 2;
    for (const d of visible) {
      const far = (x(d) - px) ** 2 + (y(d.v) - py) ** 2;
      if (far < near) { near = far; best = d; }
    }
    if (!best) { leave(); return; }
    setOn({ s: best.s, i: best.i });
    show(tip(best.s, best.i), e.clientX, e.clientY, isFinger(e));
  };
  return (
    <div className={cx(styles.frame, stale && styles.stale)}>
      <div ref={box} className={styles.plot} style={{ height }} role="img" aria-label={label} {...byPointer(point, leave)}>
        {width > 0 && (
          <svg width={width} height={height} aria-hidden="true">
            <g ref={grid} />
            <g ref={dates} />
            <g className={styles.bands}>
              {bands.map(({ p, v }) => (
                <g key={p}>
                  <line x1="0" x2={plotW} y1={y(v)} y2={y(v)} />
                  <text x="4" y={y(v) - 4}>{p * 100} %</text>
                </g>
              ))}
            </g>
            <g ref={spots} className={cx(entering && styles.enter)} />
          </svg>
        )}
      </div>
      <Tip shown={shown} />
    </div>
  );
}
