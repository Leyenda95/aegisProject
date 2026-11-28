// Cruces señal a señal: el contrato solo guarda contadores independientes
// (no existe "edad por subcategoría"), pero cada señal es una transacción
// pública que suma a la vez a sus subcategorías y, como mucho, a un tramo de
// cada familia (importe, día de la semana, edad, ticket medio). Quien siga
// la cadena ve esa coincidencia; aquí se apunta al llegar cada transacción
// y se sirve agregada (GET /crosses), nunca señal a señal.
//
// No es un contador verificado por prueba ZK: es un cálculo sobre datos
// públicos que cualquiera puede repetir leyendo la cadena. Las cargas de
// datos de demo (seed) no cuentan: suben todos los contadores de golpe.
// Aquí el periodo sí va por la hora de publicación de cada señal (no por su
// día de compra, como las cifras de /history): las celdas cuentan señales
// enteras para poder ocultar las de menos de MIN_SIGNALS, y una señal sin
// fecha repartida en séptimos no cabe en esa cuenta. Una
// celda con menos de MIN_SIGNALS señales no se sirve, para que el
// laboratorio no permita mirar señales casi una a una, ni deducirlas
// restando lo que sirven otras consultas (ver suppressedTables). Puro.
import type { AegisState } from './contract.js';
import { CATEGORY_RANGES, SUBCATEGORY_FIELDS, type TimeRange } from './series.js';

/** Señales mínimas para servir una celda. */
export const MIN_SIGNALS = 5;

/**
 * Días que se guardan: el periodo más largo (los cruces no se comparan con
 * el periodo anterior), más unos días porque su principio se redondea hacia
 * atrás (ver readCrosses en history.ts).
 */
export const KEEP_DAYS = 364;
const KEEP_MARGIN_DAYS = 7;

const AMOUNT = ['ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300'] as const;
/** En el orden del contrato: 0 domingo ... 6 sábado. */
const WEEKDAY = ['buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday'] as const;
const AGE = ['age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus'] as const;
const AVG = ['avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300'] as const;

/** Los contadores de cada familia, por la posición de su tramo (la de SignalRecord). */
export const BAND_FIELDS = { amount: AMOUNT, weekday: WEEKDAY, age: AGE, avg: AVG } as const;

/** Categorías y su primera y última subcategoría (ver series.ts). */
export { CATEGORY_RANGES };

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
 * transacción que no suma unidades (sellar, ofertas, cupones), una que suma
 * más de un tramo de alguna familia o una que no usa exactamente un recibo
 * (`receiptsUsed`, lo que sube usedReceipts): cada señal usa uno, así que
 * una transacción con dos señales que no compartieron nada pasaría por una.
 */
