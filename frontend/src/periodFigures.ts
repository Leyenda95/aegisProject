import { CATEGORIES, CATEGORY_STATE_KEY, type AegisState, type Category, type History } from './api.ts';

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
