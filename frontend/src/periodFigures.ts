import { CATEGORIES, CATEGORY_STATE_KEY, SUBCATEGORIES, type AegisState, type Category, type DatePeriod, type History, type PurchaseDates, type TimeRange } from './api.ts';

export type PeriodFigures = {
  /** Señales del periodo, todas, como los contadores del contrato. */
  total: number;
  /** Variación frente al periodo anterior, o null si no se puede comparar. */
  change: number | null;
  /** Señales de la carga de datos de demo dentro del periodo. */
  demo: number;
  /** Por categoría, de la que más señales tiene a la que menos. */
  categories: { category: Category; count: number; change: number | null }[];
};

/**
 * Las cifras de un periodo (GET /history) frente al anterior, las mismas en
 * el mercado y en el informe de la tienda. Si en alguno de los dos periodos
 * hay una carga de datos de demo no se comparan: miles de señales de golpe
 * falsearían la variación.
 */
export function periodFigures(data: History): PeriodFigures {
  const demo = Number(data.demo?.current ?? 0);
  const comparable = demo === 0 && Number(data.demo?.previous ?? 0) === 0 && data.totals.previous !== null;
  const change = (now: number, before: number) => (comparable && before > 0 ? (now - before) / before : null);
  const total = Number(data.totals.current.totalSignals ?? 0);
  const categories = CATEGORIES.map(category => {
    const key = CATEGORY_STATE_KEY[category];
    const count = Number(data.totals.current[key] ?? 0);
    return { category, count, change: change(count, Number(data.totals.previous?.[key] ?? 0)) };
  }).sort((a, b) => b.count - a.count);
  return { total, change: change(total, Number(data.totals.previous?.totalSignals ?? 0)), demo, categories };
}

/** Un contador de lo compartido (tramo, día de la semana...) en el periodo, y su variación. */
export type SharedFigure<F extends string> = { field: F; count: number; change: number | null };

/**
 * Los contadores de una familia de lo compartido (ver AMOUNT_FIELDS y
 * compañía en api.ts) en el periodo, en su orden, con la misma regla de
 * comparación que periodFigures.
 */
export function sharedFigures<F extends keyof AegisState>(data: History, fields: readonly F[]): SharedFigure<F>[] {
  const comparable = Number(data.demo?.current ?? 0) === 0 && Number(data.demo?.previous ?? 0) === 0 && data.totals.previous !== null;
  return fields.map(field => {
    const count = Number(data.totals.current[field] ?? 0);
    const before = Number(data.totals.previous?.[field] ?? 0);
    return { field, count, change: comparable && before > 0 ? (count - before) / before : null };
  });
}

/** Lo comprado por fecha de compra en el periodo frente al anterior. */
export type DateFigures = {
  /** Unidades con fecha de compra dentro del periodo. */
  total: number;
  /** Variación frente a los mismos días justo antes, o null si entonces no hubo ninguna. */
  change: number | null;
  /** Unidades de cada día del periodo, como [medianoche UTC del día, unidades], para la minigráfica. */
  daily: [number, number][];
};

const DAY_MS = 86_400_000;

/**
 * Las unidades por fecha de compra (GET /history, `dates`), o null si no
 * vienen. La carga de datos de demo no tiene fecha de compra, así que aquí
 * no estorba a la comparación.
 */
export function dateFigures(data: History): DateFigures | null {
  const dates = data.dates;
  if (!dates) return null;
  const total = Number(dates.current.total);
  const before = Number(dates.previous.total);
  return {
    total,
    change: before > 0 ? (total - before) / before : null,
    daily: dates.current.daily.map((units, i): [number, number] => [(dates.current.firstDay + i) * DAY_MS, units]),
  };
}

/**
 * Tramo de las gráficas grandes: el de los puntos de la serie del backend
 * (History.step: siempre un día de compra). Con un backend que no lo dice,
 * la separación entre sus dos primeros puntos.
 */
export function chartStep(data: Pick<History, 'current' | 'step'>): number {
  if (data.step && data.step > 0) return data.step;
  const [a, b] = data.current;
  return a && b && b[0] > a[0] ? b[0] - a[0] : DAY_MS;
}

/** Tramo de las minigráficas: de día en día, y de semana en semana a partir de 3 meses. */
export function bucketDays(range: TimeRange): 1 | 7 {
  return range === '90d' || range === '365d' ? 7 : 1;
}

/**
 * Lo que sube una serie acumulada (puntos [instante, total]) en cada tramo
 * de `bucketMs`, contando desde el primer punto: un punto por tramo, en su
 * principio. Lo que sube entre dos puntos cuenta en el tramo del segundo.
 */
export function perBucket(points: readonly [number, number][], bucketMs: number): [number, number][] {
  if (points.length === 0) return [];
  const t0 = points[0][0];
  const last = Math.max(0, Math.floor((points[points.length - 1][0] - t0 - 1) / bucketMs));
  const sums = new Array<number>(last + 1).fill(0);
  for (let i = 1; i < points.length; i++) {
    const k = Math.min(last, Math.floor((points[i][0] - t0 - 1) / bucketMs));
    sums[Math.max(0, k)] += points[i][1] - points[i - 1][1];
  }
  return sums.map((v, k): [number, number] => [t0 + k * bucketMs, v]);
}