export function signalRecordOf(id: string, t: number, after: AegisState, before: AegisState, receiptsUsed: bigint): SignalRecord | null {
  if (receiptsUsed !== 1n) return null;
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
  const cutoff = now - (KEEP_DAYS + KEEP_MARGIN_DAYS) * 86_400_000;
  const seen = new Set<string>();
  const out: SignalRecord[] = [];
  for (const r of [...records, ...added]) {
    if (r.t < cutoff || seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out.sort((a, b) => a.t - b.t);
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
   * null si la celda está oculta (ver suppressedTables).
   */
  cells: (number | null)[][];
  /** Unidades o señales. */
  unit: 'units' | 'signals';
  /**
   * Señales del periodo dentro del filtro y cuántas compartieron cada
   * familia; null si son menos de `min` (con tan pocas se vería qué compartió
   * cada una). El de una familia también es null si su reparto con el mismo
   * alcance tiene alguna celda oculta con señales: restando las visibles se
   * vería lo oculto. No se sirven totales por fila.
   */
  signals: number | null;
  sharing: Record<Family, number | null> | null;
  min: number;
};

const FAMILIES = ['amount', 'weekday', 'age', 'avg'] as const;
type Family = typeof FAMILIES[number];
const FAMILY_SIZE: Record<Family, number> = { amount: AMOUNT.length, weekday: WEEKDAY.length, age: AGE.length, avg: AVG.length };
const CATEGORIES = CATEGORY_RANGES.length;
const SUBCATEGORIES = SUBCATEGORY_FIELDS.length;

/**
 * Una tabla de cualquier número de ejes, en plano (el último eje es el más
 * rápido): por celda, qué señales caen en ella (su posición en la lista),
 * sus unidades (solo en las de producto) y si se oculta. Las de `fixed` no
 * se ocultan para proteger otras (son contadores públicos); las de `pseudo`
 * nunca se sirven ni se pueden deducir (ver suppressedTables).
 */
type Grid = { dims: number[]; sets: number[][]; units: number[]; hidden: boolean[]; fixed?: boolean; pseudo?: boolean };

function grid(dims: number[], kind: { fixed?: boolean; pseudo?: boolean } = {}): Grid {
  const size = dims.reduce((p, d) => p * d, 1);
  return { dims, sets: Array.from({ length: size }, () => []), units: new Array<number>(size).fill(0), hidden: new Array<boolean>(size).fill(false), ...kind };
}

const at = (g: Grid, coords: number[]) => coords.reduce((k, c, i) => k * g.dims[i]! + c, 0);

/** Una celda de alguna de las tablas. */
type Ref = readonly [Grid, number];

/**
 * Una línea: celdas cuya suma es otra celda que también se sirve (el
 * margen), o que se saca de los contadores públicos (margin null).
 */
type Line = { cells: Ref[]; margin: Ref | null };

/**
 * Las líneas de `g` a lo largo del eje `axis`; `margin` da la celda que suma
 * cada una a partir de las coordenadas de los otros ejes, y `extra`, celdas
 * de otra tabla que también entran en esa suma.
 */
function linesAlong(
  g: Grid, axis: number, margin: (rest: number[]) => Ref | null = () => null, extra: (rest: number[]) => Ref[] = () => [],
): Line[] {
  const others = g.dims.map((d, i) => (i === axis ? 1 : d));
  const lines: Line[] = [];
  const total = others.reduce((p, d) => p * d, 1);
  for (let n = 0; n < total; n++) {
    const coords: number[] = [];
    let rest = n;
    for (let i = others.length - 1; i >= 0; i--) {
      coords[i] = rest % others[i]!;
      rest = Math.floor(rest / others[i]!);
    }
    const cells = Array.from({ length: g.dims[axis]! }, (_, v): Ref => [g, at(g, coords.map((c, i) => (i === axis ? v : c)))]);
    const restCoords = coords.filter((_, i) => i !== axis);
    lines.push({ cells: [...cells, ...extra(restCoords)], margin: margin(restCoords) });
  }
  return lines;
}

const count = ([g, k]: Ref) => g.sets[k]!.length;
const isHidden = ([g, k]: Ref) => g.hidden[k]!;

/**
 * Qué celdas se ocultan, en todas las tablas a la vez. Primero las de menos
 * de `min` señales y las de `alsoHidden`. Luego, como cada línea suma su
 * margen, lo oculto de una línea se deduciría restando las visibles al
 * margen. Así que se ocultan más hasta que:
 * - en una línea con el margen conocido (a la vista o público), lo oculto
 *   con señales sean al menos dos celdas y al menos `min` señales distintas
 *   (se oculta la visible más pequeña; si no queda ninguna, el margen);
 * - en una línea con el margen oculto, haya algo oculto con señales (si
 *   no, sumando las visibles se vería el margen).
 * Una celda vacía oculta no se protege: que valga 0 no dice nada de nadie.
 */
function suppress(grids: readonly Grid[], lines: readonly Line[], min: number, alsoHidden: (g: number, k: number) => boolean): void {
  grids.forEach((g, n) => { g.hidden = g.sets.map((s, k) => g.pseudo === true || s.length < min || alsoHidden(n, k)); });
  const canHide = ([g, k]: Ref) => !g.hidden[k] && !g.fixed && g.sets[k]!.length > 0;
  const smallestVisible = (line: Line): Ref | null => {
    let pick: Ref | null = null;
    for (const ref of line.cells) {
      if (canHide(ref) && (!pick || count(ref) < count(pick))) pick = ref;
    }
    return pick;
  };
  let changed = true;
  while (changed) {
    changed = false;
    for (const line of lines) {
      const hidden = line.cells.filter(ref => isHidden(ref) && count(ref) > 0);
      if (line.margin && isHidden(line.margin)) {
        if (hidden.length > 0 || count(line.margin) === 0) continue;
        const pick = smallestVisible(line);
        if (pick) { pick[0].hidden[pick[1]] = true; changed = true; }
        continue;
      }
      if (hidden.length === 0) continue;
      const distinct = new Set(hidden.flatMap(([g, k]) => g.sets[k]!)).size;
      if (distinct >= min && hidden.length >= 2) continue;
      const pick = smallestVisible(line) ?? (line.margin && canHide(line.margin) ? line.margin : null);
      if (pick) { pick[0].hidden[pick[1]] = true; changed = true; }
    }
    if (!changed) {
      const pick = determinedCell(grids, lines, min, smallestVisible);
      if (pick) { pick[0].hidden[pick[1]] = true; changed = true; }
    }
  }
}

/**
 * La regla por líneas no basta: sumando y restando varias líneas de una
 * tabla a veces queda una sola celda oculta despejada. Para cada tabla, se
 * resuelve el sistema de sus líneas (las incógnitas son sus celdas ocultas
 * con señales y los márgenes ocultos) y, si alguna celda de menos de `min`
 * señales queda despejada, se devuelve la visible que hay que ocultar en una
 * línea suya. null si no hay ninguna.
 */
function determinedCell(
  grids: readonly Grid[], lines: readonly Line[], min: number, smallestVisible: (line: Line) => Ref | null,
): Ref | null {
  const unknown = (ref: Ref) => isHidden(ref) && count(ref) > 0;
  for (const g of grids) {
    if (g.fixed || g.pseudo) continue;
    const own = lines.filter(l => l.cells[0]![0] === g);
    const index = new Map<Grid, Map<number, number>>();
    const vars: Ref[] = [];
    const varOf = (ref: Ref) => {
      let byCell = index.get(ref[0]);
      if (!byCell) index.set(ref[0], byCell = new Map());
      let v = byCell.get(ref[1]);
      if (v === undefined) { byCell.set(ref[1], v = vars.length); vars.push(ref); }
      return v;
    };
    const equations: [number, number][][] = [];
    for (const line of own) {
      const terms: [number, number][] = line.cells.filter(unknown).map(ref => [varOf(ref), 1]);
      if (line.margin && unknown(line.margin)) terms.push([varOf(line.margin), -1]);
      if (terms.length > 0) equations.push(terms);
    }
    if (equations.length === 0) continue;
    // Reducción de Gauss-Jordan (los coeficientes son pequeños: basta con coma flotante y un margen).
    const rows = equations.map(terms => {
      const row = new Float64Array(vars.length);
      for (const [v, c] of terms) row[v] += c;
      return row;
    });
    let r = 0;
    for (let col = 0; col < vars.length && r < rows.length; col++) {
      let p = -1;
      for (let i = r; i < rows.length; i++) if (Math.abs(rows[i]![col]!) > 1e-9) { p = i; break; }
      if (p < 0) continue;
      [rows[r], rows[p]] = [rows[p]!, rows[r]!];
      const pivot = rows[r]!;
      const scale = pivot[col]!;
      for (let j = 0; j < vars.length; j++) pivot[j]! /= scale;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]!;
        const f = row[col]!;
        if (i === r || Math.abs(f) < 1e-12) continue;
        for (let j = 0; j < vars.length; j++) row[j]! -= f * pivot[j]!;
      }
      r++;
    }
    for (let i = 0; i < r; i++) {
      const nonzero: number[] = [];
      rows[i]!.forEach((c, j) => { if (Math.abs(c) > 1e-9) nonzero.push(j); });
      if (nonzero.length !== 1) continue;
      const cell = vars[nonzero[0]!]!;
      if (count(cell) >= min) continue;
      for (const line of own) {
        if (!line.cells.some(([cg, ck]) => cg === cell[0] && ck === cell[1])) continue;
        const pick = smallestVisible(line);
        if (pick) return pick;
      }
    }
  }
  return null;
}

