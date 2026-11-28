// Cruces señal a señal: el contrato solo guarda contadores independientes
// (no existe "edad por subcategoría"), pero cada señal es una transacción
// pública que suma a la vez a sus subcategorías y, como mucho, a un tramo de
// cada familia (importe, día de la semana, edad, ticket medio). Quien siga
// la cadena ve esa coincidencia; aquí se apunta al llegar cada transacción
// y se sirve agregada (GET /crosses), nunca señal a señal.
//
// No es un contador verificado por prueba ZK: es un cálculo sobre datos
// públicos que cualquiera puede repetir leyendo la cadena. Las cargas de
// datos de demo (seed) no cuentan: suben todos los contadores de golpe. Una
// celda con menos de MIN_SIGNALS señales no se sirve, para que el
// laboratorio no permita mirar señales casi una a una. Puro.
import type { AegisState } from './contract.js';
import { SUBCATEGORY_FIELDS, type TimeRange } from './series.js';

/** Señales mínimas para servir una celda. */
export const MIN_SIGNALS = 5;

/** Días que se guardan: dos periodos del más largo (el actual y el anterior), como las fechas de compra. */
export const KEEP_DAYS = 730;

const AMOUNT = ['ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300'] as const;
/** En el orden del contrato: 0 domingo ... 6 sábado. */
const WEEKDAY = ['buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday'] as const;
const AGE = ['age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus'] as const;
const AVG = ['avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300'] as const;

/** Categorías y la primera y última subcategoría de cada una, por su índice en SUBCATEGORY_FIELDS (el del enum del contrato). */
export const CATEGORY_RANGES = [
  ['signalsElectronics', 0, 5], ['signalsFashion', 6, 10], ['signalsFood', 11, 15],
  ['signalsSports', 16, 19], ['signalsHome', 20, 23], ['signalsOther', 24, 24],
] as const;

export const DIMENSIONS = ['cat', 'sub', 'amount', 'weekday', 'age', 'avg'] as const;
export type Dimension = typeof DIMENSIONS[number];

/** Lo que se apunta de una señal: cuándo, sus unidades por subcategoría y el tramo de cada familia (-1 si no lo compartió). */
export type SignalRecord = {
  /** Bloque y huella del estado: no se apunta dos veces la misma transacción. */
  id: string;
  t: number;
  /** [índice de subcategoría, unidades]. */
  units: [number, number][];
  amount: number;
  weekday: number;
  age: number;
  avg: number;
};

/**
 * El tramo de una familia que subió de `before` a `after`: -1 si ninguno, y
 * null si subió más de uno o alguno en más de 1 (no sería una sola señal).
 */
function band(after: AegisState, before: AegisState, fields: readonly (keyof AegisState)[]): number | null {
  let hit = -1;
  for (let i = 0; i < fields.length; i++) {
    const d = after[fields[i]!] - before[fields[i]!];
    if (d === 0n) continue;
    if (d !== 1n || hit !== -1) return null;
    hit = i;
  }
  return hit;
}

/**
 * La señal que hizo una transacción, sabiendo el estado justo antes, o null
 * si no es una sola señal: una carga de demo (sube isSeeded), una
 * transacción que no suma unidades (sellar, ofertas, cupones) o una que suma
 * más de un tramo de alguna familia.
 */
export function signalRecordOf(id: string, t: number, after: AegisState, before: AegisState): SignalRecord | null {
  if (after.isSeeded !== before.isSeeded) return null;
  if (after.totalSignals <= before.totalSignals) return null;
  const units: [number, number][] = [];
  SUBCATEGORY_FIELDS.forEach((f, i) => {
    const d = after[f] - before[f];
    if (d > 0n) units.push([i, Number(d)]);
  });
  if (units.length === 0) return null;
  const amount = band(after, before, AMOUNT);
  const weekday = band(after, before, WEEKDAY);
  const age = band(after, before, AGE);
  const avg = band(after, before, AVG);
  if (amount === null || weekday === null || age === null || avg === null) return null;
  return { id, t, units, amount, weekday, age, avg };
}