/** Día de la semana de un día de compra (días desde el 1-1-1970, que fue jueves): 0 lunes ... 6 domingo. */
export function mondayIndex(day: number): number {
  return (((day + 3) % 7) + 7) % 7;
}

/**
 * Nivel de cada valor para teñir un calendario o un mapa de calor: 0 si es
 * cero y, si no, de 1 a `levels` según sus cuantiles entre los que no son
 * cero (así unos pocos días muy altos no dejan todo lo demás en blanco).
 * Si todos los que no son cero valen lo mismo, todos son el máximo y van al
 * último nivel: con pocos datos, en el primero apenas se distinguían del cero.
 */
export function quantileLevels(values: readonly number[], levels = 5): number[] {
  const sorted = values.filter(v => v > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return values.map(() => 0);
  if (sorted[0] === sorted[sorted.length - 1]) return values.map(v => (v <= 0 ? 0 : levels));
  const cuts = Array.from({ length: levels - 1 }, (_, i) => sorted[Math.floor(((i + 1) / levels) * (sorted.length - 1))]);
  return values.map(v => (v <= 0 ? 0 : 1 + cuts.filter(c => v > c).length));
}

/** Nombre del contador de una subcategoría (shoes es signalsShoes). */
function subField(sub: string): keyof AegisState {
  return ('signals' + sub[0].toUpperCase() + sub.slice(1)) as keyof AegisState;
}

/** Una píldora de tendencias del informe: nombre, cifra y variación frente al periodo anterior. */
export type TrendChip = { name: string; count: string; change: number | null };

/**
 * Lee una entrada de tendencias del agente («Camisetas: 245») y le pone la
 * variación de su subcategoría con la misma regla que el resto de cifras
 * (sharedFigures). Si el nombre no es el de una subcategoría, sin variación;
 * si no tiene la forma «Nombre: N», null y se enseña tal cual.
 */
export function trendChip(item: string, data: History | null, labels: Record<string, string>): TrendChip | null {
  const match = /^(.+?):\s*(\d[\d.,\s]*)$/.exec(item.trim());
  if (!match) return null;
  const name = match[1].trim();
  const count = match[2].trim();
  const sub = Object.keys(labels).find(k => labels[k].toLowerCase() === name.toLowerCase());
  const change = sub && data ? sharedFigures(data, [subField(sub)])[0].change : null;
  return { name, count, change };
}

/**
 * Las unidades por fecha de compra de una sola categoría, sumando sus
 * subcategorías (dailyBySub). null si el backend no las sirve por
 * subcategoría: entonces no se puede filtrar.
 */
export function datesForCategory(dates: PurchaseDates, category: Category): PurchaseDates | null {
  const one = (p: DatePeriod): DatePeriod | null => {
    if (!p.dailyBySub) return null;
    const daily = p.daily.map(() => 0);
    const units: DatePeriod['units'] = {};
    let total = 0;
    for (const sub of SUBCATEGORIES[category]) {
      const field = subField(sub);
      const values = p.dailyBySub[field];
      if (!values) continue;
      values.forEach((v, i) => { daily[i] += v; });
      const sum = values.reduce((a, b) => a + b, 0);
      units[field] = String(sum);
      total += sum;
    }
    return { firstDay: p.firstDay, lastDay: p.lastDay, units, total: String(total), daily };
  };
  const current = one(dates.current);
  const previous = one(dates.previous);
  return current && previous ? { today: dates.today, current, previous } : null;
}

/** Unidades por día de la semana de compra (0 lunes ... 6 domingo) de una serie diaria que empieza en `firstDay`. */
export function weekdayUnits(firstDay: number, daily: readonly number[]): number[] {
  const out = [0, 0, 0, 0, 0, 0, 0];
  daily.forEach((v, i) => { out[mondayIndex(firstDay + i)] += v; });
  return out;
}

/** Unidades por día de compra para el calendario: de `first` a `dates.today`, null donde no hay dato. */
export type CalendarSeries = { first: number; values: (number | null)[] };

/**
 * Une las series que hay para pintar el calendario entero: los días del periodo
 * actual salen de `dates`; los demás, de su periodo anterior si lo cubre y, si
 * no, de la serie larga (`background`, por ejemplo la de 365 días). Sin dato,
 * null. Sin serie larga, solo lo que cubren los dos periodos de `dates`.
 */
export function calendarSeries(dates: PurchaseDates, background: PurchaseDates | null): CalendarSeries {
  const today = dates.current.lastDay;
  const first = Math.min(dates.previous.firstDay, background ? background.previous.firstDay : Infinity);
  const from = (p: DatePeriod, day: number): number | null => (day >= p.firstDay && day <= p.lastDay ? p.daily[day - p.firstDay] ?? null : null);
  const values: (number | null)[] = [];
  for (let day = first; day <= today; day++) {
    const own = day >= dates.current.firstDay ? from(dates.current, day) : from(dates.previous, day);
    values.push(own ?? (day >= dates.current.firstDay || !background ? null : from(background.current, day) ?? from(background.previous, day)));
  }
  return { first, values };
}

/** El máximo de los días con dato, para la leyenda (los mismos valores que dan los niveles). */
export function calendarMax(series: CalendarSeries): number {
  return Math.max(0, ...series.values.map(v => v ?? 0));
}
