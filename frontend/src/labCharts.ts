// Lógica pura de las gráficas del laboratorio que dependen del periodo
// elegido: las marcas del eje de tiempo y el trazo de las líneas. Sin React:
// los componentes solo pintan lo que sale de aquí.
import type { TimeRange } from './api.ts';
import { mondayIndex } from './periodFigures.ts';

const DAY_MS = 86_400_000;
// Las fechas de compra se cuentan en hora fija UTC+1 (ver contract/signal.ts).
const PURCHASE_OFFSET_MS = 3_600_000;

/** Día de compra (días desde el 1-1-1970 en UTC+1) de un instante. */
export function purchaseDayOf(time: number): number {
  return Math.floor((time + PURCHASE_OFFSET_MS) / DAY_MS);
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
 * tantos. Vale igual para puntos por día o por semana.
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

/**
 * Cómo se escribe el día de un punto en el cuadro de valores y en la tabla:
 * día de la semana, día y mes (las series van por día de compra, sin hora).
 * Se escribe con pointDate.
 */
export const POINT_FORMAT: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' };

/** El instante con el que se escribe un punto (ver POINT_FORMAT): su hora en UTC+1, como los días de compra. */
export function pointDate(time: number): number {
  return time + PURCHASE_OFFSET_MS;
}

// --- Media móvil ---

/** Ventana de la media móvil: 7 días, como el plazo para publicar una compra. */
export const MOVING_WINDOW_MS = 7 * DAY_MS;

/**
 * Si la media móvil tiene sentido en el periodo: solo con cuatro semanas por
 * días. Con una semana (siete puntos) sería un solo valor, y con tres meses o
 * un año los puntos ya son semanas (ver chartMode).
 */
export function movingAverageFits(range: TimeRange): boolean {
  return range === '30d';
}

/**
 * Media móvil hacia atrás de una serie por tramos ([instante, valor]): cada
 * punto pasa a ser la media de los puntos de la ventana que acaba en él
 * (instantes en (t - windowMs, t]). Conserva los instantes, así que el eje no
 * cambia, y sigue siendo un valor por tramo, no una suma de la ventana. Al
 * principio, donde la ventana no se llena, promedia los puntos que haya.
 */
export function movingAverage(points: readonly [number, number][], windowMs: number): [number, number][] {
  let from = 0;
  let sum = 0;
  return points.map(([time, value], i): [number, number] => {
    sum += value;
    while (points[from][0] <= time - windowMs) sum -= points[from++][1];
    return [time, sum / (i - from + 1)];
  });
}

// --- Puntos por semana ---

/**
 * Cómo pinta sus puntos la gráfica de actividad: por día de compra con una
 * semana o cuatro (o en media móvil con cuatro, si se pide), y por semanas
 * con tres meses o un año, que día a día serían demasiados puntos.
 */
export type ChartMode = 'day' | 'average' | 'week';

export function chartMode(range: TimeRange, smooth: boolean): ChartMode {
  if (range === '90d' || range === '365d') return 'week';
  return smooth && movingAverageFits(range) ? 'average' : 'day';
}

/**
 * Suma una serie por días ([instante, valor], un punto por día de compra)
 * de 7 en 7 empezando por el final, así que la última semana acaba hoy (los
 * periodos son de semanas enteras: cada semana se compara con la misma del
 * periodo anterior). Cada punto lleva el instante de su primer día; si la
 * serie no es de semanas enteras (un contrato reciente), la primera se queda
 * corta.
 */
export function weeklyPoints(days: readonly [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  for (let end = days.length; end > 0; end -= 7) {
    const start = Math.max(0, end - 7);
    let sum = 0;
    for (let i = start; i < end; i++) sum += days[i][1];
    out.unshift([days[start][0], sum]);
  }
  return out;
}

/** Los puntos que pinta la gráfica de actividad a partir de los de cada día (ver chartMode). */
export function activityPoints(days: readonly [number, number][], mode: ChartMode): [number, number][] {
  if (mode === 'week') return weeklyPoints(days);
  if (mode === 'average') return movingAverage(days, MOVING_WINDOW_MS);
  return [...days];
}

// --- Previsión del siguiente paso ---

/**
 * Días de compra aún abiertos: hoy y los 6 anteriores. Una compra sin fecha
 * suma 1/7 a cada uno de los 7 días que acaban en el de su publicación, así
 * que un día puede seguir subiendo hasta que han pasado 7. La previsión no
 * los usa: solo las semanas cerradas, anteriores a ellos.
 */
export const OPEN_DAYS = 7;
/** Semanas cerradas (anteriores a los días abiertos) que dan lo normal de cada día de la semana. */
export const FORECAST_WEEKS = 4;
/** De ellas, las más recientes, que dicen si el nivel va subiendo o bajando. */
export const TREND_WEEKS = 2;
// El ajuste por tendencia no baja de la mitad: un par de semanas flojas no hunden la previsión. Hacia
// arriba no hace falta límite: con 2 semanas de 4 no puede pasar del doble.
const TREND_MIN = 0.5;

/**
 * Las semanas cerradas de una serie por días cuyo último valor es hoy: las
 * FORECAST_WEEKS (o las que haya) justo antes de los OPEN_DAYS abiertos.
 * Da dónde acaban, cuántas son y la tendencia: la media semanal de las
 * TREND_WEEKS más recientes entre la de todas (1 si todas suman cero), como
 * poco TREND_MIN. null si no hay ni una.
 */
function closedWeeks(values: readonly number[]): { end: number; weeks: number; weekMean: number; trend: number } | null {
  const end = values.length - Math.min(OPEN_DAYS, values.length);
  const weeks = Math.min(FORECAST_WEEKS, Math.floor(end / 7));
  if (weeks === 0) return null;
  // Suma de cada semana cerrada, de la más reciente (0) hacia atrás.
  const weekSums = Array.from({ length: weeks }, (_, w) => {
    let sum = 0;
    for (let i = end - 7 * (w + 1); i < end - 7 * w; i++) sum += values[i];
    return sum;
  });
  const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const weekMean = mean(weekSums);
  const recent = mean(weekSums.slice(0, Math.min(TREND_WEEKS, weeks)));
  return { end, weeks, weekMean, trend: weekMean > 0 ? Math.max(TREND_MIN, recent / weekMean) : 1 };
}

/**
 * Lo previsto para mañana en una serie por días cuyo último valor es hoy:
 *
 *   mañana = media del mismo día de la semana en las semanas cerradas × tendencia
 *
 * (ver closedWeeks). Ese día de la semana cayó 7 días antes de mañana en un
 * día aún abierto, así que se toma 14, 21... días antes. null si no hay ni
 * una semana cerrada.
 */
export function nextDayForecast(values: readonly number[]): number | null {
  const closed = closedWeeks(values);
  if (!closed) return null;
  const tomorrow = values.length;
  let sum = 0;
  for (let m = 1; m <= closed.weeks; m++) sum += values[tomorrow - 7 * (m + 1)];
  return (sum / closed.weeks) * closed.trend;
}

/**
 * Lo previsto para la semana que empieza mañana: la suma de lo previsto para
 * cada uno de sus 7 días, que es la media semanal de las semanas cerradas ×
 * tendencia. null si no hay ni una semana cerrada.
 */
export function nextWeekForecast(values: readonly number[]): number | null {
  const closed = closedWeeks(values);
  return closed && closed.weekMean * closed.trend;
}

/**
 * El punto previsto de la gráfica de actividad, un paso más allá del último
 * de activityPoints(days, mode): mañana por días y en media móvil, la
 * semana que empieza mañana por semanas (la última acaba hoy). Su instante
 * es el del último día más uno en los tres casos.
 *
 * `history` es la serie con la que se prevé, que acaba el mismo día que
 * `days` y puede ser más larga (con una semana, `days` no llega a tener
 * semanas cerradas). En media móvil, el valor es la media de los 7 días que
 * acaban mañana con mañana ya previsto, la misma cuenta que la de los demás
 * puntos, así la línea sigue sin saltos (los días abiertos aún pueden subir,
 * igual que en los puntos de hoy). null si no hay con qué prever.
 */
export function chartForecast(days: readonly [number, number][], mode: ChartMode, history: readonly [number, number][] = days): [number, number] | null {
  if (days.length === 0) return null;
  const values = history.map(([, v]) => v);
  const value = mode === 'week' ? nextWeekForecast(values) : nextDayForecast(values);
  if (value === null) return null;
  const time = days[days.length - 1][0] + DAY_MS;
  if (mode === 'average') return movingAverage([...days, [time, value]], MOVING_WINDOW_MS)[days.length];
  return [time, value];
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
