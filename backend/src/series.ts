// Cálculos sobre la lista de instantáneas del contrato que guarda history.ts
// (los contadores tras cada transacción, o tras la última de cada hora en el
// historial antiguo): qué cambió en cada transacción, cuánto viene de las
// cargas de datos de demo y las series por periodo de las gráficas. No tiene
// estado propio, así se puede probar con listas inventadas.
import type { AegisState } from './contract.js';

export type TimeRange = '7d' | '30d' | '90d' | '365d';

export const RANGE_DAYS: Record<TimeRange, number> = { '7d': 7, '30d': 30, '90d': 90, '365d': 365 };
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

// Separación entre los puntos de una serie: la menor de estas que no pase de
// MAX_POINTS (y un día si ninguna cabe). Con los periodos enteros sale una
// hora con una semana (168 puntos), seis horas con un mes (120), un día con
// tres meses (90) y también un día con un año (365): un tramo de dos o tres
// días se cruzaría con la semana y dibujaría dientes que no existen, y uno de
// una semana dejaría solo 52 puntos. Siempre horas enteras: del historial
// antiguo solo queda el estado al final de cada hora (ver
// trackContractHistory), y en esos instantes es exacto.
const STEPS_MS = [HOUR_MS, 6 * HOUR_MS, DAY_MS];
const MAX_POINTS = 200;

// Las transacciones que se miran como mucho al buscar las últimas con
// cambios: más atrás todo está compactado por horas.
const RECENT_SCAN = 500;

export const COUNTER_FIELDS = [
  'signalsElectronics', 'signalsFashion', 'signalsFood', 'signalsSports', 'signalsHome', 'signalsOther',
  'signalsMobile', 'signalsTablet', 'signalsComputer', 'signalsCamera', 'signalsAudio', 'signalsGaming',
  'signalsShoes', 'signalsTops', 'signalsBottoms', 'signalsAccessories', 'signalsOuterwear',
  'signalsGroceries', 'signalsRestaurant', 'signalsCafes', 'signalsFastfood', 'signalsLocalshops',
  'signalsEquipment', 'signalsClothing', 'signalsFootwear', 'signalsSupplements',
  'signalsFurniture', 'signalsAppliances', 'signalsDecor', 'signalsTools',
  'totalSignals', 'campaignCount', 'isSeeded',
  // Lo que el cliente elige compartir además de los productos (ver SharedCounters).
  'ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300',
  'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
  'age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus',
  'avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300',
] as const satisfies readonly (keyof AegisState)[];

type CounterField = typeof COUNTER_FIELDS[number];

// Que no falte ningún contador de AegisState: uno nuevo sin añadir aquí no
// llegaría a /state, /history ni /events (error de compilación).
const allCounters: [Exclude<keyof AegisState, CounterField>] extends [never] ? true : never = true;
void allCounters;

// Contadores que no son compras: se toman del estado actual, restarlos no
// tiene sentido.
export const NON_PURCHASE_FIELDS = new Set<string>(['campaignCount', 'isSeeded']);

const SIGNAL_FIELDS = COUNTER_FIELDS.filter((f) => !NON_PURCHASE_FIELDS.has(f));

export const ZERO_COUNTERS = Object.fromEntries(COUNTER_FIELDS.map((f) => [f, 0n])) as AegisState;

export type Snapshot = {
  height: number;
  timestamp: number;
  state: AegisState;
  /**
   * Lo que han sumado hasta aquí las cargas de datos de demo (el circuito
   * seed): miles de señales de golpe que no son actividad del mercado. Las
   * series las cuentan, como los contadores, pero lo dicen (History.demo).
   */
  seeded: AegisState;
  /**
   * La instantánea anterior de la lista es la transacción justo anterior en
   * la cadena: la diferencia entre las dos es exactamente lo que hizo esta.
   * Falso cuando entre medias se descartaron otras (compactación por horas).
   */
  exact: boolean;
};

/** Contadores en texto para el JSON (BigInt no se puede serializar). */
export type Counts = Partial<Record<CounterField, string>>;

