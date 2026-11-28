// Lógica pura del laboratorio de inteligencia de mercado (components/lab):
// qué pestaña, periodo, categoría y comparación están elegidos, guardados en
// la URL para poder enlazar una vista concreta. Sin red ni React.
import { CATEGORIES, type Category, type TimeRange } from './api.ts';

export const LAB_TABS = ['pulse', 'sectors', 'buyers', 'lab', 'offers'] as const;
export type LabTab = typeof LAB_TABS[number];

export const LAB_RANGES = ['7d', '30d', '90d', '365d'] as const satisfies readonly TimeRange[];

export type LabState = {
  tab: LabTab;
  range: TimeRange;
  /** Categoría elegida en el filtro de arriba, o null para todas. */
  category: Category | null;
  /** Comparar con el periodo anterior. */
  compare: boolean;
};

export const DEFAULT_LAB: LabState = { tab: 'pulse', range: '30d', category: null, compare: true };

// Nombres de los parámetros en la URL (/market?tab=sectors&range=90d&cat=fashion&cmp=0).
const PARAM = { tab: 'tab', range: 'range', category: 'cat', compare: 'cmp' } as const;

function oneOf<T extends string>(list: readonly T[], value: string | null, fallback: T): T {
  return value !== null && (list as readonly string[]).includes(value) ? value as T : fallback;
}

/** Lo elegido, leído de la URL; lo que falte o no se entienda, por defecto. */
export function labFromParams(params: URLSearchParams): LabState {
  const cat = params.get(PARAM.category);
  return {
    tab: oneOf(LAB_TABS, params.get(PARAM.tab), DEFAULT_LAB.tab),
    range: oneOf(LAB_RANGES, params.get(PARAM.range), DEFAULT_LAB.range),
    category: cat !== null && (CATEGORIES as readonly string[]).includes(cat) ? cat as Category : null,
    compare: params.get(PARAM.compare) !== '0',
  };
}

/** Los parámetros con un cambio aplicado: solo se escribe lo que no va por defecto, y lo demás de la URL se conserva. */
export function withLab(params: URLSearchParams, patch: Partial<LabState>): URLSearchParams {
  const next = new URLSearchParams(params);
  const state = { ...labFromParams(params), ...patch };
  const put = (key: string, value: string, isDefault: boolean) => (isDefault ? next.delete(key) : next.set(key, value));
  put(PARAM.tab, state.tab, state.tab === DEFAULT_LAB.tab);
  put(PARAM.range, state.range, state.range === DEFAULT_LAB.range);
  put(PARAM.category, state.category ?? '', state.category === null);
  put(PARAM.compare, '0', state.compare);
  return next;
}

// --- El constructor (pestaña Laboratorio) ---

/** Lo que se puede desglosar o cruzar. */
export const DIMENSIONS = ['cat', 'sub', 'amount', 'weekday', 'age', 'avg'] as const;
export type Dimension = typeof DIMENSIONS[number];

export function isProduct(d: Dimension): boolean {
  return d === 'cat' || d === 'sub';
}

/** Con qué se puede cruzar una dimensión: cualquier otra, salvo producto con producto (categoría y subcategoría no se cruzan). */
export function crossOptions(a: Dimension): Dimension[] {
  return DIMENSIONS.filter(d => d !== a && !(isProduct(d) && isProduct(a)));
}

/**
 * De dónde sale un resultado: un contador del contrato (exacto en cadena),
 * unitsByDay (exacto en cadena: unidades por día de compra y subcategoría,
 * de donde sale el día de la semana) o el recuento señal a señal del
 * backend (calculado, GET /crosses).
 */
export type LabSource = 'counters' | 'unitsByDay' | 'perSignal';

export function sourceOf(a: Dimension, b: Dimension | null, category: string | null): LabSource {
  if (b === null) {
    if (category === null || isProduct(a)) return 'counters';
    return a === 'weekday' ? 'unitsByDay' : 'perSignal';
  }
  if ((isProduct(a) && b === 'weekday') || (a === 'weekday' && isProduct(b))) return 'unitsByDay';
  return 'perSignal';
}

/** La etiqueta de confianza de la fuente: exacto en cadena o calculado señal a señal. */
export function exactness(source: LabSource): 'exact' | 'perSignal' {
  return source === 'perSignal' ? 'perSignal' : 'exact';
}

/**
 * Además, por dimensión: lo prueba el recibo (productos, importe, día) o lo
 * declara el cliente (edad, ticket medio). Puede ser las dos cosas.
 */
export function trustOf(a: Dimension, b: Dimension | null): ('proven' | 'declared')[] {
  const dims = b === null ? [a] : [a, b];
  const out: ('proven' | 'declared')[] = [];
  if (dims.some(d => d !== 'age' && d !== 'avg')) out.push('proven');
  if (dims.some(d => d === 'age' || d === 'avg')) out.push('declared');
  return out;
}

/**
 * La métrica la pone el dato: productos y fechas van en unidades; importe,
 * edad y ticket medio, en señales. El día de la semana solo, sin categoría,
 * es el contador buys* (señales); con categoría o cruzado con un producto
 * sale de unitsByDay (unidades).
 */
export function metricOf(a: Dimension, b: Dimension | null, category: string | null): 'units' | 'signals' {
  if (isProduct(a) || (b !== null && isProduct(b))) return 'units';
  if (sourceOf(a, b, category) === 'unitsByDay') return 'units';
  return 'signals';
}

/** Índice 100: cada valor sobre el máximo de su propia serie (para comparar formas de tamaños muy distintos). */
export function index100(values: readonly number[]): number[] {
  const max = Math.max(0, ...values);
  return values.map(v => (max > 0 ? Math.round((v / max) * 100) : 0));
}

/** Como mucho tres series en «Comparar en el tiempo», sin repetir. */
export const MAX_SERIES = 3;

export function addSeries(list: readonly string[], field: string): string[] {
  return list.includes(field) || list.length >= MAX_SERIES ? [...list] : [...list, field];
}
