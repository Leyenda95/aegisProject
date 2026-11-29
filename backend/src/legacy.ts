// Base histórica del Mercado: las señales del contrato anterior de Preprod
// (el de `main`), que son públicas y se leen de la cadena (ver
// legacyChain.ts). Aquel contrato solo guardaba unidades por categoría y
// subcategoría, así que de cada señal se sabe de verdad cuándo se publicó
// (su bloque) y qué productos llevaba. Lo que no guardaba (tramo del importe,
// fecha de compra, edad y ticket medio) se genera aquí, igual en cada
// arranque: sale de una semilla fija y del identificador de la señal.
//
// Además, cada día desde BACKFILL_FIRST_DAY hasta ahora se completa con
// señales generadas hasta un volumen creíble (ver dayTarget): un mercado
// ya hecho que crece despacio, con semana y algo de ruido, y con el pico real de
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
  BAND_COUNTERS, COUNTER_FIELDS, DAY_MS, HOUR_MS, NON_PURCHASE_FIELDS, SUBCATEGORY_FIELDS, ZERO_COUNTERS, addContribution, purchaseDayOf, purchaseDayStart, weekdayOfDay,
  type Change, type Contribution, type Counts, type DayTable, type Snapshot,
} from './series.js';

export { weekdayOfDay };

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
export function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Generador de números entre 0 y 1 a partir de una semilla (mulberry32). */
export function rng(seed: number): () => number {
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
export function pick(weights: readonly number[], u: number): number {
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
 * mayo de 2026, seis meses antes de cuando se monta esta base, para que tres
 * meses tengan un periodo anterior entero con el que comparar y un año
 * enseñe medio año. Es fijo para que los totales no cambien de un arranque a otro.
 */
export const BACKFILL_FIRST_DAY = purchaseDayOf(Date.UTC(2026, 4, 28, 12));
/**
 * Origen de las ondulaciones del volumen y de las categorías: el primer día
 * que tenía antes la base (28 de agosto), fijo aparte para que adelantar
 * BACKFILL_FIRST_DAY no cambie cómo suben y bajan los días recientes.
 */
const WAVE_ORIGIN_DAY = purchaseDayOf(Date.UTC(2026, 7, 28, 12));
/** Señales de un día a partir de las cuales el contrato anterior ya tiene actividad regular (sin ninguno así no se genera nada). */
const DENSE_DAY_SIGNALS = 50;
/** Días que tarda en completarse la deriva de los repartos (ver progress). */
const DRIFT_DAYS = 240;

/** Cuánto ha avanzado la deriva en un instante, de 0 a 1: los repartos cambian despacio con el tiempo. */
function progress(t: number): number {
  return Math.min(1, Math.max(0, (t - purchaseDayStart(BACKFILL_FIRST_DAY)) / (DRIFT_DAYS * DAY_MS)));
}

// --- Calendario del mercado: cómo compra España cada día del año ---
// Cifras y fuentes en docs/investigacion-mercado.md (§ indicado en cada una).
// Todo se aplica igual en cualquier año: los días que aún no han llegado
// (Navidad, rebajas de enero, el Black Friday del año que viene) ya tienen
// su forma, y se generan cuando llega su hora.

/**
 * Peso de cada día de la semana (0 domingo ... 6 sábado), con media 1.
 * El comercio cierra casi todos los domingos fuera de Madrid y de zonas
 * turísticas (10 a 16 domingos y festivos al año en la mayoría de
 * comunidades): domingo bajo en tiendas y súper, alto en restauración.
 * Fuente: calendarios autonómicos de apertura 2026, ver §3; el reparto entre
 * días de las tiendas es una estimación (no hay datos públicos por día).
 */
const WEEK_ELECTRONICS = [0.4, 0.9, 0.9, 0.95, 1, 1.25, 1.6];
const WEEK_FASHION = [0.35, 0.85, 0.85, 0.9, 1, 1.3, 1.75];
const WEEK_SPORTS = [0.45, 0.95, 0.95, 1, 1, 1.2, 1.45];
const WEEK_HOME = [0.5, 0.85, 0.85, 0.9, 0.95, 1.2, 1.75];
const WEEK_OTHER = [0.6, 1, 1, 1, 1.05, 1.15, 1.2];
// Súper: cerrado casi todos los domingos; viernes y sábado, la compra grande. Estimación, ver §3.
const WEEK_GROCERIES = [0.3, 1, 0.95, 1, 1.1, 1.3, 1.35];
// Restaurantes: de viernes a domingo, el 53 % de las operaciones (57 % del gasto). Fuente: CaixaBank Research 2026, ver §2.
const WEEK_RESTAURANT = [1.25, 0.75, 0.8, 0.83, 0.9, 1.2, 1.27];
// Cafeterías (desayuno de diario) y comida rápida (como restaurantes, más viernes y sábado): estimación, ver §2.
const WEEK_CAFES = [0.85, 1.05, 1.05, 1.05, 1.05, 1.05, 0.9];
const WEEK_FASTFOOD = [1.2, 0.8, 0.82, 0.85, 0.9, 1.18, 1.25];
// Comercio de barrio: los pequeños pueden abrir en domingo en casi todas partes, pero pocos lo hacen. Estimación, ver §3.
const WEEK_LOCALSHOPS = [0.5, 1.05, 1.05, 1.05, 1.1, 1.15, 1.1];

/** Sectores con su propio calendario (ver SECTORS). */
type Sector = 'electronics' | 'fashion' | 'grocery' | 'hospitality' | 'sports' | 'home' | 'other';

/**
 * El año de cada sector. `month`: ventas por día de cada mes (enero ...
 * diciembre) respecto a octubre, sin lo que ya suman los eventos de abajo
 * (rebajas, Black Friday, Navidad), que van aparte para que caigan en sus
 * días. Los demás: cuánto sube el sector en el día más fuerte de cada evento
 * (0 = nada).
 */
const SECTORS: Record<Sector, {
  month: readonly number[]; blackFriday: number; christmas: number; summerSales: number; winterSales: number;
}> = {
  // INE ICM 2025, equipos TIC (474), por día y respecto a octubre; noviembre y diciembre sin Black Friday ni Navidad. Ver §1 y §4.
  electronics: { month: [0.73, 0.76, 0.71, 0.78, 0.75, 0.82, 0.88, 0.81, 0.99, 1, 1.06, 0.99], blackFriday: 1.25, christmas: 1.05, summerSales: 0.1, winterSales: 0.3 },
  // INE ICM 2025, equipo personal (4751+4771+4772); rebajas, Black Friday y Navidad aparte. BF: +77 % (CaixaBank) a +90 % (BBVA) en su semana. Ver §1 y §4.
  fashion: { month: [0.75, 0.71, 0.78, 0.92, 0.98, 1.01, 0.95, 0.86, 0.92, 1, 1, 1], blackFriday: 1, christmas: 0.9, summerSales: 0.6, winterSales: 0.6 },
  // INE ICM 2025, alimentación (4711+472): agosto y julio no bajan; diciembre +14 % (Navidad aparte). Ver §1.
  grocery: { month: [0.84, 0.92, 0.93, 0.96, 0.97, 1, 1.04, 1.02, 1.01, 1, 0.98, 1], blackFriday: 0, christmas: 0.4, summerSales: 0, winterSales: 0 },
  // CaixaBank Research: el 40,5 % de lo que factura un restaurante cae de junio a septiembre; aquí el 60 % de esa onda (mercado urbano, sin todo el turismo). Estimación, ver §2.
  hospitality: { month: [0.91, 0.91, 0.97, 1.03, 1.06, 1.12, 1.21, 1.24, 1.09, 1, 0.94, 1], blackFriday: 0, christmas: 0.4, summerSales: 0, winterSales: 0 },
  // INE ICM 2025, artículos culturales y recreativos (476, incluye deporte): septiembre +19 % sobre octubre (vuelta al cole y a la rutina). Proxy débil, ver §1.
  sports: { month: [0.95, 0.82, 0.86, 0.93, 0.91, 1.05, 1.03, 1.02, 1.19, 1, 0.98, 1.1], blackFriday: 0.6, christmas: 0.9, summerSales: 0.3, winterSales: 0.4 },
  // INE ICM 2025, equipo del hogar (4743+4752+4754+4759+4763): pico en junio y julio (climatización), bajón en agosto. BF: +48 % a +64 %, rebajado por el INE (+5 % en noviembre). Ver §1 y §4.
  home: { month: [0.8, 0.98, 0.95, 1, 1.03, 1.11, 1.12, 0.92, 0.97, 1, 0.99, 0.94], blackFriday: 0.45, christmas: 0.3, summerSales: 0.15, winterSales: 0.3 },
  // INE ICM 2025, comercio minorista sin estaciones de servicio. Ver §1.
  other: { month: [0.87, 0.91, 0.91, 0.96, 0.97, 1.03, 1.06, 0.96, 1, 1, 1, 1], blackFriday: 0.3, christmas: 0.6, summerSales: 0, winterSales: 0 },
};

// Por subcategoría, en el orden de SUBCATEGORY_FIELDS: precio de una unidad
// (mediana en euros y dispersión), reparto por edad (los 6 tramos), peso de
// cada día de la semana, su sector (ver SECTORS) y cuántas compras hace de
// cada una el mercado (`weight`).
//
// Pesos: con la Encuesta de Presupuestos Familiares (INE, 2025) la comida
// (16 % del gasto, tique de unos 19 euros) y la restauración (9,3 %) son con
// diferencia lo que más compras suma, y la tecnología (cara) lo que menos.
// Las tiendas de la demo son una muestra de todo el pequeño comercio, así que
// los pesos van en esa dirección sin llegar a la cuenta exacta: comida 55 %,
// moda 17 %, electrónica 10 %, deporte y hogar 7 % cada uno, otros 4 %. Ver §5.
const PROFILES: readonly {
  price: readonly [number, number]; age: readonly number[]; week: readonly number[]; sector: Sector; weight: number; season?: readonly number[];
}[] = [
  /* mobile */ { price: [420, 1], age: [22, 30, 22, 14, 8, 4], week: WEEK_ELECTRONICS, sector: 'electronics', weight: 309 },
  /* tablet */ { price: [330, 0.8], age: [12, 24, 26, 20, 12, 6], week: WEEK_ELECTRONICS, sector: 'electronics', weight: 130 },
  /* computer */ { price: [780, 0.8], age: [18, 30, 26, 15, 8, 3], week: WEEK_ELECTRONICS, sector: 'electronics', weight: 123 },
  /* camera */ { price: [450, 0.9], age: [10, 24, 26, 20, 13, 7], week: WEEK_ELECTRONICS, sector: 'electronics', weight: 56 },
  /* audio */ { price: [70, 1.2], age: [26, 30, 20, 13, 8, 3], week: WEEK_ELECTRONICS, sector: 'electronics', weight: 228 },
  /* gaming */ { price: [65, 1.2], age: [38, 34, 17, 7, 3, 1], week: WEEK_ELECTRONICS, sector: 'electronics', weight: 214 },
  /* shoes */ { price: [70, 0.7], age: [28, 30, 20, 12, 7, 3], week: WEEK_FASHION, sector: 'fashion', weight: 397 },
  /* tops */ { price: [28, 0.8], age: [30, 28, 19, 12, 7, 4], week: WEEK_FASHION, sector: 'fashion', weight: 505 },
  /* bottoms */ { price: [42, 0.7], age: [26, 28, 21, 13, 8, 4], week: WEEK_FASHION, sector: 'fashion', weight: 371 },
  /* accessories */ { price: [22, 1], age: [24, 26, 20, 14, 10, 6], week: WEEK_FASHION, sector: 'fashion', weight: 287 },
  // Abrigos: casi nada en verano, sube con el frío (de octubre a enero). Estimación, ver §4.
  /* outerwear */ { price: [110, 0.8], age: [16, 26, 24, 17, 11, 6], week: WEEK_FASHION, sector: 'fashion', weight: 240, season: [1.2, 0.9, 0.7, 0.5, 0.4, 0.35, 0.35, 0.35, 0.7, 1, 1.25, 1.3] },
  // Súper: tique medio de 19,4 euros por compra (MAPA, consumo alimentario 2025). Ver §5.
  /* groceries */ { price: [20, 1], age: [7, 20, 25, 22, 15, 11], week: WEEK_GROCERIES, sector: 'grocery', weight: 2500 },
  // Restaurante con mesa: por encima de la media del sector (16,5 a 23 euros, que incluye bares). Ver §2 y RESTAURANT_TICKET.
  /* restaurant */ { price: [30, 0.8], age: [12, 28, 25, 18, 11, 6], week: WEEK_RESTAURANT, sector: 'hospitality', weight: 850 },
  /* cafes */ { price: [6.5, 0.8], age: [24, 30, 20, 13, 8, 5], week: WEEK_CAFES, sector: 'hospitality', weight: 1000 },
  /* fastfood */ { price: [11, 0.6], age: [36, 30, 17, 10, 5, 2], week: WEEK_FASTFOOD, sector: 'hospitality', weight: 675 },
  /* localshops */ { price: [16, 1], age: [8, 18, 22, 22, 17, 13], week: WEEK_LOCALSHOPS, sector: 'grocery', weight: 800 },
  /* equipment */ { price: [60, 1.2], age: [20, 30, 25, 15, 7, 3], week: WEEK_SPORTS, sector: 'sports', weight: 179 },
  /* clothing */ { price: [38, 0.8], age: [24, 32, 23, 13, 6, 2], week: WEEK_SPORTS, sector: 'sports', weight: 222 },
  /* footwear */ { price: [85, 0.6], age: [22, 32, 24, 13, 6, 3], week: WEEK_SPORTS, sector: 'sports', weight: 179 },
  // Suplementos: propósitos de año nuevo en enero y vuelta a la rutina en septiembre. Estimación, ver §4.
  /* supplements */ { price: [29, 0.6], age: [20, 38, 24, 11, 5, 2], week: WEEK_SPORTS, sector: 'sports', weight: 161, season: [1.3, 1.1, 1, 1, 1.05, 1, 0.9, 0.85, 1.1, 1, 0.95, 0.85] },
  /* furniture */ { price: [240, 1.1], age: [5, 24, 30, 22, 13, 6], week: WEEK_HOME, sector: 'home', weight: 134 },
  /* appliances */ { price: [190, 1.1], age: [3, 18, 28, 25, 17, 9], week: WEEK_HOME, sector: 'home', weight: 177 },
  /* decor */ { price: [32, 1], age: [10, 24, 26, 20, 13, 7], week: WEEK_HOME, sector: 'home', weight: 305 },
  /* tools */ { price: [36, 1], age: [4, 14, 24, 27, 20, 11], week: WEEK_HOME, sector: 'home', weight: 124 },
  /* other */ { price: [24, 1.1], age: [14, 22, 22, 18, 14, 10], week: WEEK_OTHER, sector: 'other', weight: 424 },
];

/**
 * Lo que cuesta una comida según el día: de lunes a jueves unos 16,5 euros y
 * de viernes a domingo unos 23 (un 37 % más). Fuente: CaixaBank Research 2026, ver §2.
 */
const RESTAURANT_TICKET = [1.18, 0.86, 0.86, 0.86, 0.86, 1.18, 1.18];
const RESTAURANT = SUBCATEGORY_FIELDS.indexOf('signalsRestaurant');

/**
 * Festivos nacionales de fecha fija (mes 1..12, día): las tiendas los tratan
 * como un domingo. Viernes Santo no está (cambia cada año). Fuente: BOE
 * (fiestas laborales 2026), ver §3.
 */
const HOLIDAYS: readonly (readonly [number, number])[] = [[1, 1], [1, 6], [5, 1], [8, 15], [10, 12], [11, 1], [12, 6], [12, 8], [12, 25]];
/** Lo que queda abierto el 25 de diciembre y el 1 de enero, además de ser festivo: casi nada. Estimación, ver §4. */
const CLOSED_DAY = 0.4;
/**
 * Cobro de la nómina: el 54,8 % se cobra entre el 27 y el 31. Con tarjeta el
 * gasto apenas cambia a lo largo del mes (cerca del 25 % cada semana), así
 * que el efecto es pequeño: del 27 al 3, un poco más. Fuente: CaixaBank Research 2021, ver §6.
 */
const PAYDAY = { amplitude: 0.03, fromDate: 27, toDate: 3 } as const;
/**
 * Black Friday (el viernes después del cuarto jueves de noviembre; 27-11-2026)
 * respecto a su intensidad en el día: la semana de antes sube poco a poco, el
 * sábado y el domingo siguen altos y el Cyber Monday algo menos. Fuente:
 * CaixaBank y BBVA Research 2025, Adyen 2025, ver §4.
 */
const BLACK_FRIDAY_SHAPE: Readonly<Record<number, number>> = { [-7]: 0.2, [-6]: 0.2, [-5]: 0.2, [-4]: 0.2, [-3]: 0.35, [-2]: 0.35, [-1]: 0.35, 0: 1, 1: 0.55, 2: 0.3, 3: 0.35 };
/**
 * Rebajas: empiezan hacia el 25 de junio (en 2026, del 20 al 26 según la
 * cadena) y el 7 de enero; fuertes los primeros días y se apagan en unas
 * semanas. Fuente: prensa de junio de 2026 y INE ICM, ver §4.
 */
const SALES = { summer: [6, 25], winter: [1, 7], decayDays: 10, days: 45 } as const;

/** Año, mes (1..12) y día del mes de un día de compra. */
function dateOfDay(day: number): { year: number; month: number; date: number } {
  const d = new Date(day * DAY_MS);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, date: d.getUTCDate() };
}

const dayOfDate = (year: number, month: number, date: number) => Math.round(Date.UTC(year, month - 1, date) / DAY_MS);

/** true si es festivo nacional (ver HOLIDAYS). */
export function isHoliday(day: number): boolean {
  const { month, date } = dateOfDay(day);
  return HOLIDAYS.some(([m, d]) => m === month && d === date);
}

/** El día de Black Friday de un año: el viernes después del cuarto jueves de noviembre. */
export function blackFridayDay(year: number): number {
  const first = dayOfDate(year, 11, 1);
  const firstThursday = first + ((4 - weekdayOfDay(first) + 7) % 7);
  return firstThursday + 21 + 1;
}

/**
 * Un valor de una tabla de 12 meses para un día, pasando poco a poco de un
 * mes al siguiente (cada valor es el de la mitad de su mes), para que no
 * haya saltos el día 1.
 */
function monthly(table: readonly number[], day: number): number {
  const { year, month, date } = dateOfDay(day);
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const x = month - 1 + (date - 0.5) / length - 0.5;
  const k = Math.floor(x);
  const f = x - k;
  return table[(k + 12) % 12]! * (1 - f) + table[(k + 13) % 12]! * f;
}

/** Cuánto pesa la campaña de Navidad un día, de 0 a 1: sube en diciembre hasta el 23, Nochebuena a medias, y Reyes hasta el 5 de enero. Estimación sobre INE ICM, ver §4. */
function christmasShape(month: number, date: number): number {
  if (month === 12) {
    if (date <= 14) return 0.1 + (0.2 * (date - 1)) / 13;
    if (date <= 23) return 0.45 + (0.55 * (date - 15)) / 8;
    if (date === 24) return 0.6;
    if (date === 25) return 0;
    return date === 31 ? 0.2 : 0.3;
  }
  if (month === 1 && date >= 2 && date <= 5) return [0.5, 0.6, 0.8, 1][date - 2]!;
  return 0;
}

/** Cuánto pesan unas rebajas que empiezan `start` un día, de 0 a 1. */
function salesShape(day: number, start: number): number {
  const k = day - start;
  return k >= 0 && k < SALES.days ? Math.exp(-k / SALES.decayDays) : 0;
}

/**
 * Cuánto se compra un día de un sector respecto a un día normal de octubre
 * del mismo día de la semana: su mes, los eventos que caen ese día y el
 * cobro de la nómina.
 */
function sectorCalendar(sector: Sector, day: number): number {
  const s = SECTORS[sector];
  const { year, month, date } = dateOfDay(day);
  const events = 1
    + s.blackFriday * (BLACK_FRIDAY_SHAPE[day - blackFridayDay(year)] ?? 0)
    + s.christmas * christmasShape(month, date)
    + s.summerSales * salesShape(day, dayOfDate(year, ...SALES.summer))
    + s.winterSales * salesShape(day, dayOfDate(year, ...SALES.winter));
  const paid = date >= PAYDAY.fromDate || date <= PAYDAY.toDate;
  // Los 8 días de cobro suben y los otros ~22 bajan, para que el mes sume lo mismo.
  const payday = paid ? 1 + PAYDAY.amplitude : 1 - (PAYDAY.amplitude * 8) / 22;
  const closed = (month === 12 && date === 25) || (month === 1 && date === 1) ? CLOSED_DAY : 1;
  return monthly(s.month, day) * events * payday * closed;
}

/** Día de la semana que cuenta para comprar: un festivo es como un domingo. */
const shoppingWeekday = (day: number) => (isHoliday(day) ? 0 : weekdayOfDay(day));

// --- Lo que no está en el calendario: meses, semanas y días que salen distintos ---
// Siempre igual para el mismo día (sale de la semilla), pero ningún mes,
// semana ni sector se mueve igual que otro.

/**
 * Cuánto se aparta el nivel de un mes (desviación típica), en todo el
 * mercado y por sector. En España, ya sin estacionalidad, las ventas
 * minoristas cambian de un mes a otro un 0,9 % (moda un 2,9 %, alimentación
 * un 0,7 %, hogar un 1,5 %, TIC un 1,4 %); un mercado de una ciudad, con
 * pocas tiendas, se mueve bastante más: aquí 2,5 veces eso. Fuente: INE ICM
 * corregido de estacionalidad, 2023-2026, ver §7.
 */
const MONTH_SD = { market: 0.025 } as const;
const SECTOR_MONTH_SD: Record<Sector, number> = {
  electronics: 0.035, fashion: 0.07, grocery: 0.018, hospitality: 0.03, sports: 0.03, home: 0.037, other: 0.026,
};
/** Semanas buenas y malas (desviación típica): en todo el mercado y, aparte, en cada sector. Estimación, ver §7. */
const WEEK_SD = { market: 0.035, sector: 0.04 } as const;
/**
 * Sucesos locales de unos días, con su probabilidad por semana y lo que
 * suben o bajan los sectores que tocan: un fin de semana de lluvia (moda,
 * hogar, deporte y terrazas abajo; el súper algo arriba), una ola de calor
 * (de junio a septiembre: cafés, helados y ventiladores arriba, ropa abajo)
 * o unas fiestas locales. Tamaño modesto: Acotex atribuye al tiempo caídas
 * de la moda del 2 al 3 % en un mes entero (febrero y marzo de 2025, junio
 * de 2025 por el calor). Estimación, ver §7.
 */
type Shock = { name: string; weight: number; days: number; onWeekend: boolean; months: readonly number[]; effect: Partial<Record<Sector, number>> };
const SHOCKS: { chance: number; kinds: readonly Shock[] } = {
  chance: 0.3,
  kinds: [
    { name: 'lluvia', weight: 3, days: 2, onWeekend: true, months: [1, 2, 3, 4, 5, 6, 9, 10, 11, 12], effect: { fashion: 0.82, home: 0.88, sports: 0.8, hospitality: 0.87, grocery: 1.05, electronics: 0.95, other: 0.92 } },
    { name: 'calor', weight: 2, days: 4, onWeekend: false, months: [6, 7, 8, 9], effect: { hospitality: 1.12, home: 1.08, fashion: 0.9, sports: 0.92, grocery: 1.03 } },
    { name: 'fiestas', weight: 1, days: 3, onWeekend: true, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], effect: { hospitality: 1.22, other: 1.18, grocery: 1.05, fashion: 1.05 } },
  ],
};