export function toCounts(state: AegisState): Counts {
  return Object.fromEntries(COUNTER_FIELDS.map((f) => [f, state[f].toString()]));
}

/** Lo contrario de toCounts; los contadores que falten, a cero. */
export function fromCounts(counts: Counts): AegisState {
  return Object.fromEntries(COUNTER_FIELDS.map((f) => [f, BigInt(counts[f] ?? 0)])) as AegisState;
}

/** Los contadores que cambian de `before` a `after`, con la diferencia. */
export function deltaCounts(after: AegisState, before: AegisState): Counts {
  const delta: Counts = {};
  for (const f of COUNTER_FIELDS) {
    const d = after[f] - before[f];
    if (d !== 0n) delta[f] = d.toString();
  }
  return delta;
}

/**
 * Lo sumado por las cargas de datos de demo hasta `state`, sabiendo la
 * instantánea anterior. Una carga se reconoce porque sube isSeeded. En el
 * historial compactado por horas cuenta como carga todo lo de esa hora: las
 * cargas se hacen al montar la demo, sin compras alrededor.
 */
export function seededAfter(prev: Snapshot | undefined, state: AegisState): AegisState {
  const before = prev?.state ?? ZERO_COUNTERS;
  const seeded = prev?.seeded ?? ZERO_COUNTERS;
  if (state.isSeeded <= before.isSeeded) return seeded;
  const next = { ...seeded };
  for (const f of SIGNAL_FIELDS) next[f] += state[f] - before[f];
  return next;
}

/** La última instantánea hasta ese momento, o undefined si el contrato aún no existía. */
export function snapshotAt(snapshots: readonly Snapshot[], time: number): Snapshot | undefined {
  // Búsqueda binaria: la lista va en orden de llegada, que es el de los bloques.
  let lo = 0;
  let hi = snapshots.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (snapshots[mid].timestamp <= time) lo = mid + 1;
    else hi = mid;
  }
  return lo > 0 ? snapshots[lo - 1] : undefined;
}

/** Contadores en ese momento: los de la última transacción hasta entonces, o todo a cero antes del despliegue. */
function stateAt(snapshots: readonly Snapshot[], time: number): AegisState {
  return snapshotAt(snapshots, time)?.state ?? ZERO_COUNTERS;
}

function periodCounts(end: AegisState, start: AegisState): Counts {
  return Object.fromEntries(SIGNAL_FIELDS.map((f) => [f, (end[f] - start[f]).toString()]));
}

/** Señales de las cargas de datos de demo entre dos momentos. */
function seededBetween(snapshots: readonly Snapshot[], start: number, end: number): string {
  const seeded = (t: number) => snapshotAt(snapshots, t)?.seeded.totalSignals ?? 0n;
  return (seeded(end) - seeded(start)).toString();
}

export type History = {
  range: TimeRange;
  /** Principio y final (ahora) del periodo, en ms. */
  from: number;
  to: number;
  /** Duración del periodo. La serie del anterior va desplazada esto hacia delante, para pintarla encima. */
  span: number;
  /** Separación entre los puntos de la serie (ver periodGrid): el tramo de las gráficas por tramo. */
  step: number;
  /** Primera transacción del contrato (su despliegue), o null si no hay ninguna. */
  since: number | null;
  /** Señales acumuladas desde `from`, como [instante, señales]. Todas, como los contadores del contrato. */
  current: [number, number][];
  /** Lo mismo en el periodo anterior, en los mismos instantes; null si el contrato no existía en todo ese periodo. */
  previous: [number, number][] | null;
  /** Señales por contador en el periodo y en el anterior. */
  totals: { current: Counts; previous: Counts | null };
  /**
   * De ellas, las de una carga de datos de demo (miles de golpe al montar la
   * demo): la web lo dice y no compara periodos cuando hay alguna, porque la
   * comparación saldría falseada.
   */
  demo: { current: string; previous: string | null };
  /**
   * Unidades acumuladas de cada contador de categoría y subcategoría desde
   * `from`, en los mismos instantes que `current` (y en el periodo anterior,
   * en los de `previous`): la serie en el tiempo de cada fila del mercado.
   */
  counters: { current: Partial<Record<ProductField, number[]>>; previous: Partial<Record<ProductField, number[]>> | null };
};

