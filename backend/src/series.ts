// Cálculos sobre la lista de instantáneas del contrato que guarda history.ts
// (los contadores tras cada transacción, o tras la última de cada hora en el
// historial antiguo): qué cambió en cada transacción, cuánto viene de las
// cargas de datos de demo y las cifras por periodo de las gráficas. No tiene
// estado propio, así se puede probar con listas inventadas.
//
// Todo lo que se cuenta por periodo va por DÍA DE COMPRA, nunca por la hora
// en que se publicó la señal (ver addContribution): una señal que comparte la
// fecha cuenta en el día de su compra, y una que no la comparte se reparte a
// partes iguales entre el día en que se publicó y los seis anteriores, porque
// el cliente tiene más o menos una semana para publicarla. Por eso el periodo
// anterior se compara a igual madurez: solo con lo que ya se había publicado
// en el mismo punto (ver sumDaysAsOf).
import type { AegisState } from './contract.js';

export type TimeRange = '7d' | '30d' | '90d' | '365d';

/**
 * Días de cada periodo: semanas enteras (1, 4, 13 y 52), para que el periodo
 * anterior empiece el mismo día de la semana y tenga los mismos sábados.
 */
export const RANGE_DAYS: Record<TimeRange, number> = { '7d': 7, '30d': 28, '90d': 91, '365d': 364 };
export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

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

/** Unidades con fecha de compra que sumó una transacción: [día de compra, subcategoría, unidades]. */
export type DatedUnits = [number, number, number][];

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
  /** Recibos usados (usedReceipts) hasta aquí: cada señal usa uno. Falta en las de la base (ver legacy.ts). */
  receipts?: bigint;
  /**
   * Cupones emitidos (coupons, uno por solicitud) y canjeados
   * (redeemedCoupons) hasta aquí. Falta en las de la base y en las guardadas
   * por una versión anterior (ver couponMarks).
   */
  coupons?: readonly [issued: number, redeemed: number];
  /**
   * Lo que sumó a unitsByDay desde la instantánea anterior (la de su día de
   * compra, ver datedDelta). Falta o va vacío si no sumó nada.
   */
  dated?: DatedUnits;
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

// --- Días de compra ---

/** Desfase del día de compra respecto a UTC, el mismo que el contrato (UTC+1). */
export const PURCHASE_DAY_OFFSET_MS = HOUR_MS;

/**
 * Días que tiene un cliente, más o menos, para publicar su compra: una señal
 * sin fecha se reparte entre el día en que se publica y los anteriores hasta
 * completar estos.
 */
export const PUBLISH_DAYS = 7;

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

/** Categorías y la primera y última subcategoría de cada una, por su índice en SUBCATEGORY_FIELDS (el del enum del contrato). */
export const CATEGORY_RANGES = [
  ['signalsElectronics', 0, 5], ['signalsFashion', 6, 10], ['signalsFood', 11, 15],
  ['signalsSports', 16, 19], ['signalsHome', 20, 23], ['signalsOther', 24, 24],
] as const;

/**
 * Contadores de lo compartido (señales por tramo de cada familia), en este
 * orden en DayRow.bands. Los días de la semana van de domingo a sábado,
 * como el contrato.
 */
export const BAND_COUNTERS = [
  'ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300',
  'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
  'age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus',
  'avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300',
] as const satisfies readonly CounterField[];

/** Posición de buysSunday en BAND_COUNTERS: el día de la semana `w` (0 domingo) va en WEEKDAY_BAND + w. */
const WEEKDAY_BAND = BAND_COUNTERS.indexOf('buysSunday');

/** Día de compra (días desde el 1-1-1970 en UTC+1) de un instante en ms. */
export function purchaseDayOf(ms: number): number {
  return Math.floor((ms + PURCHASE_DAY_OFFSET_MS) / DAY_MS);
}

/** Primer instante (ms, UTC) de un día de compra. */
export function purchaseDayStart(day: number): number {
  return day * DAY_MS - PURCHASE_DAY_OFFSET_MS;
}

/** Día de la semana de un día de compra, como el contrato: 0 domingo ... 6 sábado (el 1-1-1970 fue jueves). */
export function weekdayOfDay(day: number): number {
  return (((day + 4) % 7) + 7) % 7;
}