/** Un valor alrededor de 1 con esa desviación típica, siempre el mismo para la misma clave. */
function jitter(key: string, sd: number): number {
  // noise tiene desviación típica 1/3.
  return 1 + 3 * sd * noise(rng(hash32(`${SEED}:${key}`)));
}

/** Semana (de lunes a domingo) de un día. */
const weekOf = (day: number) => Math.floor((day + 3) / 7);

/** Nivel de un mes para una clave, pasando poco a poco de un mes al siguiente (como monthly). */
function monthLevel(key: string, sd: number, day: number): number {
  const { year, month, date } = dateOfDay(day);
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const x = (date - 0.5) / length - 0.5;
  const at = (offset: number) => {
    const m = new Date(Date.UTC(year, month - 1 + offset, 1));
    return jitter(`${key}:${m.getUTCFullYear()}:${m.getUTCMonth() + 1}`, sd);
  };
  return x < 0 ? at(-1) * -x + at(0) * (1 + x) : at(0) * (1 - x) + at(1) * x;
}

/** Lo que hacen a un sector un día los sucesos locales (ver SHOCKS): 1 si no cae ninguno. */
export function shockFactor(sector: Sector, day: number): number {
  let out = 1;
  // Un suceso empieza en su semana y dura pocos días: basta con mirar esta semana y la anterior.
  for (const week of [weekOf(day) - 1, weekOf(day)]) {
    const rand = rng(hash32(`${SEED}:shock:${week}`));
    if (rand() >= SHOCKS.chance) continue;
    const monday = week * 7 - 3;
    // Solo lo que puede pasar ese mes (no hay olas de calor en enero).
    const month = dateOfDay(monday).month;
    const kind = SHOCKS.kinds[pick(SHOCKS.kinds.map((k) => (k.months.includes(month) ? k.weight : 0)), rand())]!;
    const start = kind.onWeekend ? monday + 7 - kind.days : monday + Math.floor(rand() * (7 - kind.days + 1));
    if (day < start || day >= start + kind.days) continue;
    out *= kind.effect[sector] ?? 1;
  }
  return out;
}