/** Contadores de categoría y de subcategoría: los que tienen serie propia en History.counters. */
export const PRODUCT_FIELDS = COUNTER_FIELDS.filter((f) => f.startsWith('signals')) as ProductField[];
export type ProductField = Extract<CounterField, `signals${string}`>;

/**
 * La serie acumulada de cada contador de producto, punto a punto, desde la
 * base `start`. Solo los que suben en algún momento: los que se quedan a
 * cero no viajan.
 */
function counterSeries(states: readonly AegisState[], start: AegisState): Partial<Record<ProductField, number[]>> {
  const out: Partial<Record<ProductField, number[]>> = {};
  for (const f of PRODUCT_FIELDS) {
    const values = states.map((st) => Number(st[f] - start[f]));
    if (values.some((v) => v !== 0)) out[f] = values;
  }
  return out;
}

/**
 * Rejilla de la serie de un periodo: su principio (`from`, desde donde
 * cuentan los contadores del periodo), el paso entre puntos y el último
 * punto entero. Los puntos caen en horas enteras de UTC+1, como los días de
 * compra: con un paso de seis horas o de un día, cada tramo empieza a las
 * 0:00, 6:00, 12:00 o 18:00 de ese día. Si el contrato (desplegado en
 * `since`) es más nuevo que el periodo, empieza en su despliegue.
 */
export function periodGrid(since: number | null, range: TimeRange, now: number): { from: number; step: number; gridEnd: number } {
  const span = RANGE_DAYS[range] * DAY_MS;
  const start = since !== null ? Math.max(since, now - span) : now - span;
  const step = STEPS_MS.find((s) => (now - start) / s <= MAX_POINTS) ?? DAY_MS;
  const align = (t: number) => Math.floor((t + PURCHASE_DAY_OFFSET_MS) / step) * step - PURCHASE_DAY_OFFSET_MS;
  const gridEnd = align(now);
  const from = since !== null && since > gridEnd - span
    ? Math.min(align(since), gridEnd)
    : gridEnd - span;
  return { from, step, gridEnd };
}

/**
 * Serie de un periodo para las gráficas: las señales acumuladas desde que
 * empieza, punto a punto, y lo mismo en el periodo anterior para comparar.
 * Si el contrato es más nuevo que el periodo, la serie empieza en su despliegue.
 */
export function buildHistory(snapshots: readonly Snapshot[], range: TimeRange, now: number): History {
  const span = RANGE_DAYS[range] * DAY_MS;
  const since = snapshots[0]?.timestamp ?? null;
  const { from, step, gridEnd } = periodGrid(since, range, now);

  const times: number[] = [];
  for (let t = from; t <= gridEnd; t += step) times.push(t);
  if (now > gridEnd) times.push(now);

  const total = (t: number) => stateAt(snapshots, t).totalSignals;
  const base = total(from);
  const current = times.map((t): [number, number] => [t, Number(total(t) - base)]);
  const statesNow = times.map((t) => stateAt(snapshots, t));

  // El periodo anterior acaba donde empieza este. El último punto de este (ahora)
  // cae un poco más allá de un periodo entero, y ahí el anterior ya no sube.
  const prevFrom = from - span;
  const hasPrevious = since !== null && since <= prevFrom;
  const prevBase = total(prevFrom);
  const previous = hasPrevious
    ? times.map((t): [number, number] => [t, Number(total(Math.min(t - span, from)) - prevBase)])
    : null;

  const atFrom = stateAt(snapshots, from);
  const statesBefore = hasPrevious ? times.map((t) => stateAt(snapshots, Math.min(t - span, from))) : null;
  return {
    range,
    from,
    to: now,
    span,
    step,
    since,
    current,
    previous,
    totals: {
      current: periodCounts(stateAt(snapshots, now), atFrom),
      previous: hasPrevious ? periodCounts(atFrom, stateAt(snapshots, prevFrom)) : null,
    },
    demo: {
      current: seededBetween(snapshots, from, now),
      previous: hasPrevious ? seededBetween(snapshots, prevFrom, from) : null,
    },
    counters: {
      current: counterSeries(statesNow, atFrom),
      previous: statesBefore ? counterSeries(statesBefore, stateAt(snapshots, prevFrom)) : null,
    },
  };
}