/** Lo que cae en un día de compra, en fracciones (una señal sin fecha suma 1/7 en cada día de su semana). */
export type DayRow = {
  /** Unidades por subcategoría (índice de SUBCATEGORY_FIELDS). */
  units: number[];
  /** Señales por tramo, en el orden de BAND_COUNTERS. */
  bands: number[];
  /** Señales. */
  signals: number;
};

/** Lo comprado por día de compra. */
export type DayTable = Map<number, DayRow>;

const emptyRow = (): DayRow => ({ units: SUBCATEGORY_FIELDS.map(() => 0), bands: BAND_COUNTERS.map(() => 0), signals: 0 });

function rowOf(table: DayTable, day: number): DayRow {
  let row = table.get(day);
  if (!row) table.set(day, row = emptyRow());
  return row;
}

/** Lo que suma una transacción (o una señal, o un tramo de historial compactado) a los contadores. */
export type Contribution = {
  /** Día de compra del momento en que se publicó (su bloque). */
  day: number;
  /** Unidades por subcategoría (índice de SUBCATEGORY_FIELDS), con fecha y sin ella. */
  units: readonly number[];
  /** De ellas, las que llevan fecha de compra. */
  dated: readonly (readonly [number, number, number])[];
  /** Señales (recibos usados) y, de ellas, cuántas compartieron la fecha. */
  signals: number;
  datedSignals: number;
  /** Lo que suma a cada contador de BAND_COUNTERS. */
  bands: readonly number[];
  /** Carga de datos de demo: no tiene señales ni fechas, todo se reparte por la semana de publicación. */
  seed?: boolean;
};

/**
 * Suma a la tabla lo que aporta una transacción, por día de compra:
 * - Las unidades con fecha (unitsByDay), en su día de compra. El resto de
 *   unidades, a partes iguales entre el día de publicación y los
 *   PUBLISH_DAYS - 1 anteriores. Nunca en días posteriores a la publicación.
 * - Las señales con fecha, en los días de sus unidades con fecha (con una
 *   sola señal, su día; con varias en la misma transacción, en proporción a
 *   las unidades de cada día). Las que no la compartieron, 1/7 en cada día de
 *   la semana de publicación.
 * - El día de la semana (buys*): el de cada uno de esos días, así que una
 *   señal sin fecha suma 1/7 a cada día de la semana.
 * - Los demás tramos (importe, edad, ticket medio), repartidos como sus
 *   señales. Con una sola señal por transacción es exacto; con varias que no
 *   comparten lo mismo, se reparte en proporción.
 * Una carga de datos de demo no tiene señales: todo, también sus días de la
 * semana, se reparte por la semana de publicación.
 */
export function addContribution(table: DayTable, c: Contribution): void {
  const week = Array.from({ length: PUBLISH_DAYS }, (_, i) => c.day - PUBLISH_DAYS + 1 + i);
  const datedBySub = SUBCATEGORY_FIELDS.map(() => 0);
  const datedByDay = new Map<number, number>();
  for (const [day, sub, q] of c.dated) {
    if (sub < 0 || sub >= SUBCATEGORY_FIELDS.length || !(q > 0)) continue;
    rowOf(table, day).units[sub]! += q;
    datedBySub[sub]! += q;
    datedByDay.set(day, (datedByDay.get(day) ?? 0) + q);
  }
  c.units.forEach((q, sub) => {
    const rest = q - (datedBySub[sub] ?? 0);
    if (rest > 0) for (const d of week) rowOf(table, d).units[sub]! += rest / PUBLISH_DAYS;
  });

  // Señales por día (suman las de la transacción).
  const datedUnits = [...datedByDay.values()].reduce((a, b) => a + b, 0);
  const datedSignals = c.seed ? 0 : Math.max(0, c.datedSignals);
  const undatedSignals = c.seed ? 0 : Math.max(0, c.signals - datedSignals);
  const perDay = new Map<number, number>();
  const add = (day: number, n: number) => perDay.set(day, (perDay.get(day) ?? 0) + n);
  // Sin unidades con fecha que digan el día (no se pudo leer unitsByDay),
  // las señales con fecha van al día de publicación, con el día de la semana
  // que dice el contrato.
  const datedKnown = datedUnits > 0;
  if (datedSignals > 0) {
    if (datedKnown) datedByDay.forEach((q, day) => add(day, (datedSignals * q) / datedUnits));
    else add(c.day, datedSignals);
  }
  if (undatedSignals > 0) for (const d of week) add(d, undatedSignals / PUBLISH_DAYS);
  perDay.forEach((n, day) => { rowOf(table, day).signals += n; });

  // Cómo se reparten los tramos: como las señales o, sin ellas (carga de
  // demo), a partes iguales por la semana de publicación.
  const signals = datedSignals + undatedSignals;
  const weights = signals > 0
    ? [...perDay].map(([day, n]): [number, number] => [day, n / signals])
    : week.map((day): [number, number] => [day, 1 / PUBLISH_DAYS]);
  const isWeekday = (b: number) => b >= WEEKDAY_BAND && b < WEEKDAY_BAND + 7;
  // Con señales, el día de la semana sale del día al que va cada una.
  const weekdayByDay = !c.seed && signals > 0;
  c.bands.forEach((n, b) => {
    if (!(n > 0)) return;
    if (weekdayByDay && isWeekday(b)) {
      // Solo si el contrato lo dijo y no se sabe el día: en el de publicación.
      if (!datedKnown) rowOf(table, c.day).bands[b]! += n;
      return;
    }
    for (const [day, w] of weights) rowOf(table, day).bands[b]! += n * w;
  });
  if (weekdayByDay) {
    if (datedKnown) datedByDay.forEach((q, day) => { rowOf(table, day).bands[WEEKDAY_BAND + weekdayOfDay(day)]! += (datedSignals * q) / datedUnits; });
    if (undatedSignals > 0) for (const d of week) rowOf(table, d).bands[WEEKDAY_BAND + weekdayOfDay(d)]! += undatedSignals / PUBLISH_DAYS;
  }
}

