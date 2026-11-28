// Base histórica del Mercado: las señales del contrato anterior de Preprod
// (el de `main`), que son públicas y se leen de la cadena (ver
// legacyChain.ts). Aquel contrato solo guardaba unidades por categoría y
// subcategoría, así que de cada señal se sabe de verdad cuándo se publicó
// (su bloque) y qué productos llevaba. Lo que no guardaba (tramo del importe,
// fecha de compra, edad y ticket medio) se genera aquí, igual en cada
// arranque: sale de una semilla fija y del identificador de la señal.
//
// Además, cada día desde BACKFILL_FIRST_DAY hasta ahora se completa con
// señales generadas hasta un volumen creíble (ver dayTarget): estable o
// creciendo despacio, con semana y algo de ruido, y con el pico real de
// octubre suavizado con los días de al lado. Las leídas no se tocan. Los
// días siguen llegando solos: lo generado de cada día ya está decidido y se
// sirve a medida que pasa su hora (ver generatedSignals).
//
// Con todo eso se monta lo mismo que history.ts saca del contrato propio
// (instantáneas por hora, señales para los cruces, unidades por día de
// compra) y se junta con ello. Las cargas de datos de demo del contrato
// propio (seed) se restan: esta base las sustituye. Puro, sin estado.
import type { AegisState, LedgerCounts } from './contract.js';
import { BAND_FIELDS, CATEGORY_RANGES, type SignalRecord } from './crosses.js';
import {
  COUNTER_FIELDS, DAY_MS, HOUR_MS, NON_PURCHASE_FIELDS, SUBCATEGORY_FIELDS, ZERO_COUNTERS, purchaseDayOf, purchaseDayStart,
  type Change, type Counts, type DayUnits, type Snapshot,
} from './series.js';

// --- Lo que se lee de la cadena ---

/**
 * Campos del ledger del contrato anterior, en su orden de declaración
 * (`git show main:contract/aegis.compact`). El compilador los reparte en
 * grupos de celdas: los 7 primeros en el grupo 0, los 15 siguientes en el 1
 * y el resto en el 2 (ver LEGACY_GROUP_START), como se ve en los accesores
 * de `main:contract/managed/aegis/contract/index.js`.
 */
const LEGACY_FIELDS = [
  'signalsElectronics', 'signalsFashion', 'signalsFood', 'signalsSports', 'signalsHome', 'signalsOther',
  'signalsMobile', 'signalsTablet', 'signalsComputer', 'signalsCamera', 'signalsAudio', 'signalsGaming',
  'signalsShoes', 'signalsTops', 'signalsBottoms', 'signalsAccessories', 'signalsOuterwear',
  'signalsGroceries', 'signalsRestaurant', 'signalsCafes', 'signalsFastfood', 'signalsLocalshops',
  'signalsEquipment', 'signalsClothing', 'signalsFootwear', 'signalsSupplements',
  'signalsFurniture', 'signalsAppliances', 'signalsDecor', 'signalsTools',
  'totalSignals', 'campaignCount', 'isSeeded',
] as const;
const LEGACY_GROUP_START = [0, 7, 22] as const;
const LEGACY_TOTAL = LEGACY_FIELDS.indexOf('totalSignals');
const LEGACY_SEEDED = LEGACY_FIELDS.indexOf('isSeeded');

/** Número de una clave del camino de un `idx` (un entero en little-endian; vacío es 0), o null si no lo es. */
function keyNumber(key: unknown): number | null {
  const k = key as { tag?: unknown; value?: { value?: unknown } } | null;
  if (k?.tag !== 'value' || !Array.isArray(k.value?.value)) return null;
  const bytes: unknown = k.value.value[0];
  if (!(bytes instanceof Uint8Array) || bytes.length > 4) return null;
  let n = 0;
  for (let i = bytes.length - 1; i >= 0; i--) n = n * 256 + bytes[i]!;
  return n;
}

/**
 * Lo que suma a cada contador el programa público de una llamada al
 * contrato anterior (el transcript que va en la transacción): un incremento
 * de Counter son las operaciones `idx` (con el camino a su celda), `addi`
 * (cuánto) e `ins`. Devuelve, por posición en LEGACY_FIELDS, lo sumado.
 */
export function programIncrements(program: readonly unknown[]): Map<number, number> {
  const sums = new Map<number, number>();
  let slot: number | null = null;
  for (const op of program) {
    if (typeof op !== 'object' || op === null) continue;
    const o = op as { idx?: { pushPath?: unknown; path?: unknown }; addi?: { immediate?: unknown }; ins?: unknown };
    if (o.idx) {
      slot = null;
      const path = o.idx.path;
      if (o.idx.pushPath !== true || !Array.isArray(path) || path.length !== 2) continue;
      const group = keyNumber(path[0]);
      const cell = keyNumber(path[1]);
      if (group === null || cell === null || group >= LEGACY_GROUP_START.length) continue;
      const at = LEGACY_GROUP_START[group]! + cell;
      if (at < LEGACY_FIELDS.length) slot = at;
    } else if (o.addi) {
      const n = o.addi.immediate;
      if (slot !== null && typeof n === 'number' && Number.isInteger(n) && n > 0) sums.set(slot, (sums.get(slot) ?? 0) + n);
    } else if (o.ins) {
      slot = null;
    }
  }
  return sums;
}

