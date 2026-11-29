import type { ConditionJSON, RewardJSON } from '../../contract/offer.ts';
import { RequestError, requestError } from './backendError.ts';

export type AegisState = {
  signalsElectronics: string; signalsFashion: string; signalsFood: string;
  signalsSports: string; signalsHome: string; signalsOther: string;
  signalsMobile: string; signalsTablet: string; signalsComputer: string;
  signalsCamera: string; signalsAudio: string; signalsGaming: string;
  signalsShoes: string; signalsTops: string; signalsBottoms: string;
  signalsAccessories: string; signalsOuterwear: string;
  signalsGroceries: string; signalsRestaurant: string; signalsCafes: string; signalsFastfood: string; signalsLocalshops: string;
  signalsEquipment: string; signalsClothing: string; signalsFootwear: string; signalsSupplements: string;
  signalsFurniture: string; signalsAppliances: string; signalsDecor: string; signalsTools: string;
  totalSignals: string; campaignCount: string;
  isSeeded?: string;
} & SharedCounters;

/**
 * Lo que el cliente elige compartir en una señal, además de los productos
 * (ver contract/signal.ts): tramo del importe, día de la semana de la
 * compra, tramo de edad y tramo de ticket medio. Los dos primeros los
 * demuestra el recibo; la edad es declarada y el ticket medio lo calcula el
 * móvil del cliente con sus recibos.
 */
export const AMOUNT_FIELDS = ['ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300'] as const;
/** En el orden del contrato: 0 domingo ... 6 sábado. */
export const WEEKDAY_FIELDS = [
  'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
] as const;
export const AGE_FIELDS = ['age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus'] as const;
export const AVG_FIELDS = ['avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300'] as const;
export const SHARED_FIELDS = [...AMOUNT_FIELDS, ...WEEKDAY_FIELDS, ...AGE_FIELDS, ...AVG_FIELDS] as const;

export type SharedCounters = Record<typeof SHARED_FIELDS[number], string>;

// Las recomendaciones en texto plano (string) son el formato antiguo del
// backend: se siguen aceptando por si Vercel y Railway no se despliegan a la vez.
export type Insights = {
  summary: string;
  trending: string[];
  recommendations: ({ title: string; detail: string; offer?: OfferProposal } | string)[];
};

/**
 * Oferta que propone el agente en una recomendación (como mucho una por
 * informe), ya validada en el backend: solo rellena el formulario de la
 * tienda, que la revisa y la publica ella.
 */
export type OfferProposal = { condition: ConditionJSON; reward: RewardJSON; discount: number };

export const CATEGORIES = ['electronics', 'fashion', 'food', 'sports', 'home', 'other'] as const;
export type Category = typeof CATEGORIES[number];

/** Categoría -> nombre del contador de categoría en AegisState. */
export const CATEGORY_STATE_KEY: Record<Category, keyof AegisState> = {
  electronics: 'signalsElectronics', fashion: 'signalsFashion', food: 'signalsFood',
  sports: 'signalsSports', home: 'signalsHome', other: 'signalsOther',
};

export const SUBCATEGORIES = {
  electronics: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming'],
  fashion:     ['shoes', 'tops', 'bottoms', 'accessories', 'outerwear'],
  food:        ['groceries', 'restaurant', 'cafes', 'fastfood', 'localshops'],
  sports:      ['equipment', 'clothing', 'footwear', 'supplements'],
  home:        ['furniture', 'appliances', 'decor', 'tools'],
  other:       ['other'],
} as const;

export type Subcategory = typeof SUBCATEGORIES[Category][number];

// Mismo orden que el enum Subcategory del contrato (contract/aegis.compact) -
// el índice numérico que llega en un recibo escaneado se traduce con esto.
export const SUBCATEGORY_INDEX: readonly string[] = CATEGORIES.flatMap(c => SUBCATEGORIES[c]);

// Mismo orden que el enum Color del contrato: en un recibo y en una
// condición el color viaja como su posición en esta lista.
export const COLORS = [
  'none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor',
] as const;
export type ColorName = typeof COLORS[number];

// Mismo orden que el enum SizeScale del contrato. Las dos escalas de talla
// nunca se comparan entre sí: número de calzado y talla de ropa.
export const SIZE_SCALES = ['none', 'shoe', 'apparel'] as const;
export type SizeKind = Exclude<typeof SIZE_SCALES[number], 'none'>;

// Mismo orden que el enum StoreRule del contrato.
export const STORE_RULES = ['any', 'same', 'other'] as const;
export type StoreRuleName = typeof STORE_RULES[number];

export type Lang = 'en' | 'es';

export const COLOR_LABELS: Record<Lang, Record<ColorName, string>> = {
  en: {
    none: 'No colour', black: 'Black', white: 'White', grey: 'Grey', blue: 'Blue', red: 'Red', green: 'Green',
    yellow: 'Yellow', orange: 'Orange', pink: 'Pink', purple: 'Purple', brown: 'Brown', beige: 'Beige', multicolor: 'Multicolour',
  },
  es: {
    none: 'Sin color', black: 'Negro', white: 'Blanco', grey: 'Gris', blue: 'Azul', red: 'Rojo', green: 'Verde',
    yellow: 'Amarillo', orange: 'Naranja', pink: 'Rosa', purple: 'Morado', brown: 'Marrón', beige: 'Beis', multicolor: 'Multicolor',
  },
};