/** Varias tablas sumadas en una nueva. */
export function mergeTables(...tables: readonly DayTable[]): DayTable {
  const out: DayTable = new Map();
  for (const table of tables) {
    table.forEach((row, day) => {
      const to = rowOf(out, day);
      row.units.forEach((q, i) => { to.units[i]! += q; });
      row.bands.forEach((n, i) => { to.bands[i]! += n; });
      to.signals += row.signals;
    });
  }
  return out;
}

/** Lo que sumó unitsByDay de `before` a `after` (entradas clave día * 32 + subcategoría, y unidades). */
export function datedDelta(before: ReadonlyMap<bigint, bigint>, after: Iterable<readonly [bigint, bigint]>): DatedUnits {
  const out: DatedUnits = [];
  for (const [key, units] of after) {
    const d = units - (before.get(key) ?? 0n);
    if (d <= 0n) continue;
    out.push([Number(key / DAY_KEY_STRIDE), Number(key % DAY_KEY_STRIDE), Number(d)]);
  }
  return out;
}

/** unitsByDay tal como queda tras sumar, en orden, lo de todas las instantáneas (ver Snapshot.dated). */
export function dayMapOf(snapshots: readonly Pick<Snapshot, 'dated'>[]): Map<bigint, bigint> {
  const map = new Map<bigint, bigint>();
  for (const s of snapshots) {
    for (const [day, sub, q] of s.dated ?? []) {
      const key = BigInt(day) * DAY_KEY_STRIDE + BigInt(sub);
      map.set(key, (map.get(key) ?? 0n) + BigInt(q));
    }
  }
  return map;
}

/** Junta las unidades con fecha de dos tramos seguidos (la misma clave se suma). */
function joinDated(a: DatedUnits | undefined, b: DatedUnits | undefined): DatedUnits | undefined {
  if (!a?.length) return b;
  if (!b?.length) return a;
  const sums = new Map<string, [number, number, number]>();
  for (const [day, sub, q] of [...a, ...b]) {
    const key = `${day}:${sub}`;
    const known = sums.get(key);
    if (known) known[2] += q;
    else sums.set(key, [day, sub, q]);
  }
  return [...sums.values()];
}

/**
 * Lo que aportó cada transacción del contrato propio (o cada tramo del
 * historial compactado por horas: todas son del mismo día de publicación),
 * sacado de la diferencia entre instantáneas seguidas. Las cargas de datos
 * de demo van aparte (`demo`). `log` guarda cada aportación con la hora de
 * su bloque, las de demo también (llevan `seed`).
 */