/** Categoría (posición en CATEGORY_RANGES) de una subcategoría. */
function categoryOf(sub: number): number {
  return CATEGORY_RANGES.findIndex(([, lo, hi]) => sub >= lo && sub <= hi);
}

/** Unidades de cada categoría que lleva una señal. */
function unitsByCategory(r: SignalRecord): Map<number, number> {
  const out = new Map<number, number>();
  for (const [s, q] of r.units) {
    const c = categoryOf(s);
    out.set(c, (out.get(c) ?? 0) + q);
  }
  return out;
}

/** Los pares de familias distintas, cada uno una vez y en el orden de FAMILIES. */
const PAIRS = FAMILIES.flatMap((f1, i) => FAMILIES.slice(i + 1).map(f2 => [f1, f2] as const));

/** Tramos de una familia más uno, el último, para quien no la compartió (nunca se sirve). */
const levels = (f: Family) => FAMILY_SIZE[f] + 1;
const levelOf = (r: SignalRecord, f: Family) => (r[f] >= 0 ? r[f] : FAMILY_SIZE[f]);

type SuppressedTables = {
  /** Todas, siempre en el mismo orden (para comparar periodos). */
  grids: Grid[];
  productCats: Grid;
  productSubs: Grid;
  catSignals: Grid;
  band: Record<Family, Grid>;
  catBand: Record<Family, Grid>;
  subBand: Record<Family, Grid>;
  /** f1 antes que f2 en FAMILIES. */
  pair: (f1: Family, f2: Family) => Grid;
  catPair: (f1: Family, f2: Family) => Grid;
};