/**
 * Deja solo la última transacción de cada hora en lo anterior a `cutoff`,
 * como el historial antiguo al cargarlo (ver trackContractHistory). Las
 * series se calculan en horas enteras, así que no pierden nada, y la memoria
 * y el fichero guardado no crecen sin límite. Lo posterior queda entero.
 */
export function compactSnapshots(snapshots: readonly Snapshot[], cutoff: number): Snapshot[] {
  const hourOf = (ts: number) => Math.floor(ts / HOUR_MS);
  const result: Snapshot[] = [];
  let dropped = false;
  for (let i = 0; i < snapshots.length; i++) {
    const s = snapshots[i];
    const next = snapshots[i + 1];
    if (s.timestamp < cutoff && next && hourOf(next.timestamp) === hourOf(s.timestamp)) {
      dropped = true;
      continue;
    }
    // Si se ha quitado la de antes, la diferencia con la anterior ya no es solo lo de esta.
    result.push(dropped && s.exact ? { ...s, exact: false } : s);
    dropped = false;
  }
  return result;
}

const FILE_VERSION = 1;

type SavedHistory = {
  version: number;
  contractAddress: string;
  fields: string[];
  /** Una fila por instantánea: bloque, fecha, exacta (1/0) y los contadores en el orden de `fields`. */
  rows: (number | string)[][];
  /** Lo sumado por las cargas de demo, solo en las filas donde cambia. */
  seeded: Record<number, string[]>;
};

/** El historial en texto, para guardarlo en disco (ver history.ts). */
export function serializeSnapshots(contractAddress: string, snapshots: readonly Snapshot[]): string {
  const saved: SavedHistory = { version: FILE_VERSION, contractAddress, fields: [...COUNTER_FIELDS], rows: [], seeded: {} };
  let seeded = ZERO_COUNTERS;
  snapshots.forEach((s, i) => {
    saved.rows.push([s.height, s.timestamp, s.exact ? 1 : 0, ...COUNTER_FIELDS.map((f) => s.state[f].toString())]);
    if (s.seeded !== seeded) {
      saved.seeded[i] = COUNTER_FIELDS.map((f) => s.seeded[f].toString());
      seeded = s.seeded;
    }
  });
  return JSON.stringify(saved);
}

/** Lo contrario de serializeSnapshots; null si el formato no es el de ahora. */
export function parseSnapshots(text: string): { contractAddress: string; snapshots: Snapshot[] } | null {
  const saved = JSON.parse(text) as SavedHistory;
  if (saved.version !== FILE_VERSION || saved.fields.join() !== COUNTER_FIELDS.join()) return null;
  const toCounters = (values: (number | string)[]) =>
    Object.fromEntries(COUNTER_FIELDS.map((f, k) => [f, BigInt(values[k])])) as AegisState;
  let seeded = ZERO_COUNTERS;
  const snapshots = saved.rows.map((row, i): Snapshot => {
    if (saved.seeded[i]) seeded = toCounters(saved.seeded[i]);
    const [height, timestamp, exact, ...counters] = row;
    return { height: Number(height), timestamp: Number(timestamp), exact: exact === 1, state: toCounters(counters), seeded };
  });
  return { contractAddress: saved.contractAddress, snapshots };
}

export type Change = { height: number; timestamp: number; delta: Counts };

/**
 * Las últimas transacciones que cambiaron algún contador, de la más nueva a
 * la más vieja. Se para en la primera de la que no se sabe qué hizo sola
 * (ver Snapshot.exact): más atrás está compactado por horas y la lista
 * tendría huecos que no se ven, como si no hubiera habido nada entre medias.
 */