export function ownDayTables(snapshots: readonly Snapshot[]): { table: DayTable; demo: DayTable; log: Published[] } {
  const table: DayTable = new Map();
  const demo: DayTable = new Map();
  const log: Published[] = [];
  let prev: Snapshot | undefined;
  for (const s of snapshots) {
    const before = prev?.state ?? ZERO_COUNTERS;
    const units = SUBCATEGORY_FIELDS.map((f) => Number(s.state[f] - before[f]));
    const bands = BAND_COUNTERS.map((f) => Number(s.state[f] - before[f]));
    const receipts = s.receipts !== undefined && (prev === undefined || prev.receipts !== undefined)
      ? Number(s.receipts - (prev?.receipts ?? 0n))
      : null;
    const prevSnapshot = prev;
    prev = s;
    if (!units.some((q) => q > 0) && !bands.some((n) => n > 0) && !s.dated?.length) continue;
    const seed = s.state.isSeeded > (prevSnapshot?.state.isSeeded ?? 0n);
    const datedSignals = bands.slice(WEEKDAY_BAND, WEEKDAY_BAND + 7).reduce((a, b) => a + Math.max(0, b), 0);
    // Sin recibos guardados, al menos una señal si sumó unidades.
    const signals = receipts ?? Math.max(datedSignals, units.some((q) => q > 0) ? 1 : 0);
    const contribution: Contribution = {
      day: purchaseDayOf(s.timestamp), units, dated: s.dated ?? [], signals, datedSignals, bands, seed,
    };
    addContribution(seed ? demo : table, contribution);
    log.push({ t: s.timestamp, contribution });
  }
  return { table, demo, log };
}

/** Una aportación y cuándo se publicó (ms): la hora de su bloque, o la de la señal de la base. */
export type Published = { t: number; contribution: Contribution };

/** Los elementos publicados después de `time` de una lista ordenada por `t`. */
export function laterThan<T extends { t: number }>(items: readonly T[], time: number): readonly T[] {
  let lo = 0;
  let hi = items.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid]!.t <= time) lo = mid + 1;
    else hi = mid;
  }
  return items.slice(lo);
}

/** true si la aportación suma algo a algún día de compra de `firstDay` a `lastDay` (ver addContribution). */
function reaches(c: Contribution, firstDay: number, lastDay: number): boolean {
  if (c.day >= firstDay && c.day - PUBLISH_DAYS + 1 <= lastDay) return true;
  return c.dated.some(([day]) => day >= firstDay && day <= lastDay);
}

/** Lo sumado en un tramo de días de compra. */
export type DaySum = {
  units: number[];
  bands: number[];
  signals: number;
  /** Señales de cada día. */
  dailySignals: number[];
  /** Unidades de cada día, todas las subcategorías juntas. */
  daily: number[];
  /** Lo mismo por subcategoría (índice de SUBCATEGORY_FIELDS). */
  dailyBySub: number[][];
};

/** Suma lo de los días de compra de `firstDay` a `lastDay`, ambos incluidos. */
export function sumDays(table: DayTable, firstDay: number, lastDay: number): DaySum {
  const units = SUBCATEGORY_FIELDS.map(() => 0);
  const bands = BAND_COUNTERS.map(() => 0);
  const daily: number[] = [];
  const dailySignals: number[] = [];
  const dailyBySub = SUBCATEGORY_FIELDS.map((): number[] => []);
  let signals = 0;
  for (let d = firstDay; d <= lastDay; d++) {
    const row = table.get(d);
    let total = 0;
    SUBCATEGORY_FIELDS.forEach((_, i) => {
      const q = row?.units[i] ?? 0;
      units[i]! += q;
      total += q;
      dailyBySub[i]!.push(q);
    });
    row?.bands.forEach((n, i) => { bands[i]! += n; });
    signals += row?.signals ?? 0;
    dailySignals.push(row?.signals ?? 0);
    daily.push(total);
  }
  return { units, bands, signals, dailySignals, daily, dailyBySub };
}

/**
 * Lo que se sabía en el instante `asOf` de los días de compra de `firstDay` a
 * `lastDay`: lo de ahora menos lo publicado después. Sin eso, un periodo
 * pasado tiene ya todas sus compras sin fecha (las que se publicaron en la
 * semana siguiente) y el último día entero, y el que está en curso no:
 * comparar los dos daría siempre una variación a la baja.
 */