/** Lo que tiene de suyo un sector un día: su mes, su semana y los sucesos locales. */
function sectorRandom(sector: Sector, day: number): number {
  return monthLevel(`month:${sector}`, SECTOR_MONTH_SD[sector], day)
    * jitter(`week:${sector}:${weekOf(day)}`, WEEK_SD.sector)
    * shockFactor(sector, day);
}

/** Lo que tiene de suyo todo el mercado un día: su mes y su semana. */
export function marketRandom(day: number): number {
  return monthLevel('month:market', MONTH_SD.market, day) * jitter(`week:market:${weekOf(day)}`, WEEK_SD.market);
}

/**
 * Lo que dice el calendario de una subcategoría un día, respecto a su día
 * medio: su día de la semana, el calendario de su sector y, si la tiene, su
 * temporada. Igual todos los años.
 */
export function calendarFactor(sub: number, day: number): number {
  const profile = PROFILES[sub]!;
  const season = profile.season ? monthly(profile.season, day) : 1;
  return profile.week[shoppingWeekday(day)]! * sectorCalendar(profile.sector, day) * season;
}

/**
 * Cuánto se compra un día de una subcategoría respecto a su día medio: su
 * calendario y lo que tiene de suyo su sector ese mes, esa semana y ese día.
 */
export function subcategoryFactor(sub: number, day: number): number {
  return calendarFactor(sub, day) * sectorRandom(PROFILES[sub]!.sector, day);
}

