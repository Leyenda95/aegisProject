// Lógica pura de las gráficas del laboratorio que dependen del periodo
// elegido: la rejilla del calendario de fechas de compra y las marcas del
// eje de tiempo. Sin React: los componentes solo pintan lo que sale de aquí.
import type { TimeRange } from './api.ts';
import { mondayIndex, quantileLevels } from './periodFigures.ts';

const DAY_MS = 86_400_000;
// Las fechas de compra se cuentan en hora fija UTC+1 (ver contract/signal.ts).
const PURCHASE_OFFSET_MS = 3_600_000;

/** Día de compra (días desde el 1-1-1970 en UTC+1) de un instante. */
export function purchaseDayOf(time: number): number {
  return Math.floor((time + PURCHASE_OFFSET_MS) / DAY_MS);
}

// --- Calendario de fechas de compra ---

export type CalendarCell = {
  /** Día de compra. */
  day: number;
  value: number;
  /** Nivel de color, de 0 (nada) a 5. */
  level: number;
  col: number;
  row: number;
};

export type CalendarLayout = {
  /**
   * `strip`: una sola fila con los días del periodo en orden, cada uno con
   * su día de la semana y su fecha; para una semana. `month`: siete columnas (de lunes a domingo) y una fila por semana, como
   * un calendario de pared, con el número del día en cada celda; para
   * periodos de hasta un mes. `weeks`: una columna por semana y una fila por
   * día de la semana; para periodos largos.
   */
  kind: 'strip' | 'month' | 'weeks';
  cols: number;
  rows: number;
  /** Lado de cada celda, en píxeles. */
  cell: number;
  gap: number;
  cells: CalendarCell[];
  /** El valor más alto de lo que se ve, para la leyenda de la escala. */
  max: number;
};

/** Hueco de la izquierda (letras de los días) y de arriba (meses o días) de la rejilla `weeks`. */
export const CAL_LEFT = 20;
export const CAL_TOP = 16;
const STRIP_MAX_CELL = 64;
const MONTH_MAX_CELL = 44;
const MONTH_MIN_CELL = 18;
const WEEKS_MAX_CELL = 28;
const WEEKS_MIN_CELL = 10;
const GAP = 2;
// Hasta este número de días se pinta como un mes de calendario.
const MONTH_DAYS = 31;

/**
 * La rejilla del calendario para los días del periodo (`firstDay` y una
 * cifra por día en `daily`) en `width` píxeles. Solo salen los días del
 * periodo, con celdas tan grandes como quepan: una semana es una fila de
 * siete, un mes sus cinco o seis semanas y tres meses o un año, una columna
 * por semana. Si un año no cabe, se quedan las semanas más recientes. El
 * nivel de color se calcula sobre lo que se ve.
 */