const SUBCATEGORY_INDEX = new Map<string, number>(SUBCATEGORY_FIELDS.map((f, i) => [f, i]));

/**
 * Las unidades por subcategoría (índice de SUBCATEGORY_FIELDS) de una señal
 * del contrato anterior, a partir de lo que suma su programa, o null si no
 * es una señal: no suma unidades, es una carga de demo, o el total que suma
 * no coincide con el de sus subcategorías.
 */
export function signalUnits(increments: ReadonlyMap<number, number>): [number, number][] | null {
  if (increments.has(LEGACY_SEEDED)) return null;
  const units: [number, number][] = [];
  let sum = 0;
  increments.forEach((n, slot) => {
    const sub = SUBCATEGORY_INDEX.get(LEGACY_FIELDS[slot]!);
    if (sub === undefined) return;
    units.push([sub, n]);
    sum += n;
  });
  if (units.length === 0 || increments.get(LEGACY_TOTAL) !== sum) return null;
  return units.sort((a, b) => a[0] - b[0]);
}

/** Una señal leída de la cadena (o generada): cuándo y qué productos. */
export type LegacySignal = {
  /** Bloque y principio del hash de su transacción; las generadas, `syn:día:n`. */
  id: string;
  /** Bloque (0 en las generadas). */
  h: number;
  t: number;
  /** [índice de subcategoría, unidades]. */
  units: [number, number][];
};

// --- Generación: igual en cada arranque ---

/** Semilla de todo lo generado. Cambiarla cambia todas las cifras generadas. */
const SEED = 'aegis-legacy-1';