export function sumDaysAsOf(source: HistorySource, firstDay: number, lastDay: number, asOf: number): DaySum {
  const late: DayTable = new Map();
  for (const c of source.publishedAfter(asOf)) if (reaches(c, firstDay, lastDay)) addContribution(late, c);
  const known = sumDays(source.table, firstDay, lastDay);
  if (late.size === 0) return known;
  const later = sumDays(late, firstDay, lastDay);
  // Lo que queda de restar fracciones iguales (1/7) es cero, no un resto de coma flotante.
  const less = (v: number, w: number) => (Math.abs(v - w) < 1e-9 ? 0 : v - w);
  const minus = (a: readonly number[], b: readonly number[]) => a.map((v, i) => less(v, b[i]!));
  return {
    units: minus(known.units, later.units),
    bands: minus(known.bands, later.bands),
    signals: less(known.signals, later.signals),
    dailySignals: minus(known.dailySignals, later.dailySignals),
    daily: minus(known.daily, later.daily),
    dailyBySub: known.dailyBySub.map((row, i) => minus(row, later.dailyBySub[i]!)),
  };
}

/** Una cifra fraccionaria en entero, para los contadores en texto. Los decimales solo se redondean al final. */
const whole = (n: number) => String(Math.max(0, Math.round(n)));
/** Una cifra de serie con tres decimales como mucho (el JSON no lleva más). */
const fine = (n: number) => Math.round(n * 1000) / 1000;

/** Contador de categoría de cada subcategoría, o null si es la propia (otros). */
const CATEGORY_OF_SUB = SUBCATEGORY_FIELDS.map((f, sub) => {
  const field = CATEGORY_RANGES.find(([, lo, hi]) => sub >= lo && sub <= hi)![0];
  return field === f ? null : field;
});

/** Los contadores de compras de un tramo de días, en texto y redondeados (los de ofertas y demo no son compras). */
function periodCounts(sum: DaySum): Counts {
  const out: Counts = {};
  const categories = new Map<CounterField, number>();
  let total = 0;
  sum.units.forEach((q, i) => {
    out[SUBCATEGORY_FIELDS[i]!] = whole(q);
    const category = CATEGORY_OF_SUB[i];
    if (category) categories.set(category, (categories.get(category) ?? 0) + q);
    total += q;
  });
  for (const [field] of CATEGORY_RANGES) if (field !== 'signalsOther') out[field] = whole(categories.get(field) ?? 0);
  out.totalSignals = whole(total);
  sum.bands.forEach((n, i) => { out[BAND_COUNTERS[i]!] = whole(n); });
  return out;
}

/** Contadores de categoría y de subcategoría: los que tienen serie propia en History.counters. */
export const PRODUCT_FIELDS = COUNTER_FIELDS.filter((f) => f.startsWith('signals')) as ProductField[];
export type ProductField = Extract<CounterField, `signals${string}`>;

/** Unidades de cada día por contador de producto (categorías como suma de sus subcategorías). */
function productDaily(sum: DaySum): Record<ProductField, number[]> {
  const out = {} as Record<ProductField, number[]>;
  SUBCATEGORY_FIELDS.forEach((f, i) => { out[f] = sum.dailyBySub[i]!; });
  for (const [field, lo, hi] of CATEGORY_RANGES) {
    if (field === 'signalsOther') continue;
    out[field] = sum.daily.map((_, d) => {
      let q = 0;
      for (let i = lo; i <= hi; i++) q += sum.dailyBySub[i]![d]!;
      return q;
    });
  }
  return out;
}

/** La serie acumulada de unos valores diarios: un punto más que días, empezando en cero. */
function cumulative(daily: readonly number[]): number[] {
  const out = [0];
  let total = 0;
  for (const v of daily) out.push(fine(total += v));
  return out;
}

/**
 * La serie acumulada de cada contador de producto, punto a punto. Solo los
 * que suben en algún momento: los que se quedan a cero no viajan.
 */
function counterSeries(sum: DaySum): Partial<Record<ProductField, number[]>> {
  const daily = productDaily(sum);
  const out: Partial<Record<ProductField, number[]>> = {};
  for (const f of PRODUCT_FIELDS) {
    const values = cumulative(daily[f]);
    if (values.some((v) => v !== 0)) out[f] = values;
  }
  return out;
}