export function recentChanges(snapshots: readonly Snapshot[], limit: number): Change[] {
  const recent: Change[] = [];
  const stop = Math.max(1, snapshots.length - RECENT_SCAN);
  for (let i = snapshots.length - 1; i >= stop && recent.length < limit; i--) {
    const s = snapshots[i];
    const delta = deltaCounts(s.state, snapshots[i - 1].state);
    if (Object.keys(delta).length === 0) continue;
    if (!s.exact) break;
    recent.push({ height: s.height, timestamp: s.timestamp, delta });
  }
  return recent;
}

// --- Unidades por día de compra (unitsByDay) ---
//
// Quien comparte la fecha suma sus unidades en el día de la compra (el del
// recibo sellado, en hora fija UTC+1), no en el de la señal. El mapa del
// contrato ya es acumulado y va por día de compra, así que el estado actual
// basta para cualquier periodo: no hace falta historial ni guardar nada.
// Los días recientes aún pueden crecer, porque una compra se puede publicar
// más tarde.

/** Desfase del día de compra respecto a UTC, el mismo que el contrato (UTC+1). */
export const PURCHASE_DAY_OFFSET_MS = HOUR_MS;

/** Paso entre días en las claves de unitsByDay (clave = día * 32 + subcategoría, ver contract/signal.ts). */
const DAY_KEY_STRIDE = 32n;

/**
 * Contador de productos de cada subcategoría, en el orden del enum
 * Subcategory del contrato (su índice es la subcategoría de la clave).
 * contract.test.ts comprueba que el orden coincide.
 */
export const SUBCATEGORY_FIELDS = [
  'signalsMobile', 'signalsTablet', 'signalsComputer', 'signalsCamera', 'signalsAudio', 'signalsGaming',
  'signalsShoes', 'signalsTops', 'signalsBottoms', 'signalsAccessories', 'signalsOuterwear',
  'signalsGroceries', 'signalsRestaurant', 'signalsCafes', 'signalsFastfood', 'signalsLocalshops',
  'signalsEquipment', 'signalsClothing', 'signalsFootwear', 'signalsSupplements',
  'signalsFurniture', 'signalsAppliances', 'signalsDecor', 'signalsTools',
  'signalsOther',
] as const satisfies readonly CounterField[];

export type SubcategoryField = typeof SUBCATEGORY_FIELDS[number];

/**
 * Días que se sirven, contados hacia atrás desde hoy: dos periodos del más
 * largo (el actual y el anterior). La tienda pone la fecha del recibo que
 * quiera (el contrato aún no la ata a la hora del sellado), así que el mapa
 * puede tener días de cualquier año: lo que caiga fuera de esta ventana, o
 * más allá de mañana, no se guarda ni se sirve.
 */
export const DATE_WINDOW_DAYS = 2 * Math.max(...Object.values(RANGE_DAYS));

/** Día de compra (días desde el 1-1-1970 en UTC+1) de un instante en ms. */
export function purchaseDayOf(ms: number): number {
  return Math.floor((ms + PURCHASE_DAY_OFFSET_MS) / DAY_MS);
}

/** Primer instante (ms, UTC) de un día de compra. */
export function purchaseDayStart(day: number): number {
  return day * DAY_MS - PURCHASE_DAY_OFFSET_MS;
}

/** Unidades de unitsByDay ya filtradas: por día de compra, las de cada subcategoría (índice del enum). */
export type DayUnits = ReadonlyMap<number, readonly bigint[]>;

/**
 * Lo que se queda de las entradas de unitsByDay (clave y unidades): solo los
 * días entre `today - DATE_WINDOW_DAYS + 1` y `today + 1` (mañana, por si el
 * reloj de la tienda va algo adelantado) y subcategorías que existen.
 */