export const CATEGORY_LABELS: Record<Lang, Record<Category, string>> = {
  en: { electronics: 'Electronics', fashion: 'Fashion', food: 'Food', sports: 'Sports', home: 'Home', other: 'Other' },
  es: { electronics: 'Electrónica', fashion: 'Moda', food: 'Alimentación', sports: 'Deportes', home: 'Hogar', other: 'Otros' },
};

export const SUBCATEGORY_LABELS: Record<Lang, Record<string, string>> = {
  en: {
    mobile: 'Mobile', tablet: 'Tablet', computer: 'Computer', camera: 'Camera', audio: 'Audio', gaming: 'Gaming',
    shoes: 'Shoes', tops: 'Tops', bottoms: 'Bottoms', accessories: 'Accessories', outerwear: 'Outerwear',
    groceries: 'Groceries', restaurant: 'Restaurants', cafes: 'Cafés', fastfood: 'Fast food', localshops: 'Local shops',
    equipment: 'Equipment', clothing: 'Clothing', footwear: 'Footwear', supplements: 'Supplements',
    furniture: 'Furniture', appliances: 'Appliances', decor: 'Decor', tools: 'Tools', other: 'Other',
  },
  es: {
    mobile: 'Móvil', tablet: 'Tablet', computer: 'Ordenador', camera: 'Cámara', audio: 'Audio', gaming: 'Videojuegos',
    shoes: 'Calzado', tops: 'Camisetas', bottoms: 'Pantalones', accessories: 'Accesorios', outerwear: 'Abrigos',
    groceries: 'Supermercado', restaurant: 'Restaurantes', cafes: 'Cafeterías', fastfood: 'Comida rápida', localshops: 'Tiendas locales',
    equipment: 'Equipamiento', clothing: 'Ropa', footwear: 'Calzado', supplements: 'Suplementos',
    furniture: 'Muebles', appliances: 'Electrodomésticos', decor: 'Decoración', tools: 'Herramientas', other: 'Otros',
  },
};

export const CATEGORY_ICONS: Record<Category, string> = {
  electronics: '💻', fashion: '👗', food: '🛒', sports: '⚽', home: '🏠', other: '📦',
};

export const SUBCATEGORY_ICONS: Record<string, string> = {
  mobile: '📱', tablet: '📟', computer: '🖥️', camera: '📷', audio: '🎧', gaming: '🎮',
  shoes: '👟', tops: '👕', bottoms: '👖', accessories: '👜', outerwear: '🧥',
  groceries: '🥦', restaurant: '🍽️', cafes: '☕', fastfood: '🍔', localshops: '🏪',
  equipment: '🏋️', clothing: '🩳', footwear: '⛸️', supplements: '💊',
  furniture: '🛋️', appliances: '🫧', decor: '🖼️', tools: '🔧',
  other: '📦',
};

// Dirección del backend: VITE_API_URL en el build de Vercel y, en local, la
// máquina de cada uno.
export const API_BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:3001';

export { RequestError };

async function handleJson<T>(r: Response): Promise<T> {
  if (!r.ok) throw await requestError(r);
  return r.json() as Promise<T>;
}

/** Periodos del backend, en semanas enteras: 7, 28, 91 y 364 días (RANGE_DAYS en backend/src/series.ts); la clave es solo un nombre. */
export type TimeRange = '7d' | '30d' | '90d' | '365d';

/** Contadores en texto, como los manda el backend: solo los que vienen al caso. */
export type Counts = Partial<Record<keyof AegisState, string>>;

/** Una transacción que cambió algún contador: lo que sumó a cada uno. */
export type Change = { height: number; timestamp: number; delta: Counts };