/** Cuántas compras hace el mercado de cada subcategoría (en el orden de SUBCATEGORY_FIELDS), en proporción. */
export const SUBCATEGORY_WEIGHTS: readonly number[] = PROFILES.map((p) => p.weight);

const TOTAL_WEIGHT = PROFILES.reduce((a, p) => a + p.weight, 0);

/**
 * Cuánto se compra un día en todo el mercado respecto a un día medio de
 * octubre: la media de subcategoryFactor con el peso de cada una, por lo que
 * tiene de suyo el mercado (ver marketRandom). Es lo que da la semana al
 * volumen (los sábados más, los domingos menos), los eventos del año y los
 * meses y semanas mejores y peores.
 */
export function dayFactor(day: number): number {
  let sum = 0;
  PROFILES.forEach((p, sub) => { sum += p.weight * subcategoryFactor(sub, day); });
  return (sum / TOTAL_WEIGHT) * marketRandom(day);
}

/** El sector de una subcategoría (ver SECTORS). */
export const sectorOf = (sub: number): Sector => PROFILES[sub]!.sector;

/** Cortes del importe en euros, los del contrato (ver contract/signal.ts). */
const AMOUNT_LIMITS = [20, 50, 100, 300];
/** Cuánto gasta cada tramo de edad respecto a la media. */
const SPEND_BY_AGE = [0.85, 0.95, 1.05, 1.1, 1.05, 0.95];
/** Tramo de ticket medio típico de cada tramo de edad (en la escala 0..4). */
const AVG_BY_AGE = [1.2, 1.7, 2.1, 2.2, 2, 1.6];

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

  // La compra es del mismo día en que se publica la señal (sin desfase); el
  // peso de cada día de la semana por producto se aplica al generar las señales.
  const purchaseDay = purchaseDayOf(signal.t);
  const weekday = weekdayOfDay(purchaseDay);

  let euros = 0;
  for (const [sub, qty] of signal.units) {
    const [median, spread] = PROFILES[sub]!.price;
    const ticket = sub === RESTAURANT ? RESTAURANT_TICKET[weekday]! : 1;
    euros += qty * median * ticket * Math.exp(spread * noise(rand));
  }
  euros *= SPEND_BY_AGE[age]! * (1 + 0.12 * p);
  const below = AMOUNT_LIMITS.findIndex((limit) => euros < limit);
  const amountBand = below === -1 ? AMOUNT_LIMITS.length : below;

  const avgBand = Math.min(4, Math.max(0, Math.round(0.3 * AVG_BY_AGE[age]! + 0.65 * amountBand + 1.4 * noise(rand))));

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
    weekday: shareDate ? weekday : -1,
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