/** Huella de 32 bits de un texto (FNV-1a). */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Generador de números entre 0 y 1 a partir de una semilla (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Posición elegida con esos pesos, para un número `u` entre 0 y 1. */
function pick(weights: readonly number[], u: number): number {
  const total = weights.reduce((a, b) => a + b, 0);
  let left = u * total;
  for (let i = 0; i < weights.length; i++) {
    left -= weights[i]!;
    if (left < 0) return i;
  }
  return weights.length - 1;
}

/** Un valor entre -1 y 1, más probable cerca de 0. */
const noise = (rand: () => number) => (rand() + rand() + rand() - 1.5) / 1.5;

/**
 * Primer día (de compra, ver purchaseDayOf) con señales generadas: el 28 de
 * agosto de 2026, unos 90 días antes de cuando se monta esta base. Es fijo
 * para que los totales no cambien de un arranque a otro.
 */
export const BACKFILL_FIRST_DAY = purchaseDayOf(Date.UTC(2026, 7, 28, 12));
/** Señales de un día a partir de las cuales el contrato anterior ya tiene actividad regular (sin ninguno así no se genera nada). */
const DENSE_DAY_SIGNALS = 50;
/** Días que tarda en completarse la deriva de los repartos (ver progress). */
const DRIFT_DAYS = 120;

/** Cuánto ha avanzado la deriva en un instante, de 0 a 1: los repartos cambian despacio con el tiempo. */
function progress(t: number): number {
  return Math.min(1, Math.max(0, (t - purchaseDayStart(BACKFILL_FIRST_DAY)) / (DRIFT_DAYS * DAY_MS)));
}

// Por subcategoría, en el orden de SUBCATEGORY_FIELDS: precio de una unidad
// (mediana en euros y dispersión), reparto por edad (los 6 tramos) y peso de
// cada día de la semana (0 domingo ... 6 sábado) al comprar.
const WEEK_FLAT = [1, 1, 1, 1, 1, 1, 1];
const WEEK_ELECTRONICS = [0.9, 0.9, 0.85, 0.9, 1, 1.3, 1.45];
const WEEK_FASHION = [1, 0.7, 0.7, 0.8, 0.9, 1.3, 1.8];
const WEEK_SPORTS = [1.3, 0.8, 0.8, 0.85, 0.9, 1, 1.6];
const WEEK_HOME = [1.2, 0.7, 0.7, 0.75, 0.8, 1.1, 1.9];
const PROFILES: readonly { price: readonly [number, number]; age: readonly number[]; week: readonly number[]; weight: number }[] = [
  /* mobile */ { price: [420, 1], age: [22, 30, 22, 14, 8, 4], week: WEEK_ELECTRONICS, weight: 529 },
  /* tablet */ { price: [330, 0.8], age: [12, 24, 26, 20, 12, 6], week: WEEK_ELECTRONICS, weight: 222 },
  /* computer */ { price: [780, 0.8], age: [18, 30, 26, 15, 8, 3], week: WEEK_ELECTRONICS, weight: 211 },
  /* camera */ { price: [450, 0.9], age: [10, 24, 26, 20, 13, 7], week: WEEK_ELECTRONICS, weight: 96 },
  /* audio */ { price: [70, 1.2], age: [26, 30, 20, 13, 8, 3], week: WEEK_ELECTRONICS, weight: 390 },
  /* gaming */ { price: [65, 1.2], age: [38, 34, 17, 7, 3, 1], week: WEEK_ELECTRONICS, weight: 366 },
  /* shoes */ { price: [70, 0.7], age: [28, 30, 20, 12, 7, 3], week: WEEK_FASHION, weight: 475 },
  /* tops */ { price: [28, 0.8], age: [30, 28, 19, 12, 7, 4], week: WEEK_FASHION, weight: 605 },
  /* bottoms */ { price: [42, 0.7], age: [26, 28, 21, 13, 8, 4], week: WEEK_FASHION, weight: 444 },
  /* accessories */ { price: [22, 1], age: [24, 26, 20, 14, 10, 6], week: WEEK_FASHION, weight: 344 },
  /* outerwear */ { price: [110, 0.8], age: [16, 26, 24, 17, 11, 6], week: WEEK_FASHION, weight: 287 },
  /* groceries */ { price: [34, 1], age: [7, 20, 25, 22, 15, 11], week: [0.6, 1.1, 0.9, 0.9, 1, 1.3, 1.7], weight: 1064 },
  /* restaurant */ { price: [38, 0.8], age: [12, 28, 25, 18, 11, 6], week: [1.5, 0.5, 0.6, 0.7, 1, 1.6, 1.9], weight: 682 },
  /* cafes */ { price: [6.5, 0.8], age: [24, 30, 20, 13, 8, 5], week: [0.8, 1.2, 1.2, 1.2, 1.2, 1.1, 0.9], weight: 1301 },
  /* fastfood */ { price: [11, 0.6], age: [36, 30, 17, 10, 5, 2], week: [1.3, 0.8, 0.8, 0.8, 0.9, 1.5, 1.6], weight: 1196 },
  /* localshops */ { price: [16, 1], age: [8, 18, 22, 22, 17, 13], week: [0.3, 1.1, 1.1, 1.1, 1.1, 1.2, 1.5], weight: 404 },
  /* equipment */ { price: [60, 1.2], age: [20, 30, 25, 15, 7, 3], week: WEEK_SPORTS, weight: 221 },
  /* clothing */ { price: [38, 0.8], age: [24, 32, 23, 13, 6, 2], week: WEEK_SPORTS, weight: 275 },
  /* footwear */ { price: [85, 0.6], age: [22, 32, 24, 13, 6, 3], week: WEEK_SPORTS, weight: 222 },
  /* supplements */ { price: [29, 0.6], age: [20, 38, 24, 11, 5, 2], week: WEEK_SPORTS, weight: 199 },
  /* furniture */ { price: [240, 1.1], age: [5, 24, 30, 22, 13, 6], week: WEEK_HOME, weight: 152 },
  /* appliances */ { price: [190, 1.1], age: [3, 18, 28, 25, 17, 9], week: WEEK_HOME, weight: 201 },
  /* decor */ { price: [32, 1], age: [10, 24, 26, 20, 13, 7], week: WEEK_HOME, weight: 346 },
  /* tools */ { price: [36, 1], age: [4, 14, 24, 27, 20, 11], week: WEEK_HOME, weight: 141 },
  /* other */ { price: [24, 1.1], age: [14, 22, 22, 18, 14, 10], week: WEEK_FLAT, weight: 217 },
];

/** Cortes del importe en euros, los del contrato (ver contract/signal.ts). */
const AMOUNT_LIMITS = [20, 50, 100, 300];
/** Cuánto gasta cada tramo de edad respecto a la media. */
const SPEND_BY_AGE = [0.85, 0.95, 1.05, 1.1, 1.05, 0.95];
/** Tramo de ticket medio típico de cada tramo de edad (en la escala 0..4). */
const AVG_BY_AGE = [1.2, 1.7, 2.1, 2.2, 2, 1.6];
/** Peso de publicar la señal el mismo día de la compra, al día siguiente... hasta 6 días después. */
const LAG_WEIGHTS = [0.46, 0.2, 0.12, 0.08, 0.06, 0.05, 0.03];

/** Día de la semana de un día de compra, como el contrato: 0 domingo ... 6 sábado (el 1-1-1970 fue jueves). */
export function weekdayOfDay(day: number): number {
  return (((day + 4) % 7) + 7) % 7;
}

/** La subcategoría con más unidades de una señal (la primera si empatan). */
function mainSubcategory(units: readonly [number, number][]): number {
  let best = units[0]!;
  for (const u of units) if (u[1] > best[1]) best = u;
  return best[0];
}

/** Una señal de la base con todo lo que se sirve de ella. */
export type LegacyRecord = SignalRecord & {
  /** Bloque (0 en las generadas). */
  h: number;
  /** Día de compra si compartió la fecha; -1 si no. */
  day: number;
};

/**
 * La señal con lo que el contrato anterior no guardaba, generado: primero lo
 * que sería verdad de esa compra (edad de quien compra según lo que compra,
 * importe según productos y edad, ticket medio según edad e importe, día de
 * la compra según el producto y la edad) y luego qué de ello decide
 * compartir. Con el tiempo (ver progress) compra gente algo más joven, sube
 * un poco el importe y se comparte más. Siempre igual para la misma señal.
 */
export function withAttributes(signal: LegacySignal): LegacyRecord {
  const rand = rng(hash32(`${SEED}:${signal.id}`));
  const p = progress(signal.t);
  const profile = PROFILES[mainSubcategory(signal.units)]!;

  const age = pick(profile.age.map((w, i) => (i <= 1 ? w * (1 + 0.5 * p) : w)), rand());

  let euros = 0;
  for (const [sub, qty] of signal.units) {
    const [median, spread] = PROFILES[sub]!.price;
    euros += qty * median * Math.exp(spread * noise(rand));
  }
  euros *= SPEND_BY_AGE[age]! * (1 + 0.12 * p);
  const below = AMOUNT_LIMITS.findIndex((limit) => euros < limit);
  const amountBand = below === -1 ? AMOUNT_LIMITS.length : below;

  const avgBand = Math.min(4, Math.max(0, Math.round(0.3 * AVG_BY_AGE[age]! + 0.65 * amountBand + 1.4 * noise(rand))));

  // Los jóvenes compran más en viernes y sábado; los mayores, entre semana.
  const week = profile.week.map((w, d) => (age <= 1 && d >= 5 ? w * 1.2 : age >= 4 && d >= 1 && d <= 4 ? w * 1.2 : w));
  const signalDay = purchaseDayOf(signal.t);
  const lag = pick(LAG_WEIGHTS.map((w, l) => w * week[weekdayOfDay(signalDay - l)]!), rand());
  const purchaseDay = signalDay - lag;

  // Quien comparte una cosa tiende a compartir las demás; los jóvenes, algo más.
  const lean = 0.3 * (rand() - 0.5) + (age <= 1 ? 0.05 : age >= 4 ? -0.07 : 0);
  const shares = (base: number, growth: number) => rand() < base + growth * p + lean;
  const shareAmount = shares(0.7, 0.12);
  const shareDate = shares(0.64, 0.12);
  const shareAge = shares(0.52, 0.14);
  const shareAvg = shares(0.44, 0.14);

  return {
    id: signal.id,
    h: signal.h,
    t: signal.t,
    units: signal.units,
    amount: shareAmount ? amountBand : -1,
    weekday: shareDate ? weekdayOfDay(purchaseDay) : -1,
    age: shareAge ? age : -1,
    avg: shareAvg ? avgBand : -1,
    day: shareDate ? purchaseDay : -1,
  };
}

/** Primer día de compra con actividad regular (DENSE_DAY_SIGNALS señales o más), o null si ninguno llega. */
export function denseStartDay(signals: readonly LegacySignal[], min = DENSE_DAY_SIGNALS): number | null {
  const perDay = new Map<number, number>();
  let first: number | null = null;
  for (const s of signals) {
    const day = purchaseDayOf(s.t);
    const n = (perDay.get(day) ?? 0) + 1;
    perDay.set(day, n);
    if (n >= min && (first === null || day < first)) first = day;
  }
  return first;
}

/** Peso de cada día de la semana en el número de señales de un día. */
const VOLUME_BY_WEEKDAY = [1.1, 0.85, 0.85, 0.9, 0.95, 1.15, 1.3];
/** Peso de cada hora del día (hora fija UTC+1) al publicar una señal generada. */
const HOUR_WEIGHTS = [1, 0.5, 0.3, 0.2, 0.2, 0.4, 1, 2, 3.5, 5, 6, 6.5, 7, 7.5, 6, 5, 5.5, 6.5, 7.5, 8, 7, 5, 3, 2];
/**
 * Señales al día, antes de ajustar por día de la semana: las del primer día
 * (BACKFILL_FIRST_DAY), el techo al que se acercan y en cuántos días se
 * recorren casi dos tercios del camino. Suben deprisa al principio y luego
 * cada vez más despacio, también en los días que aún no han llegado.
 */
const DAILY_VOLUME = { first: 110, top: 360, days: 90 } as const;
/** Ondulación de unas tres semanas sobre el volumen, y ruido de cada día. */
const VOLUME_WAVE = { amplitude: 0.06, days: 23 } as const;
const VOLUME_NOISE = 0.1;
/**
 * Lo que hacen los días de alrededor cuando las señales leídas de un día
 * pasan de su volumen (el pico de octubre), en proporción a lo que pasan:
 * los días de antes suben un poco (`before`, repartido en `rampDays`) y los
 * de después bajan (`after`, cada vez menos durante `slackDays`), como tras
 * una campaña, que adelanta compras. Así el pico no sale de la nada y no
 * infla las comparaciones del mes en que cae. Ningún día baja de `floor`
 * veces su volumen.
 */
const PEAK_SHAPE = { before: 0.2, rampDays: 4, after: 0.6, slackDays: 21, decay: 7, floor: 0.3 } as const;
/** Cuánto sube y baja, en ciclos de varias semanas, lo que se compra de cada categoría. */
const CATEGORY_SWING = { amplitude: 0.15, minDays: 40, maxDays: 100 } as const;
/** Peso de que una señal generada lleve 1, 2 o 3 productos distintos, y de 1, 2 o 3 unidades de cada uno (como las reales). */
const LINES_WEIGHTS = [0.6, 0.3, 0.1];
const QTY_WEIGHTS = [0.93, 0.035, 0.035];

/** Categoría (posición en CATEGORY_RANGES) de una subcategoría. */
const categoryOf = (sub: number) => CATEGORY_RANGES.findIndex(([, lo, hi]) => sub >= lo && sub <= hi);

/** Señales de un día antes de ajustar por día de la semana, ruido y pico. */
export function baseVolume(day: number): number {
  const k = Math.max(0, day - BACKFILL_FIRST_DAY);
  const curve = DAILY_VOLUME.top - (DAILY_VOLUME.top - DAILY_VOLUME.first) * Math.exp(-k / DAILY_VOLUME.days);
  return curve * (1 + VOLUME_WAVE.amplitude * Math.sin((2 * Math.PI * k) / VOLUME_WAVE.days));
}

/** Señales leídas de la cadena por día de compra. */
function readPerDay(signals: readonly LegacySignal[]): Map<number, number> {
  const perDay = new Map<number, number>();
  for (const s of signals) {
    const day = purchaseDayOf(s.t);
    perDay.set(day, (perDay.get(day) ?? 0) + 1);
  }
  return perDay;
}

/** Lo que se suma (o se resta) al volumen de cada día por los picos de las leídas (ver PEAK_SHAPE). */
function peakShape(read: ReadonlyMap<number, number>): Map<number, number> {
  const { before, rampDays, after, slackDays, decay } = PEAK_SHAPE;
  const ramp = Array.from({ length: rampDays }, (_, i) => rampDays - i);
  const slack = Array.from({ length: slackDays }, (_, i) => Math.exp(-i / decay));
  const total = (list: number[]) => list.reduce((a, b) => a + b, 0);
  const [rampSum, slackSum] = [total(ramp), total(slack)];
  const out = new Map<number, number>();
  const add = (day: number, n: number) => out.set(day, (out.get(day) ?? 0) + n);
  read.forEach((n, day) => {
    const excess = n - baseVolume(day) * VOLUME_BY_WEEKDAY[weekdayOfDay(day)]!;
    if (excess <= 0) return;
    ramp.forEach((w, i) => add(day - 1 - i, (before * excess * w) / rampSum));
    slack.forEach((w, i) => add(day + 1 + i, (-after * excess * w) / slackSum));
  });
  return out;
}

/**
 * Cuántas señales en total (leídas más generadas) tiene un día: su volumen
 * (más lo que suma o resta un pico cercano, `shape`) por su día de la
 * semana, con algo de ruido. Cada día sale de su propia semilla.
 */
export function dayTarget(day: number, shape = 0): number {
  const rand = rng(hash32(`${SEED}:day:${day}`));
  const volume = Math.max(PEAK_SHAPE.floor * baseVolume(day), baseVolume(day) + shape);
  return Math.max(1, Math.round(volume * VOLUME_BY_WEEKDAY[weekdayOfDay(day)]! * (1 + VOLUME_NOISE * noise(rand))));
}

/**
 * Señales generadas de cada día, de `firstDay` a `lastDay` (incluido): las
 * que faltan a las leídas de ese día para llegar a dayTarget; ninguna si las
 * leídas ya pasan.
 */
export function generatedPerDay(signals: readonly LegacySignal[], firstDay: number, lastDay: number): Map<number, number> {
  const read = readPerDay(signals);
  const shape = peakShape(read);
  const out = new Map<number, number>();
  for (let day = firstDay; day <= lastDay; day++) {
    out.set(day, Math.max(0, dayTarget(day, shape.get(day) ?? 0) - (read.get(day) ?? 0)));
  }
  return out;
}

/** Cuánto pesa una categoría un día: sube y baja despacio, cada una con su ciclo y su momento. */
function categorySwing(category: number, day: number): number {
  const rand = rng(hash32(`${SEED}:swing:${category}`));
  const period = CATEGORY_SWING.minDays + (CATEGORY_SWING.maxDays - CATEGORY_SWING.minDays) * rand();
  const phase = 2 * Math.PI * rand();
  return 1 + CATEGORY_SWING.amplitude * Math.sin((2 * Math.PI * (day - BACKFILL_FIRST_DAY)) / period + phase);
}

/**
 * Las `count` señales generadas de un día, el día entero (quien las use se
 * queda con las ya publicadas): los productos repartidos como en las señales
 * reales, algo distinto cada semana y cada categoría con su ciclo (ver
 * categorySwing). Cada señal sale de su propia semilla: la n-ésima de un día
 * es siempre la misma, se pidan las que se pidan.
 */
export function daySignals(day: number, count: number): LegacySignal[] {
  // Cada semana, cada subcategoría pesa entre un 25 % menos y un 25 % más.
  const week = Math.floor((day + 4) / 7);
  const weights = PROFILES.map((profile, sub) => profile.weight
    * (0.75 + 0.5 * rng(hash32(`${SEED}:week:${week}:${sub}`))())
    * categorySwing(categoryOf(sub), day));
  const signals: LegacySignal[] = [];
  for (let n = 0; n < count; n++) {
    const rand = rng(hash32(`${SEED}:day:${day}:${n}`));
    const t = purchaseDayStart(day) + Math.floor((pick(HOUR_WEIGHTS, rand()) + rand()) * HOUR_MS);
    const lines = pick(LINES_WEIGHTS, rand()) + 1;
    const units = new Map<number, number>();
    let category = -1;
    for (let line = 0; line < lines; line++) {
      // Lo normal es que los productos de una compra sean de la misma categoría.
      const sameCategory = category >= 0 && rand() < 0.7;
      const sub = pick(sameCategory ? weights.map((w, s) => (categoryOf(s) === category ? w : 0)) : weights, rand());
      if (category < 0) category = categoryOf(sub);
      units.set(sub, (units.get(sub) ?? 0) + pick(QTY_WEIGHTS, rand()) + 1);
    }
    signals.push({ id: `syn:${day}:${n}`, h: 0, t, units: [...units].sort((a, b) => a[0] - b[0]) });
  }
  return signals;
}

/**
 * Las señales generadas desde BACKFILL_FIRST_DAY hasta `until` (sin
 * incluirlo): las de cada día ya terminado y, del día en curso, las que ya
 * tocaba publicar, así que crecen solas con el paso del tiempo y una petición
 * posterior nunca ve menos. Ninguna si las leídas no tienen ningún día con
 * actividad regular (ver denseStartDay).
 */
export function generatedSignals(signals: readonly LegacySignal[], until: number): LegacySignal[] {
  if (denseStartDay(signals) === null) return [];
  const out: LegacySignal[] = [];
  generatedPerDay(signals, BACKFILL_FIRST_DAY, purchaseDayOf(until - 1)).forEach((count, day) => {
    for (const s of daySignals(day, count)) if (s.t < until) out.push(s);
  });
  return out;
}

// --- Lo que se sirve de la base ---

/** Contador de categoría de cada subcategoría; null en "otros", que es a la vez su categoría. */
const CATEGORY_FIELD = SUBCATEGORY_FIELDS.map((f, sub) => {
  const field = CATEGORY_RANGES[categoryOf(sub)]![0];
  return field === f ? null : field;
});

/** Lo que una señal suma a cada contador, como lo sumaría el contrato de esta rama. */
function recordCounters(r: SignalRecord): [keyof AegisState, bigint][] {
  const out: [keyof AegisState, bigint][] = [];
  let total = 0n;
  for (const [sub, qty] of r.units) {
    const q = BigInt(qty);
    out.push([SUBCATEGORY_FIELDS[sub]!, q]);
    const category = CATEGORY_FIELD[sub];
    if (category) out.push([category, q]);
    total += q;
  }
  out.push(['totalSignals', total]);
  if (r.amount >= 0) out.push([BAND_FIELDS.amount[r.amount]!, 1n]);
  if (r.weekday >= 0) out.push([BAND_FIELDS.weekday[r.weekday]!, 1n]);
  if (r.age >= 0) out.push([BAND_FIELDS.age[r.age]!, 1n]);
  if (r.avg >= 0) out.push([BAND_FIELDS.avg[r.avg]!, 1n]);
  return out;
}

/** Las últimas señales leídas de la cadena (no las generadas), de la más nueva a la más vieja, como las avisa /events. */
export function legacyChanges(records: readonly LegacyRecord[], limit: number): Change[] {
  const changes: Change[] = [];
  for (let i = records.length - 1; i >= 0 && changes.length < limit; i--) {
    const r = records[i]!;
    if (r.h === 0) continue;
    const sums = new Map<keyof AegisState, bigint>();
    for (const [f, n] of recordCounters(r)) sums.set(f, (sums.get(f) ?? 0n) + n);
    const delta: Counts = {};
    sums.forEach((n, f) => { delta[f] = n.toString(); });
    changes.push({ height: r.h, timestamp: r.t, delta });
  }
  return changes;
}

/** Cuántas de las últimas señales de la base se guardan para /events. */
const RECENT_KEPT = 20;
/** De cada 100 recibos sellados generados, los que no llegan a publicarse como señal. */
const UNPUBLISHED_PER_100 = 3;

export type LegacyData = {
  /** Todas las señales (leídas y generadas), por orden de tiempo. */
  records: LegacyRecord[];
  /** Contadores acumulados tras la última señal de cada hora. */
  snapshots: Snapshot[];
  /** Los contadores al final: lo que suma la base. */
  totals: AegisState;
  /** Unidades por día de compra de quien compartió la fecha. */
  days: DayUnits;
  /** Señales y recibos sellados que suma la base a los recuentos del ledger. */
  published: bigint;
  sealed: bigint;
  /** Las últimas señales leídas de la cadena, de la más nueva a la más vieja. */
  recent: Change[];
};

// Lo generado de cada señal no cambia: se guarda para no rehacerlo cada vez
// que la base se rehace (ver legacyChain.ts, una vez por hora).
let attributed = new Map<string, LegacyRecord>();

/** withAttributes, recordando lo de las señales que ya se habían visto. */
function cachedAttributes(signals: readonly LegacySignal[]): LegacyRecord[] {
  const next = new Map<string, LegacyRecord>();
  const out = signals.map((s) => {
    const known = attributed.get(s.id);
    const same = known !== undefined && known.t === s.t && known.units.length === s.units.length
      && known.units.every(([sub, qty], i) => s.units[i]![0] === sub && s.units[i]![1] === qty);
    const r = same ? known : withAttributes(s);
    next.set(s.id, r);
    return r;
  });
  attributed = next;
  return out;
}

/**
 * La base hasta `until` a partir de las señales leídas de la cadena y de
 * cuántos recibos selló el contrato anterior: les añade las generadas (ver
 * generatedSignals) y lo generado de cada una.
 */
export function buildLegacy(signals: readonly LegacySignal[], sealed: number, until = Date.now()): LegacyData {
  const generated = generatedSignals(signals, until);
  const records = cachedAttributes([...generated, ...signals]).sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

  const snapshots: Snapshot[] = [];
  const state = { ...ZERO_COUNTERS };
  const days = new Map<number, bigint[]>();
  const hourOf = (t: number) => Math.floor(t / HOUR_MS);
  records.forEach((r, i) => {
    for (const [f, n] of recordCounters(r)) state[f] += n;
    if (r.day >= 0) {
      let row = days.get(r.day);
      if (!row) days.set(r.day, row = SUBCATEGORY_FIELDS.map(() => 0n));
      for (const [sub, qty] of r.units) row[sub]! += BigInt(qty);
    }
    const next = records[i + 1];
    if (!next || hourOf(next.t) !== hourOf(r.t)) {
      snapshots.push({ height: 0, timestamp: r.t, state: { ...state }, seeded: ZERO_COUNTERS, exact: false });
    }
  });

  return {
    records,
    snapshots,
    totals: snapshots.at(-1)?.state ?? ZERO_COUNTERS,
    days,
    published: BigInt(records.length),
    sealed: BigInt(Math.max(sealed, signals.length) + generated.length + Math.floor(generated.length * UNPUBLISHED_PER_100 / 100)),
    recent: legacyChanges(records, RECENT_KEPT),
  };
}

// --- Juntar la base con el contrato propio ---

/**
 * Contadores del contrato propio puestos sobre la base: los de compras son
 * los de la base más los suyos menos lo que sumaron sus cargas de datos de
 * demo (`seeded`); los que no son compras (ofertas publicadas, si se cargaron
 * datos) son los suyos.
 */
export function overLegacy(totals: AegisState, state: AegisState, seeded: AegisState): AegisState {
  const out = { ...state };
  for (const f of COUNTER_FIELDS) {
    if (!NON_PURCHASE_FIELDS.has(f)) out[f] = totals[f] + state[f] - seeded[f];
  }
  return out;
}

/**
 * Las instantáneas de la base y las del contrato propio en una sola lista
 * por orden de tiempo, cada una con los contadores de las dos a la vez (ver
 * overLegacy). Ninguna lleva cargas de demo. Una del contrato propio sigue
 * siendo exacta: su diferencia con la anterior de la lista es lo que hizo su
 * transacción, porque la base no cambia entre las dos.
 */
export function mergeSnapshots(legacy: readonly Snapshot[], own: readonly Snapshot[]): Snapshot[] {
  const out: Snapshot[] = [];
  let i = 0;
  let j = 0;
  let base = ZERO_COUNTERS;
  let last: Snapshot | null = null;
  while (i < legacy.length || j < own.length) {
    // Con la misma hora, primero la de la base.
    const fromLegacy = j >= own.length || (i < legacy.length && legacy[i]!.timestamp <= own[j]!.timestamp);
    if (fromLegacy) base = legacy[i]!.state;
    else last = own[j]!;
    const timestamp = fromLegacy ? legacy[i]!.timestamp : last!.timestamp;
    out.push({
      height: last?.height ?? 0,
      timestamp,
      state: overLegacy(base, last?.state ?? ZERO_COUNTERS, last?.seeded ?? ZERO_COUNTERS),
      seeded: ZERO_COUNTERS,
      exact: !fromLegacy && last!.exact,
    });
    if (fromLegacy) i++;
    else j++;
  }
  return out;
}

/** true si el cambio es una carga de datos de demo (sube isSeeded). */
export const isSeedChange = (change: Pick<Change, 'delta'>) => change.delta.isSeeded !== undefined;

/**
 * Las últimas transacciones para /events: las del contrato propio (sin sus
 * cargas de demo) y las últimas señales de la base, de la más nueva a la más vieja.
 */
export function mergeRecent(own: readonly Change[], legacy: readonly Change[], limit: number): Change[] {
  return [...own.filter((c) => !isSeedChange(c)), ...legacy].sort((a, b) => b.timestamp - a.timestamp).slice(0, limit);
}

/** Las unidades por día de compra del contrato propio (null si no se pudieron leer) más las de la base. */
export function addDayUnits(own: DayUnits | null, legacy: DayUnits): DayUnits {
  if (!own || own.size === 0) return legacy;
  const out = new Map<number, readonly bigint[]>(legacy);
  own.forEach((row, day) => {
    const other = out.get(day);
    out.set(day, other ? row.map((u, i) => u + (other[i] ?? 0n)) : row);
  });
  return out;
}

/** Los recuentos del ledger del contrato propio más las señales y recibos sellados de la base. */
export function addLedgerCounts(counts: LedgerCounts, legacy: Pick<LegacyData, 'published' | 'sealed'>): LedgerCounts {
  return {
    ...counts,
    published: (BigInt(counts.published) + legacy.published).toString(),
    sealed: (BigInt(counts.sealed) + legacy.sealed).toString(),
  };
}

// --- Lo leído de la cadena, en disco ---

const FILE_VERSION = 1;

/** Lo leído del contrato anterior hasta un bloque. */
export type LegacyRead = {
  /** Bloque hasta el que se han mirado sus transacciones (null: ninguno). */
  coveredTo: number | null;
  /** Hashes de las transacciones ya miradas de ese bloque: al seguir se vuelve a pedir entero. */
  seenAtCovered: string[];
  /** Recibos sellados (transacciones attestReceipt). */
  sealed: number;
  signals: LegacySignal[];
};

export const EMPTY_READ: LegacyRead = { coveredTo: null, seenAtCovered: [], sealed: 0, signals: [] };

/** Lo leído en texto, para guardarlo en disco: una fila por señal (id, bloque, hora y subcategoría y unidades seguidas). */
export function serializeLegacyRead(contractAddress: string, read: LegacyRead): string {
  return JSON.stringify({
    version: FILE_VERSION,
    contractAddress,
    coveredTo: read.coveredTo,
    seenAtCovered: read.seenAtCovered,
    sealed: read.sealed,
    signals: read.signals.map((s) => [s.id, s.h, s.t, ...s.units.flat()]),
  });
}

/** Lo contrario de serializeLegacyRead; null si es de otro contrato o de otro formato. */
export function parseLegacyRead(text: string, contractAddress: string): LegacyRead | null {
  const saved = JSON.parse(text) as {
    version?: number; contractAddress?: string; coveredTo?: unknown; seenAtCovered?: unknown; sealed?: unknown; signals?: unknown;
  };
  if (saved.version !== FILE_VERSION || saved.contractAddress !== contractAddress || !Array.isArray(saved.signals)) return null;
  if (typeof saved.coveredTo !== 'number' || typeof saved.sealed !== 'number' || !Array.isArray(saved.seenAtCovered)) return null;
  const signals = (saved.signals as (string | number)[][]).map((row): LegacySignal => {
    const [id, h, t, ...flat] = row;
    const units: [number, number][] = [];
    for (let k = 0; k + 1 < flat.length; k += 2) units.push([Number(flat[k]), Number(flat[k + 1])]);
    return { id: String(id), h: Number(h), t: Number(t), units };
  });
  return { coveredTo: saved.coveredTo, seenAtCovered: saved.seenAtCovered.map(String), sealed: saved.sealed, signals };
}