/**
 * Todas las tablas que el laboratorio puede servir de un periodo, con sus
 * celdas ocultas decididas a la vez: la misma celda sale igual (oculta o no)
 * en cualquier consulta, y lo oculto de una no se deduce restando lo que
 * sirven otras, con otra categoría, con el cruce al revés o con otro
 * periodo. Son:
 *
 * - productCats y productSubs: unidades por categoría y subcategoría. Son
 *   contadores públicos: no se ocultan para proteger otras, y una línea que
 *   suma una de ellas se da por conocida.
 * - catSignals: señales que llevan algo de cada categoría (el `signals` con
 *   filtro de categoría).
 * - band(F): señales por tramo de la familia F, sin filtro. Públicos.
 * - catBand(F): categoría por tramo; con unidades es «categoría por F», con
 *   señales es el reparto de F con filtro de categoría (la misma cuenta).
 * - subBand(F): subcategoría por tramo.
 * - pair(F1, F2): tramo por tramo, sin filtro.
 * - catPair(F1, F2): categoría por tramo por tramo, el cruce de dos familias
 *   con filtro.
 *
 * Cada familia lleva un tramo más, el de quien no la compartió: no se sirve,
 * pero el total menos lo compartido lo deja ver, así que cuenta como una
 * celda más de cada línea. Y una señal con varias categorías cuenta en cada
 * una, así que lo que suman las categorías pasa del total sin filtro: ese
 * exceso entra en cada línea a lo largo de las categorías como una celda
 * (pseudo) que nunca se ve, para que no deje ver por resta qué tramos lleva
 * esa señal.
 *
 * `shorter`: las tablas de los periodos más cortos que acaban a la vez (sus
 * señales son parte de estas). Una celda que se ve en uno de ellos y aquí
 * cambia en menos de `min` señales se oculta aquí: si no, restando los dos
 * periodos se verían esas señales.
 */