export function calendarLayout(firstDay: number, daily: readonly number[], width: number): CalendarLayout {
  if (daily.length <= 7) {
    const levels = quantileLevels(daily);
    const cols = Math.max(1, daily.length);
    return {
      kind: 'strip', cols, rows: daily.length === 0 ? 0 : 1, gap: GAP,
      cell: clamp(Math.floor((width - (cols - 1) * GAP) / cols), MONTH_MIN_CELL, STRIP_MAX_CELL),
      cells: daily.map((value, i) => ({ day: firstDay + i, value, level: levels[i] ?? 0, col: i, row: 0 })),
      max: Math.max(0, ...daily),
    };
  }
  const lastDay = firstDay + daily.length - 1;
  const start = firstDay - mondayIndex(firstDay);
  const totalWeeks = daily.length === 0 ? 0 : Math.floor((lastDay - start) / 7) + 1;
  const month = daily.length <= MONTH_DAYS;
  let cols: number;
  let rows: number;
  let cell: number;
  let from = firstDay;
  if (month) {
    cols = 7;
    rows = totalWeeks;
    cell = clamp(Math.floor((width - 6 * GAP) / 7), MONTH_MIN_CELL, MONTH_MAX_CELL);
  } else {
    rows = 7;
    const room = Math.max(0, width - CAL_LEFT);
    const fit = Math.max(1, Math.floor(room / (WEEKS_MIN_CELL + GAP)));
    cols = Math.min(totalWeeks, fit);
    // Las semanas que no caben se quitan por el principio.
    from = Math.max(firstDay, start + (totalWeeks - cols) * 7);
    cell = clamp(Math.floor(room / Math.max(1, cols)) - GAP, WEEKS_MIN_CELL, WEEKS_MAX_CELL);
  }
  const shown = daily.slice(from - firstDay);
  const levels = quantileLevels(shown);
  const gridStart = month ? start : from - mondayIndex(from);
  const cells = shown.map((value, i): CalendarCell => {
    const day = from + i;
    const week = Math.floor((day - gridStart) / 7);
    const weekday = mondayIndex(day);
    return { day, value, level: levels[i] ?? 0, col: month ? weekday : week, row: month ? week : weekday };
  });
  return { kind: month ? 'month' : 'weeks', cols, rows, cell, gap: GAP, cells, max: Math.max(0, ...shown) };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

// --- Eje de tiempo ---

/**
 * El tramo que marca el eje según el periodo: cada día con una semana, cada
 * semana (los lunes) con un mes, cada quincena con tres meses y cada mes con
 * un año. Devuelve una clave que cambia al pasar de un tramo al siguiente.
 */
function unitKey(range: TimeRange, day: number): number {
  const date = new Date(day * DAY_MS);
  const monthIndex = date.getUTCFullYear() * 12 + date.getUTCMonth();
  switch (range) {
    case '7d': return day;
    case '30d': return day - mondayIndex(day);
    case '90d': return monthIndex * 2 + (date.getUTCDate() >= 16 ? 1 : 0);
    case '365d': return monthIndex;
  }
}

/**
 * Qué puntos de una serie (instantes en orden) llevan fecha en el eje: el
 * primero de cada tramo (ver unitKey), y el primero de la serie solo si
 * empieza justo un tramo. Si no caben `maxTicks`, se queda uno de cada
 * tantos. Vale igual para puntos por hora, por día o por semana.
 */
export function timeTicks(times: readonly number[], range: TimeRange, maxTicks: number): number[] {
  const out: number[] = [];
  let previous: number | null = null;
  for (let i = 0; i < times.length; i++) {
    const day = purchaseDayOf(times[i]);
    const key = unitKey(range, day);
    const starts = i === 0 ? unitKey(range, day - 1) !== key : key !== previous;
    if (starts) out.push(i);
    previous = key;
  }
  const stride = Math.ceil(out.length / Math.max(1, maxTicks));
  return stride <= 1 ? out : out.filter((_, k) => k % stride === 0);
}

/** Cómo se escribe una fecha del eje: día de la semana con una semana, el mes solo con un año y si no, día y mes. */
export function tickFormat(range: TimeRange): Intl.DateTimeFormatOptions {
  if (range === '7d') return { weekday: 'short', day: 'numeric', timeZone: 'UTC' };
  if (range === '365d') return { month: 'short', timeZone: 'UTC' };
  return { day: 'numeric', month: 'short', timeZone: 'UTC' };
}

/** El instante con el que se escribe la fecha de un punto: su día de compra, a medianoche UTC (ver tickFormat). */
export function tickDate(time: number): number {
  return purchaseDayOf(time) * DAY_MS;
}

const HOUR_MS = 3_600_000;

/**
 * Cómo se escribe el momento de un punto en el cuadro de valores y en la
 * tabla, según el tramo de la serie: con la hora si es de menos de un día
 * («lun 24, 14:00» por horas; con el mes si va de seis en seis horas) y si
 * no, día de la semana, día y mes. Se escribe con pointDate.
 */
export function pointFormat(stepMs: number): Intl.DateTimeFormatOptions {
  if (stepMs < DAY_MS) {
    return {
      weekday: 'short', day: 'numeric', ...(stepMs > HOUR_MS ? { month: 'short' as const } : {}),
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC',
    };
  }
  return { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' };
}

/** El instante con el que se escribe un punto (ver pointFormat): su hora en UTC+1, como los días de compra. */
export function pointDate(time: number): number {
  return time + PURCHASE_OFFSET_MS;
}

// --- Curva suavizada ---

/** Un tramo de la curva entre dos puntos: sus dos puntos de control y el punto final. */
export type CurveSegment = { c1: [number, number]; c2: [number, number]; to: [number, number] };

// Pendiente de una tangente en cada extremo, a partir de la de su vecino.
function endSlope(h: number, secant: number, neighbour: number): number {
  return h ? (3 * secant - neighbour) / 2 : neighbour;
}

/**
 * Los tramos de una curva cúbica monótona que pasa por todos los puntos (x
 * en orden creciente), como la de Fritsch y Carlson: la pendiente en cada
 * punto se recorta para que entre dos puntos la curva no suba por encima del
 * mayor ni baje del menor. Así se ve fluida sin inventar picos ni valores
 * negativos, y una serie acumulada nunca baja.
 */
export function monotoneSegments(pts: readonly [number, number][]): CurveSegment[] {
  const n = pts.length;
  if (n < 2) return [];
  const h = pts.slice(1).map((p, i) => p[0] - pts[i][0]);
  const s = pts.slice(1).map((p, i) => (h[i] ? (p[1] - pts[i][1]) / h[i] : 0));
  const m = new Array<number>(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    const s0 = s[i - 1];
    const s1 = s[i];
    if (s0 * s1 <= 0) continue;
    const p = (s0 * h[i] + s1 * h[i - 1]) / (h[i - 1] + h[i]);
    m[i] = Math.sign(s0) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p));
  }
  if (n === 2) {
    m[0] = s[0];
    m[1] = s[0];
  } else {
    m[0] = endSlope(h[0], s[0], m[1]);
    m[n - 1] = endSlope(h[n - 2], s[n - 2], m[n - 2]);
  }
  return h.map((dx, i): CurveSegment => {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    return { c1: [x0 + dx / 3, y0 + (m[i] * dx) / 3], c2: [x1 - dx / 3, y1 - (m[i + 1] * dx) / 3], to: [x1, y1] };
  });
}

/** El trazado SVG de la curva de monotoneSegments, empezando en el primer punto. */
export function smoothPath(pts: readonly [number, number][]): string {
  if (pts.length === 0) return '';
  const f = (v: number) => v.toFixed(1);
  const head = `M${f(pts[0][0])},${f(pts[0][1])}`;
  return head + monotoneSegments(pts).map(({ c1, c2, to }) => `C${f(c1[0])},${f(c1[1])} ${f(c2[0])},${f(c2[1])} ${f(to[0])},${f(to[1])}`).join('');
}