/** Lo que se sirve por día de compra (ver HistorySource en history.ts). */
export type HistorySource = {
  /** Todo lo que se cuenta, por día de compra. */
  table: DayTable;
  /** De ello, lo de las cargas de datos de demo (también va en `table`), o null si no se cuentan. */
  demo: DayTable | null;
  /** Primera transacción (el despliegue o la primera señal de la base), o null si no hay ninguna. */
  since: number | null;
  /**
   * Lo que está en `table` y se publicó después de un instante (ms): con ello
   * se rehace lo que se sabía entonces (ver sumDaysAsOf).
   */
  publishedAfter: (time: number) => Iterable<Contribution>;
};

/**
 * Los días de compra de un periodo: los últimos RANGE_DAYS[range] hasta hoy
 * incluido. Si el contrato (desplegado en `since`) es más nuevo, empieza en
 * el primer día al que puede llegar una señal suya: PUBLISH_DAYS - 1 antes
 * del despliegue. Hay periodo anterior (los mismos días justo antes) si el
 * contrato ya podía tener compras en todo él.
 */
export function periodDays(since: number | null, range: TimeRange, now: number): { firstDay: number; lastDay: number; previousFirstDay: number | null } {
  const lastDay = purchaseDayOf(now);
  const start = since === null ? null : purchaseDayOf(since) - (PUBLISH_DAYS - 1);
  const firstDay = Math.max(lastDay - RANGE_DAYS[range] + 1, start ?? -Infinity);
  const count = lastDay - firstDay + 1;
  const previousFirstDay = start !== null && start <= firstDay - count ? firstDay - count : null;
  return { firstDay, lastDay, previousFirstDay };
}

export type History = {
  range: TimeRange;
  /** Principio del periodo (el de su primer día de compra) y final (ahora), en ms. */
  from: number;
  to: number;
  /** Duración del periodo (días enteros). La serie del anterior va desplazada esto hacia delante, para pintarla encima. */
  span: number;
  /** Separación entre los puntos de la serie: siempre un día de compra. */
  step: number;
  /** Primera transacción del contrato (su despliegue), o null si no hay ninguna. */
  since: number | null;
  /**
   * Unidades acumuladas desde `from`, como [instante, unidades]: un punto al
   * principio de cada día de compra del periodo y otro al final de hoy. Lo
   * que sube entre dos puntos es lo comprado ese día (ver addContribution).
   */
  current: [number, number][];
  /**
   * Lo mismo en el periodo anterior, en los mismos instantes; null si el
   * contrato no existía en todo ese periodo. Va a igual madurez: lo que se
   * sabía de él hace un periodo (ver previousAsOf).
   */
  previous: [number, number][] | null;
  /** Unidades y señales por contador en el periodo y en el anterior (a igual madurez), redondeadas. */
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
  /**
   * Señales de cada día de compra del periodo y del anterior (a igual
   * madurez), con decimales: una sin fecha suma 1/7 a cada día de su semana.
   */
  signals: { current: number[]; previous: number[] | null };
};

/**
 * El instante en que el periodo anterior estaba igual de maduro que el que
 * está en curso a las `now`: un periodo antes, a la misma hora del día. Del
 * anterior solo se cuenta lo publicado hasta entonces (ver sumDaysAsOf).
 */
export function previousAsOf(now: number, days: number): number {
  return now - days * DAY_MS;
}

/**
 * Cifras de un periodo para las gráficas, por día de compra: las unidades
 * acumuladas día a día y lo mismo en el periodo anterior para comparar, con
 * la misma regla en los dos y a igual madurez.
 */
export function buildHistory(source: HistorySource, range: TimeRange, now: number): History {
  const { firstDay, lastDay, previousFirstDay } = periodDays(source.since, range, now);
  const count = lastDay - firstDay + 1;
  const current = sumDays(source.table, firstDay, lastDay);
  const previous = previousFirstDay !== null ? sumDaysAsOf(source, previousFirstDay, firstDay - 1, previousAsOf(now, count)) : null;
  const times = Array.from({ length: count + 1 }, (_, k) => purchaseDayStart(firstDay + k));
  const series = (sum: DaySum) => cumulative(sum.daily).map((v, k): [number, number] => [times[k]!, v]);
  const demo = (from: number, to: number) => (source.demo
    ? whole(sumDays(source.demo, from, to).units.reduce((a, b) => a + b, 0))
    : '0');
  return {
    range,
    from: times[0]!,
    to: now,
    span: count * DAY_MS,
    step: DAY_MS,
    since: source.since,
    current: series(current),
    previous: previous ? series(previous) : null,
    totals: { current: periodCounts(current), previous: previous ? periodCounts(previous) : null },
    demo: {
      current: demo(firstDay, lastDay),
      previous: previousFirstDay !== null ? demo(previousFirstDay, firstDay - 1) : null,
    },
    counters: { current: counterSeries(current), previous: previous ? counterSeries(previous) : null },
    signals: { current: current.dailySignals.map(fine), previous: previous ? previous.dailySignals.map(fine) : null },
  };
}