export function suppressedTables(records: readonly SignalRecord[], min = MIN_SIGNALS, shorter: readonly SuppressedTables[] = []): SuppressedTables {
  const cats = records.map(unitsByCategory);
  const multi = cats.map(m => m.size > 1);
  const lines: Line[] = [];

  const productCats = grid([CATEGORIES], { fixed: true });
  cats.forEach((m, k) => m.forEach((q, c) => { productCats.sets[c]!.push(k); productCats.units[c]! += q; }));
  const productSubs = grid([SUBCATEGORIES], { fixed: true });
  records.forEach((r, k) => r.units.forEach(([s, q]) => { productSubs.sets[s]!.push(k); productSubs.units[s]! += q; }));

  // Lo que suman las categorías de más: las señales con varias.
  const excessAll = grid([1], { pseudo: true });
  records.forEach((_, k) => { if (multi[k]) excessAll.sets[0]!.push(k); });
  const catSignals = grid([CATEGORIES]);
  cats.forEach((m, k) => m.forEach((_, c) => catSignals.sets[c]!.push(k)));
  lines.push(...linesAlong(catSignals, 0, () => null, () => [[excessAll, 0]]));

  const band = {} as Record<Family, Grid>;
  const catBand = {} as Record<Family, Grid>;
  const subBand = {} as Record<Family, Grid>;
  const pseudo: Grid[] = [excessAll];
  for (const f of FAMILIES) {
    const b = band[f] = grid([levels(f)], { fixed: true });
    records.forEach((r, k) => b.sets[levelOf(r, f)]!.push(k));

    const excess = grid([levels(f)], { pseudo: true });
    records.forEach((r, k) => { if (multi[k]) excess.sets[levelOf(r, f)]!.push(k); });
    pseudo.push(excess);

    const cb = catBand[f] = grid([CATEGORIES, levels(f)]);
    records.forEach((r, k) => cats[k]!.forEach((q, c) => {
      const i = at(cb, [c, levelOf(r, f)]);
      cb.sets[i]!.push(k);
      cb.units[i]! += q;
    }));
    // Filas: suman las unidades de la categoría (públicas) y sus señales (catSignals).
    lines.push(...linesAlong(cb, 1, () => null), ...linesAlong(cb, 1, ([c]) => [catSignals, c!]));
    lines.push(...linesAlong(cb, 0, () => null, ([i]) => [[excess, i!]]));

    const sb = subBand[f] = grid([SUBCATEGORIES, levels(f)]);
    records.forEach((r, k) => r.units.forEach(([s, q]) => {
      const i = at(sb, [s, levelOf(r, f)]);
      sb.sets[i]!.push(k);
      sb.units[i]! += q;
    }));
    lines.push(...linesAlong(sb, 1, () => null));
    CATEGORY_RANGES.forEach(([, lo, hi], c) => {
      for (let i = 0; i < levels(f); i++) {
        lines.push({ cells: Array.from({ length: hi - lo + 1 }, (_, n): Ref => [sb, at(sb, [lo + n, i])]), margin: [cb, at(cb, [c, i])] });
      }
    });
  }

  const pair = new Map<string, Grid>();
  const catPair = new Map<string, Grid>();
  for (const [f1, f2] of PAIRS) {
    const p = grid([levels(f1), levels(f2)]);
    records.forEach((r, k) => p.sets[at(p, [levelOf(r, f1), levelOf(r, f2)])]!.push(k));
    lines.push(...linesAlong(p, 1, () => null), ...linesAlong(p, 0, () => null));
    pair.set(`${f1}:${f2}`, p);

    const excess = grid([levels(f1), levels(f2)], { pseudo: true });
    records.forEach((r, k) => { if (multi[k]) excess.sets[at(excess, [levelOf(r, f1), levelOf(r, f2)])]!.push(k); });
    pseudo.push(excess);

    const cp = grid([CATEGORIES, levels(f1), levels(f2)]);
    records.forEach((r, k) => cats[k]!.forEach((_, c) => cp.sets[at(cp, [c, levelOf(r, f1), levelOf(r, f2)])]!.push(k)));
    const cb1 = catBand[f1];
    const cb2 = catBand[f2];
    lines.push(
      ...linesAlong(cp, 2, ([c, i]) => [cb1, at(cb1, [c!, i!])]),
      ...linesAlong(cp, 1, ([c, j]) => [cb2, at(cb2, [c!, j!])]),
      ...linesAlong(cp, 0, ([i, j]) => [p, at(p, [i!, j!])], ([i, j]) => [[excess, at(excess, [i!, j!])]]),
    );
    catPair.set(`${f1}:${f2}`, cp);
  }

  const grids = [
    productCats, productSubs, catSignals, ...pseudo,
    ...FAMILIES.flatMap(f => [band[f], catBand[f], subBand[f]]), ...pair.values(), ...catPair.values(),
  ];
  // Las señales de cada periodo más corto son las últimas de este (acaban a
  // la vez): una celda de aquí cambia respecto a la de allí en `diff` señales.
  suppress(grids, lines, min, (n, k) => shorter.some(s => {
    const other = s.grids[n]!;
    if (other.pseudo || grids[n]!.fixed || other.hidden[k]) return false;
    const diff = grids[n]!.sets[k]!.length - other.sets[k]!.length;
    return diff > 0 && diff < min;
  }));
  return {
    grids, productCats, productSubs, catSignals, band, catBand, subBand,
    pair: (f1: Family, f2: Family) => pair.get(`${f1}:${f2}`)!,
    catPair: (f1: Family, f2: Family) => catPair.get(`${f1}:${f2}`)!,
  };
}

