import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Lang, TimeRange } from '../api.ts';
import { T } from '../i18n.ts';
import { cx } from '../cx.ts';
import { POINT_FORMAT, pointDate, smoothPath, tickDate, tickFormat, timeTicks } from '../labCharts.ts';
import styles from './TrendChart.module.css';

type Point = [number, number];

type Props = {
  /** Señales acumuladas desde el principio del periodo, como [instante, señales]. */
  current: Point[];
  /** Lo mismo en el periodo anterior, en los mismos instantes; null si no hay con qué comparar. */
  previous: Point[] | null;
  range: TimeRange;
  lang: Lang;
  /** Son los datos de otro periodo mientras llegan los del elegido: se pintan atenuados. */
  stale?: boolean;
  /**
   * El punto previsto un paso después del último de `current` (ver
   * chartForecast): la gráfica se alarga hasta él y se une a trazos con el
   * último punto. null o ausente si no hay.
   */
  forecast?: Point | null;
  /** Cada punto es una semana: el cuadro de valores escribe su primer día también en la última. */
  weekly?: boolean;
};

const HEIGHT = 200;
const HEIGHT_NARROW = 170;
// A la derecha, las cifras del eje vertical (como mínimo este margen, ver
// `right`); abajo, las fechas.
const MARGIN = { top: 12, right: 44, bottom: 28, left: 0 };
// Ancho mínimo por etiqueta de fecha.
const TICK_SPACE = 72;

/**
 * Eje vertical redondo: de 0 a un máximo con entre tres y cinco tramos de
 * 1, 2, 2,5 o 5 por una potencia de 10 (0, 100, 200...), el que más se ajuste.
 * Siempre en enteros: son señales.
 */
function niceScale(max: number): { max: number; ticks: number[] } {
  if (max <= 0) return { max: 1, ticks: [0] };
  let best = { top: Math.max(1, Math.ceil(max)), step: 1 };
  if (max > 5) {
    best = { top: Infinity, step: 1 };
    for (let k = Math.floor(Math.log10(max / 5)); k <= Math.ceil(Math.log10(max)); k++) {
      for (const nice of [1, 2, 2.5, 5]) {
        const step = nice * 10 ** k;
        if (step < 1 || !Number.isInteger(step)) continue;
        const top = Math.ceil(max / step) * step;
        const count = top / step;
        if (count >= 3 && count <= 5 && (top < best.top || (top === best.top && step > best.step))) best = { top, step };
      }
    }
    if (best.top === Infinity) best = { top: Math.ceil(max), step: Math.ceil(max) };
  }
  const ticks: number[] = [];
  for (let v = 0; v <= best.top; v += best.step) ticks.push(v);
  return { max: best.top, ticks };
}

/** El punto de la serie más cercano a un instante (búsqueda binaria: van en orden). */
function nearestIndex(points: Point[], time: number): number {
  let lo = 0;
  let hi = points.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (points[mid][0] < time) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 && time - points[lo - 1][0] < points[lo][0] - time ? lo - 1 : lo;
}

/**
 * Gráfica de un periodo del mercado: las señales acumuladas en bronce y, en
 * gris, el periodo anterior para comparar. Una línea vertical sigue al
 * puntero (o a las flechas del teclado) con los valores de ese momento, y
 * los mismos datos van en una tabla para lectores de pantalla.
 */