/** Las apuntadas, sin repetidas (por id) y sin las de más de KEEP_DAYS antes de `now`, en orden de tiempo. */
export function mergeRecords(records: readonly SignalRecord[], added: readonly SignalRecord[], now: number): SignalRecord[] {
  const cutoff = now - KEEP_DAYS * 86_400_000;
  const seen = new Set<string>();
  const out: SignalRecord[] = [];
  for (const r of [...records, ...added]) {
    if (r.t < cutoff || seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Categoría (posición en CATEGORY_RANGES) de una subcategoría. */
function categoryOf(sub: number): number {
  return CATEGORY_RANGES.findIndex(([, lo, hi]) => sub >= lo && sub <= hi);
}

/** Claves de las filas o columnas de una dimensión: nombres de contador para productos, posición del tramo para el resto. */
function keysOf(dim: Dimension, category: number | null): string[] {
  if (dim === 'cat') return CATEGORY_RANGES.filter((_, i) => category === null || i === category).map(([f]) => f);
  if (dim === 'sub') {
    return SUBCATEGORY_FIELDS.filter((_, i) => category === null || categoryOf(i) === category).map(f => f);
  }
  const size = { amount: AMOUNT.length, weekday: WEEKDAY.length, age: AGE.length, avg: AVG.length }[dim];
  return Array.from({ length: size }, (_, i) => String(i));
}

const isProduct = (d: Dimension) => d === 'cat' || d === 'sub';

/**
 * Lo que aporta una señal a una dimensión: [clave, unidades] por cada
 * producto que lleva (solo de la categoría elegida, si hay una), o el tramo
 * que compartió con peso 1. Vacío si no compartió esa familia.
 */
function contributions(r: SignalRecord, dim: Dimension, category: number | null): [string, number][] {
  if (dim === 'sub') {
    return r.units.filter(([s]) => category === null || categoryOf(s) === category).map(([s, q]) => [SUBCATEGORY_FIELDS[s]!, q]);
  }
  if (dim === 'cat') {
    const byCat = new Map<string, number>();
    for (const [s, q] of r.units) {
      const c = categoryOf(s);
      if (category !== null && c !== category) continue;
      const f = CATEGORY_RANGES[c]![0];
      byCat.set(f, (byCat.get(f) ?? 0) + q);
    }
    return [...byCat];
  }
  const value = r[dim];
  return value < 0 ? [] : [[String(value), 1]];
}

export type CrossQuery = { range: TimeRange; a: Dimension; b: Dimension | null; category: string | null };

export type CrossTable = {
  a: Dimension;
  b: Dimension | null;
  /** Filas (dimensión a) y columnas (dimensión b, o null sin cruce). */
  rows: string[];
  cols: string[] | null;
  /**
   * Una fila por clave de `rows` y una columna por clave de `cols` (una sola
   * sin cruce): unidades si alguna dimensión es de producto, señales si no;
   * null si la celda tiene menos de `min` señales.
   */
  cells: (number | null)[][];
  /** Unidades o señales. */
  unit: 'units' | 'signals';
  /**
   * Señales del periodo dentro del filtro y cuántas compartieron cada
   * familia; null si son menos de `min` (con tan pocas se vería qué compartió
   * cada una). No se sirven totales por fila: restando las celdas visibles
   * dejarían ver las ocultas.
   */
  signals: number | null;
  sharing: Record<'amount' | 'weekday' | 'age' | 'avg', number | null> | null;
  min: number;
};

/**
 * El cruce de dos dimensiones (o el reparto de una) entre `from` y `to`.
 * Con categoría, solo cuentan las señales que llevan algo de ella, y de sus
 * productos solo los de ella. Categoría y subcategoría no se cruzan entre sí.
 */
export function crossTable(
  records: readonly SignalRecord[],
  query: Omit<CrossQuery, 'range'>,
  from: number,
  to: number,
  min = MIN_SIGNALS,
): CrossTable {
  const category = query.category === null ? null : CATEGORY_RANGES.findIndex(([f]) => f === query.category);
  const cat = category !== null && category >= 0 ? category : null;
  const inScope = records.filter(r => r.t >= from && r.t <= to && (cat === null || r.units.some(([s]) => categoryOf(s) === cat)));
  const rows = keysOf(query.a, cat);
  const cols = query.b ? keysOf(query.b, cat) : null;
  const unit = isProduct(query.a) || (query.b !== null && isProduct(query.b)) ? 'units' : 'signals';
  const width = cols?.length ?? 1;
  const value = rows.map(() => new Array<number>(width).fill(0));
  const count = rows.map(() => new Array<number>(width).fill(0));
  const rowIndex = new Map(rows.map((k, i) => [k, i]));
  const colIndex = new Map((cols ?? ['']).map((k, i) => [k, i]));

  for (const r of inScope) {
    const as = contributions(r, query.a, cat);
    const bs: [string, number][] = query.b ? contributions(r, query.b, cat) : [['', 1]];
    for (const [ka, wa] of as) {
      const i = rowIndex.get(ka);
      if (i === undefined) continue;
      for (const [kb, wb] of bs) {
        const j = colIndex.get(kb);
        if (j === undefined) continue;
        // Producto con tramo: las unidades del producto; tramo con tramo: una señal.
        value[i]![j]! += unit === 'units' ? (isProduct(query.a) ? wa : wb) : 1;
        count[i]![j]! += 1;
      }
    }
  }

  const cells = value.map((row, i) => row.map((v, j) => (count[i]![j]! >= min ? v : null)));
  // Cuántas señales compartieron cada familia. En el reparto de una sola
  // familia ese número es el total de la tabla: si hay alguna celda oculta,
  // restando las visibles se vería la oculta, así que entonces no se sirve.
  // Tampoco por debajo del mínimo.
  const hidden = cells.some(row => row.some(v => v === null));
  const shared = (family: 'amount' | 'weekday' | 'age' | 'avg') => {
    const n = inScope.filter(r => r[family] >= 0).length;
    return n < min || (query.b === null && query.a === family && hidden) ? null : n;
  };
  return {
    a: query.a,
    b: query.b,
    rows,
    cols,
    cells,
    unit,
    signals: inScope.length >= min ? inScope.length : null,
    sharing: inScope.length < min ? null : { amount: shared('amount'), weekday: shared('weekday'), age: shared('age'), avg: shared('avg') },
    min,
  };
}

const FILE_VERSION = 1;

/** Las apuntadas en texto, para guardarlas en disco (ver history.ts). */
export function serializeRecords(contractAddress: string, records: readonly SignalRecord[]): string {
  return JSON.stringify({ version: FILE_VERSION, contractAddress, records });
}

/** Lo contrario de serializeRecords; vacío si es de otro contrato o de otro formato. */
export function parseRecords(text: string, contractAddress: string): SignalRecord[] {
  const saved = JSON.parse(text) as { version?: number; contractAddress?: string; records?: SignalRecord[] };
  if (saved.version !== FILE_VERSION || saved.contractAddress !== contractAddress || !Array.isArray(saved.records)) return [];
  return saved.records;
}