/** Serie de un periodo para las gráficas (GET /history, ver backend/src/series.ts). */
export type History = {
  range: TimeRange;
  /** Principio y final (el momento de la respuesta) del periodo, en ms. */
  from: number;
  to: number;
  /** Duración del periodo. */
  span: number;
  /** Separación entre los puntos de la serie: un día de compra. Falta con un backend anterior. */
  step?: number;
  /** Despliegue del contrato; si es reciente, la serie empieza la semana antes (lo que puede llegar a contar una señal suya). */
  since: number | null;
  /**
   * Unidades acumuladas por día de compra desde el principio del periodo,
   * como [instante, unidades]: un punto al principio de cada día y otro al
   * final de hoy. Una compra con fecha cuenta en su día; una sin ella, 1/7 en
   * cada uno de los 7 días que acaban en el de su publicación (con decimales).
   */
  current: [number, number][];
  /** Lo mismo en el periodo anterior, en los mismos instantes; null si el contrato aún no existía. */
  previous: [number, number][] | null;
  /** Unidades y señales por contador en el periodo y en el anterior, con la misma regla, redondeadas. */
  totals: { current: Counts; previous: Counts | null };
  /** De ellas, las de una carga de datos de demo en cada periodo (falsearían una comparación). */
  demo: { current: string; previous: string | null };
  /**
   * Unidades por día de compra (no de la señal) en el periodo y en el
   * anterior: las mismas cifras que `current`, por subcategoría y por día.
   * Falta en lo guardado por una versión anterior (ver useHistory).
   */
  dates?: PurchaseDates | null;
  /**
   * Unidades acumuladas de cada contador de categoría y subcategoría desde el
   * principio del periodo, en los mismos instantes que `current` (y lo mismo
   * en el anterior). Falta con un backend anterior.
   */
  ledger?: LedgerCounts | null;
  counters?: { current: Partial<Record<keyof AegisState, number[]>>; previous: Partial<Record<keyof AegisState, number[]>> | null };
  /**
   * Señales de cada día de compra del periodo y del anterior (con decimales:
   * una sin fecha suma 1/7 a cada día de su semana). Falta con un backend anterior.
   */
  signals?: { current: number[]; previous: number[] | null };
  /**
   * Tiendas, ofertas, solicitudes y canjes con su historia (ver
   * backend/src/legacyMarket.ts): solo en Preprod con la base histórica;
   * null o ausente en local, donde las cifras son las del estado actual.
   */
  market?: Market | null;
};

/** El mercado de un tramo de días de compra, día a día (ver MarketPeriod en backend/src/legacyMarket.ts). */
export type MarketPeriod = {
  firstDay: number;
  lastDay: number;
  /** Recibos sellados de cada día (las señales del día más los que no se publicaron). */
  sealed: number[];
  /** Tiendas registradas al acabar cada día, y las que había al empezar. */
  stores: number[];
  storesBefore: number;
  /** Ofertas activas cada día (el último, las de ahora, las del catálogo), y las del día antes del periodo. */
  active: number[];
  activeBefore: number;
  published: number[];
  /** Solicitudes, que son también los cupones emitidos. */
  applications: number[];
  redeemed: number[];
};

export type Market = {
  current: MarketPeriod;
  /** El periodo anterior a igual madurez, o null si no lo hay. */
  previous: MarketPeriod | null;
  /** Tiendas distintas con alguna oferta activa ahora. */
  storesWithOffer: number;
  /** Desde el principio: tiendas registradas, solicitudes (cupones emitidos) y canjes. */
  totals: { stores: number; applications: number; redeemed: number };
};

/** Unidades de un tramo de días de compra (ver DatePeriod en backend/src/series.ts). */
export type DatePeriod = {
  /** Primer y último día (días desde el 1-1-1970 en hora fija UTC+1). */
  firstDay: number;
  lastDay: number;
  /** Unidades por subcategoría, con el nombre de su contador; solo las que no son cero. */
  units: Counts;
  total: string;
  /** Unidades de cada día, de firstDay a lastDay. */
  daily: number[];
  /** Lo mismo por subcategoría, con el nombre de su contador. Falta con un backend anterior. */
  dailyBySub?: Partial<Record<keyof AegisState, number[]>>;
};

/**
 * Recuentos del estado actual que no son contadores (GET /history, `ledger`):
 * señales publicadas, recibos sellados, tiendas registradas y cupones
 * emitidos y canjeados, en texto.
 */
export type LedgerCounts = { published: string; sealed: string; stores: string; couponsIssued: string; couponsRedeemed: string };

export type PurchaseDates = {
  /** Hoy, como día de compra: el último del periodo actual. */
  today: number;
  current: DatePeriod;
  /** Los mismos días justo antes. */
  previous: DatePeriod;
};

export async function getHistory(range: TimeRange): Promise<History> {
  return handleJson<History>(await fetch(`${API_BASE}/history?range=${range}`));
}

export async function getInsights(storeProfile?: string, lang: Lang = 'en', range: TimeRange = '7d'): Promise<Insights> {
  const params = new URLSearchParams({ lang, range });
  if (storeProfile) params.set('store', storeProfile);
  return handleJson<Insights>(await fetch(`${API_BASE}/insights?${params}`));
}

/**
 * Un cruce contado señal a señal (GET /crosses, ver backend/src/crosses.ts):
 * filas y columnas por clave (nombre de contador para productos, posición
 * del tramo para el resto) y las celdas, null las de menos de `min` señales.
 */
export type CrossTable = {
  a: string;
  b: string | null;
  rows: string[];
  cols: string[] | null;
  cells: (number | null)[][];
  unit: 'units' | 'signals';
  signals: number | null;
  sharing: Record<'amount' | 'weekday' | 'age' | 'avg', number | null> | null;
  min: number;
};

export async function getCrosses(range: TimeRange, a: string, b: string | null, category: string | null): Promise<CrossTable> {
  const params = new URLSearchParams({ range, a });
  if (b) params.set('b', b);
  if (category) params.set('cat', category);
  return handleJson<CrossTable>(await fetch(`${API_BASE}/crosses?${params}`));
}