// Las tablas de los periodos pedidos hace poco, por principio del periodo:
// calcularlas recorre todas sus señales varias veces, y el laboratorio pide
// varias tablas seguidas del mismo periodo. Por lista de señales: la de
// history.ts se cambia por otra cada vez que llega alguna.
let tablesCache: { records: readonly SignalRecord[]; byKey: Map<string, SuppressedTables> } | null = null;

/**
 * Las tablas del periodo que empieza en `from`, con las de los periodos más
 * cortos que acaban a la vez (los que empiezan en `shorterFroms`) ya
 * decididas antes.
 */
function tablesFor(records: readonly SignalRecord[], from: number, to: number, shorterFroms: readonly number[], min: number): SuppressedTables {
  const starts = [...new Set([from, ...shorterFroms.filter(s => s > from)])].sort((a, b) => b - a);
  if (tablesCache?.records !== records || tablesCache.byKey.size >= 16) tablesCache = { records, byKey: new Map() };
  const cache = tablesCache.byKey;
  const done: SuppressedTables[] = [];
  for (const start of starts) {
    const period = records.filter(r => r.t >= start && r.t <= to);
    const key = `${start}:${min}:${period.length}:${starts.filter(s => s > start).join(',')}`;
    let tables = cache.get(key);
    if (!tables) cache.set(key, tables = suppressedTables(period, min, done));
    done.push(tables);
  }
  return done.at(-1)!;
}

/** Una celda tal como se sirve: unidades o señales, o null si está oculta. */
const served = (g: Grid, k: number, unit: 'units' | 'signals') => (g.hidden[k] ? null : unit === 'units' ? g.units[k]! : g.sets[k]!.length);

/**
 * El cruce de dos dimensiones (o el reparto de una) entre `from` y `to`.
 * Con categoría, solo cuentan las señales que llevan algo de ella, y de sus
 * productos solo los de ella. Categoría y subcategoría no se cruzan entre sí.
 * Las celdas ocultas salen de suppressedTables, con todas las señales del
 * periodo, sea cual sea el filtro, y teniendo en cuenta los periodos más
 * cortos que también se sirven (los que empiezan en `shorterFroms`).
 */