export function dayUnitsFrom(entries: Iterable<readonly [bigint, bigint]>, today: number): DayUnits {
  const first = BigInt(today - DATE_WINDOW_DAYS + 1);
  const last = BigInt(today + 1);
  const days = new Map<number, bigint[]>();
  for (const [key, units] of entries) {
    const day = key / DAY_KEY_STRIDE;
    const sub = Number(key % DAY_KEY_STRIDE);
    if (day < first || day > last || sub >= SUBCATEGORY_FIELDS.length) continue;
    let row = days.get(Number(day));
    if (!row) days.set(Number(day), row = SUBCATEGORY_FIELDS.map(() => 0n));
    row[sub] += units;
  }
  return days;
}

/** Unidades de un tramo de días de compra. */
export type DatePeriod = {
  /** Primer y último día que entran (días desde el 1-1-1970 en UTC+1, ver purchaseDayStart). */
  firstDay: number;
  lastDay: number;
  /** Unidades por subcategoría, con el nombre de su contador; las que no son cero. */
  units: Partial<Record<SubcategoryField, string>>;
  total: string;
  /** Unidades de cada día, de firstDay a lastDay, todas las subcategorías juntas. */
  daily: number[];
  /** Lo mismo por subcategoría, con el nombre de su contador; solo las que tienen alguna. */
  dailyBySub: Partial<Record<SubcategoryField, number[]>>;
};

export type PurchaseDates = {
  /** Hoy, como día de compra. El último día del periodo actual. */
  today: number;
  current: DatePeriod;
  /** Los mismos días justo antes. */
  previous: DatePeriod;
};

/** Suma las unidades de los días de compra de `firstDay` a `lastDay`, ambos incluidos. */
export function sumDays(days: DayUnits, firstDay: number, lastDay: number): DatePeriod {
  const bySub = SUBCATEGORY_FIELDS.map(() => 0n);
  const perDay = SUBCATEGORY_FIELDS.map((): number[] => []);
  const daily: number[] = [];
  for (let d = firstDay; d <= lastDay; d++) {
    const row = days.get(d);
    let dayTotal = 0n;
    SUBCATEGORY_FIELDS.forEach((_, i) => {
      const u = row?.[i] ?? 0n;
      bySub[i]! += u;
      dayTotal += u;
      perDay[i]!.push(Number(u));
    });
    daily.push(Number(dayTotal));
  }
  const dailyBySub: Partial<Record<SubcategoryField, number[]>> = {};
  perDay.forEach((values, i) => { if (bySub[i] !== 0n) dailyBySub[SUBCATEGORY_FIELDS[i]!] = values; });
  const units: Partial<Record<SubcategoryField, string>> = {};
  let total = 0n;
  bySub.forEach((u, i) => {
    if (u !== 0n) units[SUBCATEGORY_FIELDS[i]!] = u.toString();
    total += u;
  });
  return { firstDay, lastDay, units, total: total.toString(), daily, dailyBySub };
}

/**
 * Lo comprado por fecha de compra en el periodo elegido y en el anterior:
 * días enteros, los últimos RANGE_DAYS[range] hasta hoy incluido. Mañana
 * (ver dayUnitsFrom) no entra en ningún periodo.
 */
export function purchaseDates(days: DayUnits, range: TimeRange, now: number): PurchaseDates {
  const n = RANGE_DAYS[range];
  const today = purchaseDayOf(now);
  return {
    today,
    current: sumDays(days, today - n + 1, today),
    previous: sumDays(days, today - 2 * n + 1, today - n),
  };
}

/**
 * Cuándo se publicó cada oferta, de la 0 a la `count` - 1: la oferta N se
 * publicó en la primera instantánea con campaignCount mayor que N (cada
 * oferta nueva sube el contador en uno). Pasados dos días las instantáneas
 * van por horas, así que la hora es la del final de esa hora como mucho; para
 * decir el día sobra. Si ninguna instantánea llega a contarla, null.
 */
export function campaignPublishedAt(snapshots: readonly Pick<Snapshot, 'timestamp' | 'state'>[], count: number): (number | null)[] {
  const out: (number | null)[] = Array.from({ length: count }, () => null);
  let next = 0;
  for (const s of snapshots) {
    const published = Math.min(count, Number(s.state.campaignCount));
    for (; next < published; next++) out[next] = s.timestamp;
    if (next >= count) break;
  }
  return out;
}