/** Peso de cada hora del día (hora fija UTC+1) al publicar una señal generada. */
export const HOUR_WEIGHTS = [1, 0.5, 0.3, 0.2, 0.2, 0.4, 1, 2, 3.5, 5, 6, 6.5, 7, 7.5, 6, 5, 5.5, 6.5, 7.5, 8, 7, 5, 3, 2];
/**
 * Señales al día de un día medio de octubre (antes de ajustar por dayFactor): un mercado ya
 * hecho que crece despacio, en una S suave. Empieza en unas 190 el primer día
 * (BACKFILL_FIRST_DAY; `floor` es a donde tendería hacia atrás), crece algo
 * más deprisa hasta `middle` días después (a medio camino entre `floor` y
 * `top`, a primeros de septiembre) y luego cada vez más despacio, también en
 * los días que aún no han llegado; `width` marca lo que tarda en cambiar de
 * ritmo (grande: sin escalón). A finales de noviembre va por unas 270, y tres
 * meses suman en torno a un 20 % más que los tres anteriores (cada día se
 * aparta de eso por su semana, su mes, sus eventos y su ruido).
 */
const DAILY_VOLUME = { floor: 170, top: 300, middle: 100, width: 60 } as const;
/** Ondulación de unas tres semanas sobre el volumen, y ruido de cada día (pequeño: lo que se mueve un día debe ser su semana, no ruido). */
const VOLUME_WAVE = { amplitude: 0.06, days: 23 } as const;
const VOLUME_NOISE = 0.04;
/** Cuánto sube o baja cada semana el peso de cada subcategoría (ver daySignals), como fracción. */
const WEEKLY_SUB_SWING = 0.12;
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
/** Deriva lenta de cada categoría, en ciclos de varias semanas (gustos, competencia de la zona), además del nivel de cada mes y semana por sector (ver SECTOR_MONTH_SD). Estimación, ver §7. */
const CATEGORY_SWING = { amplitude: 0.08, minDays: 40, maxDays: 100 } as const;
/** Peso de que una señal generada lleve 1, 2 o 3 productos distintos, y de 1, 2 o 3 unidades de cada uno (como las reales). */
const LINES_WEIGHTS = [0.6, 0.3, 0.1];
const QTY_WEIGHTS = [0.93, 0.035, 0.035];