/** Unidades de un tramo de días de compra. */
export type DatePeriod = {
  /** Primer y último día que entran (días desde el 1-1-1970 en UTC+1, ver purchaseDayStart). */
  firstDay: number;
  lastDay: number;
  /** Unidades por subcategoría, con el nombre de su contador, redondeadas; las que no son cero. */
  units: Partial<Record<SubcategoryField, string>>;
  total: string;
  /** Unidades de cada día, de firstDay a lastDay, todas las subcategorías juntas (con decimales). */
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

function datePeriod(sum: DaySum, firstDay: number, lastDay: number): DatePeriod {
  const units: Partial<Record<SubcategoryField, string>> = {};
  const dailyBySub: Partial<Record<SubcategoryField, number[]>> = {};
  sum.units.forEach((q, i) => {
    if (!(q > 0)) return;
    units[SUBCATEGORY_FIELDS[i]!] = whole(q);
    dailyBySub[SUBCATEGORY_FIELDS[i]!] = sum.dailyBySub[i]!.map(fine);
  });
  return {
    firstDay, lastDay, units, total: whole(sum.units.reduce((a, b) => a + b, 0)), daily: sum.daily.map(fine), dailyBySub,
  };
}

/**
 * Lo comprado por día de compra en el periodo (los mismos días que
 * buildHistory, así que las mismas cifras) y en los mismos días justo antes,
 * a igual madurez (ver previousAsOf).
 */
export function purchaseDates(source: HistorySource, range: TimeRange, now: number): PurchaseDates {
  const { firstDay, lastDay } = periodDays(source.since, range, now);
  const count = lastDay - firstDay + 1;
  const previousFirstDay = firstDay - count;
  return {
    today: lastDay,
    current: datePeriod(sumDays(source.table, firstDay, lastDay), firstDay, lastDay),
    previous: datePeriod(sumDaysAsOf(source, previousFirstDay, firstDay - 1, previousAsOf(now, count)), previousFirstDay, firstDay - 1),
  };
}

/**
 * Deja solo la última transacción de cada hora en lo anterior a `cutoff`,
 * como el historial antiguo al cargarlo (ver trackContractHistory). Todo lo
 * de una hora se publicó el mismo día de compra, así que las cifras por día
 * no pierden nada (las unidades con fecha de las quitadas pasan a la que
 * queda), y la memoria y el fichero guardado no crecen sin límite. Lo
 * posterior queda entero.
 */
export function compactSnapshots(snapshots: readonly Snapshot[], cutoff: number): Snapshot[] {
  const hourOf = (ts: number) => Math.floor(ts / HOUR_MS);
  const result: Snapshot[] = [];
  let dropped = false;
  let carried: DatedUnits | undefined;
  for (let i = 0; i < snapshots.length; i++) {
    const s = snapshots[i];
    const next = snapshots[i + 1];
    if (s.timestamp < cutoff && next && hourOf(next.timestamp) === hourOf(s.timestamp)) {
      dropped = true;
      carried = joinDated(carried, s.dated);
      continue;
    }
    // Si se ha quitado la de antes, la diferencia con la anterior ya no es solo lo de esta.
    let kept = dropped && s.exact ? { ...s, exact: false } : s;
    if (carried?.length) kept = { ...kept, dated: joinDated(carried, s.dated) };
    result.push(kept);
    dropped = false;
    carried = undefined;
  }
  return result;
}

const FILE_VERSION = 2;

type SavedHistory = {
  version: number;
  contractAddress: string;
  fields: string[];
  /**
   * Una fila por instantánea: bloque, fecha, exacta (1/0), recibos usados
   * (-1 si no se saben) y los contadores en el orden de `fields`.
   */
  rows: (number | string)[][];
  /** Lo sumado por las cargas de demo, solo en las filas donde cambia. */
  seeded: Record<number, string[]>;
  /** Las unidades con fecha de cada fila que las tiene, en tríos seguidos (día, subcategoría, unidades). */
  dated: Record<number, number[]>;
  /**
   * Cupones emitidos y canjeados (ver Snapshot.coupons), solo en las filas
   * donde cambian: las de después llevan lo mismo. Falta en los ficheros de
   * antes, que se siguen leyendo (sus filas quedan sin cupones).
   */
  coupons?: Record<number, [number, number]>;
};

/** El historial en texto, para guardarlo en disco (ver history.ts). */
export function serializeSnapshots(contractAddress: string, snapshots: readonly Snapshot[]): string {
  const saved: SavedHistory = { version: FILE_VERSION, contractAddress, fields: [...COUNTER_FIELDS], rows: [], seeded: {}, dated: {}, coupons: {} };
  let seeded = ZERO_COUNTERS;
  let coupons: readonly [number, number] | undefined;
  snapshots.forEach((s, i) => {
    if (s.coupons && (s.coupons[0] !== coupons?.[0] || s.coupons[1] !== coupons?.[1])) {
      saved.coupons![i] = [s.coupons[0], s.coupons[1]];
      coupons = s.coupons;
    }
    saved.rows.push([s.height, s.timestamp, s.exact ? 1 : 0, s.receipts?.toString() ?? -1, ...COUNTER_FIELDS.map((f) => s.state[f].toString())]);
    if (s.seeded !== seeded) {
      saved.seeded[i] = COUNTER_FIELDS.map((f) => s.seeded[f].toString());
      seeded = s.seeded;
    }
    if (s.dated?.length) saved.dated[i] = s.dated.flat();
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
  let coupons: readonly [number, number] | undefined;
  const snapshots = saved.rows.map((row, i): Snapshot => {
    if (saved.seeded[i]) seeded = toCounters(saved.seeded[i]);
    if (saved.coupons?.[i]) coupons = [saved.coupons[i]![0], saved.coupons[i]![1]];
    const [height, timestamp, exact, receipts, ...counters] = row;
    const snapshot: Snapshot = { height: Number(height), timestamp: Number(timestamp), exact: exact === 1, state: toCounters(counters), seeded };
    if (receipts !== -1) snapshot.receipts = BigInt(receipts);
    if (coupons) snapshot.coupons = coupons;
    const flat = saved.dated?.[i];
    if (flat?.length) {
      const dated: DatedUnits = [];
      for (let k = 0; k + 2 < flat.length; k += 3) dated.push([flat[k]!, flat[k + 1]!, flat[k + 2]!]);
      snapshot.dated = dated;
    }
    return snapshot;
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

/**
 * Cuándo se publicó cada oferta, de la 0 a la `count` - 1: la oferta N se
 * publicó en la primera instantánea con campaignCount mayor que N (cada
 * oferta nueva sube el contador en uno). Pasados dos días las instantáneas
 * van por horas, así que la hora es la del final de esa hora como mucho; para
 * decir el día sobra. Si ninguna instantánea llega a contarla, null.
 */
/** Cupones emitidos y canjeados en la cadena desde la marca anterior, hasta `t` (ver couponMarks). */
export type CouponMark = { t: number; issued: number; redeemed: number };

/**
 * Cuándo se emitieron y canjearon los cupones de la cadena: una marca por
 * cada instantánea en que cambian, con lo que han subido desde la anterior
 * que los sabía. Pasados dos días las instantáneas van por horas (como en
 * campaignPublishedAt): para decir el día sobra. Las instantáneas guardadas
 * por una versión anterior no los saben: lo de entonces va todo en la primera
 * que sí, así que no cambia una vez guardada.
 */
export function couponMarks(snapshots: readonly Pick<Snapshot, 'timestamp' | 'coupons'>[]): CouponMark[] {
  const out: CouponMark[] = [];
  let issued = 0;
  let redeemed = 0;
  for (const s of snapshots) {
    if (!s.coupons) continue;
    const [i, r] = s.coupons;
    if (i !== issued || r !== redeemed) out.push({ t: s.timestamp, issued: i - issued, redeemed: r - redeemed });
    issued = i;
    redeemed = r;
  }
  return out;
}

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