export default function TrendChart({ current, previous, range, lang, stale = false, forecast = null, weekly = false }: Props) {
  const t = T[lang];
  const gradientId = useId();
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // También avisa nada más empezar a observar, con el ancho inicial.
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Las cifras por día llevan decimales (una compra sin fecha suma 1/7 a cada día de su semana): se redondean al escribirlas.
  const number = new Intl.NumberFormat(t.locale, { maximumFractionDigits: 0 });
  const compact = new Intl.NumberFormat(t.locale, { notation: 'compact', maximumFractionDigits: 2 });
  const { max: yMax, ticks: yTicks } = niceScale(Math.max(...current.map(p => p[1]), ...(previous ?? []).map(p => p[1]), ...(forecast ? [forecast[1]] : [])));
  const yLabels = yTicks.map(v => compact.format(v));
  // Las cifras del eje van a la derecha: tanto margen como la más larga, en
  // letra monoespaciada de 11 px (unos 6,7 px por carácter).
  const right = Math.max(MARGIN.right, Math.ceil(Math.max(...yLabels.map(l => l.length)) * 6.7) + 12);

  const height = width < 520 ? HEIGHT_NARROW : HEIGHT;
  const plotW = Math.max(0, width - MARGIN.left - right);
  const plotH = height - MARGIN.top - MARGIN.bottom;
  const last = current.length - 1;
  // Con previsión, el eje se alarga un paso más allá del último punto: el
  // índice `future` (uno después de `last`) es el punto previsto.
  const points: Point[] = forecast ? [...current, forecast] : current;
  const end = points.length - 1;
  const future = forecast ? end : null;
  const t0 = current[0][0];
  const t1 = points[end][0];
  const tLast = current[last][0];
  const x = (time: number) => MARGIN.left + ((time - t0) / (t1 - t0 || 1)) * plotW;
  const y = (value: number) => MARGIN.top + plotH - (value / yMax) * plotH;
  // Curva monótona por todos los puntos (ver monotoneSegments): fluida, sin picos inventados.
  const path = (line: Point[]) => smoothPath(line.map(([time, value]): Point => [x(time), y(value)]));
  const tickLabel = new Intl.DateTimeFormat(t.locale, tickFormat(range));
  // El día de compra de cada punto, en UTC+1 como las fechas del eje.
  const pointLabel = new Intl.DateTimeFormat(t.locale, POINT_FORMAT);
  const when = (i: number) => (i === last && !weekly ? t.marketNow : pointLabel.format(pointDate(points[i][0])));
  // A trazos del último punto al previsto.
  const forecastLine = forecast ? [current[last], forecast] : null;
  // Una fecha por tramo del periodo (días, semanas, quincenas o meses), en los puntos de la serie y el previsto.
  const xTicks = timeTicks(points.map(p => p[0]), range, Math.floor(plotW / TICK_SPACE));
  // Filas de la tabla: las de las fechas del eje y la de hoy (sin repetir), y la prevista al final.
  const rows = [...new Set([...xTicks.filter(i => i <= last), last]), ...(future === null ? [] : [future])];

  const pointAt = (clientX: number) => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect) return;
    const time = t0 + ((clientX - rect.left - MARGIN.left) / (plotW || 1)) * (t1 - t0);
    setActive(nearestIndex(points, time));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const move = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (e.key === 'Home') setActive(0);
    else if (e.key === 'End') setActive(end);
    else if (move) setActive(i => Math.min(end, Math.max(0, (i ?? last) + move)));
    else return;
    e.preventDefault();
  };

  const summary = `${number.format(current[last][1])} ${t.marketPeriodLabel[range]}`
    + (previous ? `. ${t.marketPreviousName[range]}: ${number.format(previous[last][1])}.` : '.');
  const activeX = active === null ? 0 : x(points[active][0]);
  const activeReal = active !== null && active !== future;

  return (
    <figure className={cx(styles.chart, stale && styles.stale)}>
      {(previous || forecastLine) && (
        <figcaption className={styles.legend}>
          <span className={styles.legendItem}><span className={cx(styles.key, styles.keyCurrent)} />{t.marketCurrentName[range]}</span>
          {previous && <span className={styles.legendItem}><span className={cx(styles.key, styles.keyPrevious)} />{t.marketPreviousName[range]}</span>}
          {forecastLine && <span className={styles.legendItem}><span className={cx(styles.key, styles.keyForecast)} />{t.marketForecast}</span>}
        </figcaption>
      )}

      <div
        ref={box}
        className={styles.plot}
        style={{ height }}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setActive(i => i ?? last)}
        onBlur={() => setActive(null)}
        onPointerMove={e => pointAt(e.clientX)}
        onPointerDown={(e: PointerEvent<HTMLDivElement>) => pointAt(e.clientX)}
        onPointerLeave={() => { if (document.activeElement !== box.current) setActive(null); }}
      >
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={summary}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--accent)" stopOpacity="0.18" />
                <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>

            {yTicks.map((v, i) => (
              <g key={v}>
                <line className={styles.grid} x1={MARGIN.left} x2={MARGIN.left + plotW} y1={y(v)} y2={y(v)} />
                <text className={styles.yLabel} x={width - 2} y={y(v)} dy="0.32em" textAnchor="end">{yLabels[i]}</text>
              </g>
            ))}
            {xTicks.map(i => {
              const time = points[i][0];
              const tx = x(time);
              const anchor = tx < 20 ? 'start' : tx > plotW - 20 ? 'end' : 'middle';
              return (
                <text key={time} className={styles.xLabel} x={tx} y={height - 8} textAnchor={anchor}>{tickLabel.format(tickDate(time))}</text>
              );
            })}

            <path d={`${path(current)}L${x(tLast).toFixed(1)},${y(0)}L${x(t0).toFixed(1)},${y(0)}Z`} fill={`url(#${gradientId})`} />
            {previous && <path className={styles.previousLine} d={path(previous)} />}
            {forecastLine && <path className={styles.forecastLine} d={path(forecastLine)} />}
            <path className={styles.currentLine} d={path(current)} />
            {forecast && <circle className={styles.forecastDot} cx={x(forecast[0])} cy={y(forecast[1])} r="3" />}

            {active !== null && (
              <line className={styles.crosshair} x1={activeX} x2={activeX} y1={MARGIN.top} y2={MARGIN.top + plotH} />
            )}
            {activeReal && previous && active !== null && (
              <circle className={styles.previousDot} cx={activeX} cy={y(previous[active][1])} r="4" />
            )}
            {(active === null || active !== future) && (
              <circle
                className={styles.currentDot}
                cx={active === null ? x(tLast) : activeX}
                cy={y(current[active ?? last][1])}
                r="4"
              />
            )}
          </svg>
        )}

        {active !== null && (
          <div role="tooltip" className={cx(styles.tooltip, activeX > width / 2 && styles.tooltipLeft)} style={{ left: activeX }}>
            <div className={styles.tooltipWhen}>{when(active)}</div>
            {activeReal && (
              <div className={styles.tooltipRow}>
                <span className={cx(styles.key, styles.keyCurrent)} />
                <b>{number.format(current[active][1])}</b>
                <span>{t.marketCurrentName[range]}</span>
              </div>
            )}
            {activeReal && previous && (
              <div className={styles.tooltipRow}>
                <span className={cx(styles.key, styles.keyPrevious)} />
                <b>{number.format(previous[active][1])}</b>
                <span>{t.marketPreviousName[range]}</span>
              </div>
            )}
            {forecast && active === future && (
              <div className={styles.tooltipRow}>
                <span className={cx(styles.key, styles.keyForecast)} />
                <b>{number.format(forecast[1])}</b>
                <span>{t.marketForecast}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Una tabla no encoge a 1 px como el resto: la recorta su caja. */}
      <div className={styles.srOnly}>
        <table>
          <caption>{t.marketTableCaption}</caption>
          <thead>
            <tr>
              <th scope="col">{t.marketTableDate}</th>
              <th scope="col">{t.marketCurrentName[range]}</th>
              {previous && <th scope="col">{t.marketPreviousName[range]}</th>}
              {forecastLine && <th scope="col">{t.marketForecast}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map(i => (
              <tr key={i}>
                <th scope="row">{when(i)}</th>
                <td>{i === future ? '' : number.format(current[i][1])}</td>
                {previous && <td>{i === future ? '' : number.format(previous[i][1])}</td>}
                {forecast && <td>{i === future ? number.format(forecast[1]) : ''}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