/** Categoría (posición en CATEGORY_RANGES) de una subcategoría. */
export const categoryOf = (sub: number) => CATEGORY_RANGES.findIndex(([, lo, hi]) => sub >= lo && sub <= hi);

/** La curva en S del volumen (ver DAILY_VOLUME), sin la ondulación: solo sube. */
export function volumeCurve(day: number): number {
  const { floor, top, middle, width } = DAILY_VOLUME;
  const k = Math.max(0, day - BACKFILL_FIRST_DAY);
  return floor + (top - floor) / (1 + Math.exp(-(k - middle) / width));
}

/** Señales de un día antes de ajustar por dayFactor (semana, calendario y lo que sale distinto), ruido y pico. */
export function baseVolume(day: number): number {
  return volumeCurve(day) * (1 + VOLUME_WAVE.amplitude * Math.sin((2 * Math.PI * (day - WAVE_ORIGIN_DAY)) / VOLUME_WAVE.days));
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
    const excess = n - baseVolume(day) * dayFactor(day);
    if (excess <= 0) return;
    ramp.forEach((w, i) => add(day - 1 - i, (before * excess * w) / rampSum));
    slack.forEach((w, i) => add(day + 1 + i, (-after * excess * w) / slackSum));
  });
  return out;
}

/**
 * Cuántas señales en total (leídas más generadas) tiene un día: su volumen
 * (más lo que suma o resta un pico cercano, `shape`) por dayFactor (su día
 * de la semana, su calendario, su mes y su semana), con algo de ruido. Cada día sale de su propia semilla.
 */