export function crossTable(
  records: readonly SignalRecord[],
  query: Omit<CrossQuery, 'range'>,
  from: number,
  to: number,
  min = MIN_SIGNALS,
  shorterFroms: readonly number[] = [],
): CrossTable {
  const index = query.category === null ? -1 : CATEGORY_RANGES.findIndex(([f]) => f === query.category);
  const cat = index >= 0 ? index : null;
  const period = records.filter(r => r.t >= from && r.t <= to);
  const inScope = cat === null ? period : period.filter(r => r.units.some(([s]) => categoryOf(s) === cat));
  const tables = tablesFor(records, from, to, shorterFroms, min);
  const rows = keysOf(query.a, cat);
  const cols = query.b ? keysOf(query.b, cat) : null;
  const unit = isProduct(query.a) || (query.b !== null && isProduct(query.b)) ? 'units' : 'signals';

  // La celda de la fila `ka` y la columna `kb` (claves como en keysOf). El
  // cruce al revés sale de la misma tabla: producto primero y las familias
  // en el orden de FAMILIES.
  const fam = (d: Dimension) => d as Family;
  const rowOf = (d: Dimension, key: string) => (d === 'cat'
    ? CATEGORY_RANGES.findIndex(([f]) => f === key)
    : d === 'sub' ? (SUBCATEGORY_FIELDS as readonly string[]).indexOf(key) : Number(key));
  const cell = (ka: string, kb: string | null): number | null => {
    let [a, b, x, y] = [query.a, query.b, rowOf(query.a, ka), kb === null ? -1 : rowOf(query.b!, kb)];
    if (b !== null && (isProduct(b) || (!isProduct(a) && FAMILIES.indexOf(fam(b)) < FAMILIES.indexOf(fam(a))))) {
      [a, b, x, y] = [b, a, y, x];
    }
    if (b === null) {
      if (a === 'cat') return served(tables.productCats, x, unit);
      if (a === 'sub') return served(tables.productSubs, x, unit);
      if (cat === null) return served(tables.band[fam(a)], x, unit);
      const g = tables.catBand[fam(a)];
      return served(g, at(g, [cat, x]), unit);
    }
    if (a === 'cat') { const g = tables.catBand[fam(b)]; return served(g, at(g, [x, y]), unit); }
    if (a === 'sub') { const g = tables.subBand[fam(b)]; return served(g, at(g, [x, y]), unit); }
    if (cat === null) { const g = tables.pair(fam(a), fam(b)); return served(g, at(g, [x, y]), unit); }
    const g = tables.catPair(fam(a), fam(b));
    return served(g, at(g, [cat, x, y]), unit);
  };
  const cells = rows.map(ka => (cols ?? [null]).map(kb => cell(ka, kb)));

  // Señales con el filtro: sin categoría, el total (público); con ella, su
  // celda de catSignals, que puede estar oculta.
  const signals = inScope.length < min || (cat !== null && tables.catSignals.hidden[cat]) ? null : inScope.length;
  // Cuántas compartieron cada familia: el total menos el tramo de quien no
  // la compartió. Si su reparto con el mismo alcance (con ese tramo) tiene
  // alguna celda oculta con señales, restando las visibles se vería lo
  // oculto: entonces no se sirve.
  const shared = (f: Family) => {
    const n = inScope.filter(r => r[f] >= 0).length;
    if (n < min) return null;
    const g = cat === null ? tables.band[f] : tables.catBand[f];
    const line = Array.from({ length: levels(f) }, (_, i) => (cat === null ? i : at(g, [cat, i])));
    return line.some(k => g.hidden[k] && g.sets[k]!.length > 0) ? null : n;
  };
  return {
    a: query.a,
    b: query.b,
    rows,
    cols,
    cells,
    unit,
    signals,
    sharing: signals === null ? null : { amount: shared('amount'), weekday: shared('weekday'), age: shared('age'), avg: shared('avg') },
    min,
  };
}

const FILE_VERSION = 1;

/**
 * Las apuntadas en texto, para guardarlas en disco (ver history.ts), con el
 * bloque hasta el que se han mirado todas las transacciones (`coveredTo`,
 * null si aún no se sabe).
 */
export function serializeRecords(contractAddress: string, records: readonly SignalRecord[], coveredTo: number | null = null): string {
  return JSON.stringify({ version: FILE_VERSION, contractAddress, coveredTo, records });
}

/** Lo contrario de serializeRecords; vacío si es de otro contrato o de otro formato. */
export function parseRecordsFile(text: string, contractAddress: string): { records: SignalRecord[]; coveredTo: number | null } {
  const saved = JSON.parse(text) as { version?: number; contractAddress?: string; coveredTo?: unknown; records?: SignalRecord[] };
  if (saved.version !== FILE_VERSION || saved.contractAddress !== contractAddress || !Array.isArray(saved.records)) return { records: [], coveredTo: null };
  return { records: saved.records, coveredTo: typeof saved.coveredTo === 'number' ? saved.coveredTo : null };
}

/** Solo las apuntadas de parseRecordsFile. */
export function parseRecords(text: string, contractAddress: string): SignalRecord[] {
  return parseRecordsFile(text, contractAddress).records;
}