export function dayTarget(day: number, shape = 0): number {
  const rand = rng(hash32(`${SEED}:day:${day}`));
  const volume = Math.max(PEAK_SHAPE.floor * baseVolume(day), baseVolume(day) + shape);
  return Math.max(1, Math.round(volume * dayFactor(day) * (1 + VOLUME_NOISE * noise(rand))));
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
  return 1 + CATEGORY_SWING.amplitude * Math.sin((2 * Math.PI * (day - WAVE_ORIGIN_DAY)) / period + phase);
}

/**
 * Las `count` señales generadas de un día, el día entero (quien las use se
 * queda con las ya publicadas): los productos repartidos como en las señales
 * reales, algo distinto cada semana y cada categoría con su ciclo (ver
 * categorySwing). Cada señal sale de su propia semilla: la n-ésima de un día
 * es siempre la misma, se pidan las que se pidan.
 */
export function daySignals(day: number, count: number): LegacySignal[] {
  // Cada semana, cada subcategoría pesa entre un 12 % menos y un 12 % más.
  const week = Math.floor((day + 4) / 7);
  const weights = PROFILES.map((profile, sub) => profile.weight
    * (1 + WEEKLY_SUB_SWING * (2 * rng(hash32(`${SEED}:week:${week}:${sub}`))() - 1))
    * categorySwing(categoryOf(sub), day)
    * subcategoryFactor(sub, day));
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

/**
 * Lo que una señal de la base aporta por día de compra (ver
 * addContribution): una sola señal, con su día si compartió la fecha.
 */
export function recordContribution(r: LegacyRecord): Contribution {
  const units = SUBCATEGORY_FIELDS.map(() => 0);
  for (const [sub, qty] of r.units) units[sub]! += qty;
  const bands = BAND_COUNTERS.map(() => 0);
  for (const [f, n] of recordCounters(r)) {
    const b = (BAND_COUNTERS as readonly string[]).indexOf(f);
    if (b >= 0) bands[b]! += Number(n);
  }
  const dated = r.day >= 0;
  return {
    day: purchaseDayOf(r.t),
    units,
    dated: dated ? r.units.map(([sub, qty]) => [r.day, sub, qty] as const) : [],
    signals: 1,
    datedSignals: dated ? 1 : 0,
    bands,
  };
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
  /** Lo comprado por día de compra (ver addContribution): con fecha en su día, sin ella repartido por su semana. */
  table: DayTable;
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
  const table: DayTable = new Map();
  const hourOf = (t: number) => Math.floor(t / HOUR_MS);
  records.forEach((r, i) => {
    for (const [f, n] of recordCounters(r)) state[f] += n;
    addContribution(table, recordContribution(r));
    const next = records[i + 1];
    if (!next || hourOf(next.t) !== hourOf(r.t)) {
      snapshots.push({ height: 0, timestamp: r.t, state: { ...state }, seeded: ZERO_COUNTERS, exact: false });
    }
  });

  return {
    records,
    snapshots,
    totals: snapshots.at(-1)?.state ?? ZERO_COUNTERS,
    table,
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
