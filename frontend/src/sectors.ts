// Lógica pura de la tabla de sectores y de lo que más sube y baja en la
// inteligencia de mercado (components/lab): por categoría y subcategoría,
// unidades del periodo, cuota y variación frente al periodo anterior, con la
// misma regla que periodFigures (no se compara si en alguno de los dos
// periodos hay una carga de datos de demo). Sin red ni React.
import {
  CATEGORIES, CATEGORY_STATE_KEY, SUBCATEGORIES,
  type AegisState, type Category, type History, type TimeRange,
} from './api.ts';

/** Los periodos de las columnas cortas de la tabla (1S, 1M, 3M). */
export const SHORT_RANGES = ['7d', '30d', '90d'] as const satisfies readonly TimeRange[];
export type ShortRange = typeof SHORT_RANGES[number];

type Period = Pick<History, 'totals' | 'demo'>;

/** Nombre del contador de una subcategoría: shoes es signalsShoes. */
export function subcategoryField(sub: string): keyof AegisState {
  return ('signals' + sub[0].toUpperCase() + sub.slice(1)) as keyof AegisState;
}

/** Se puede comparar con el periodo anterior: lo hay y ninguno de los dos trae carga de demo. */
export function comparable(data: Period): boolean {
  return data.totals.previous !== null
    && Number(data.demo?.current ?? 0) === 0
    && Number(data.demo?.previous ?? 0) === 0;
}

/** Variación de un contador en un periodo frente al anterior, o null si no se puede comparar o antes era cero. */
export function counterChange(data: Period | undefined, field: keyof AegisState): number | null {
  if (!data || !comparable(data)) return null;
  const now = Number(data.totals.current[field] ?? 0);
  const before = Number(data.totals.previous?.[field] ?? 0);
  return before > 0 ? (now - before) / before : null;
}

export type SectorRow = {
  /** Contador del que sale la fila. */
  field: keyof AegisState;
  units: number;
  /** Parte del total del periodo, de 0 a 1. */
  share: number;
  /** Variación frente al periodo anterior, o null. */
  change: number | null;
  /** La misma variación en los periodos cortos (1S, 1M, 3M) que se hayan podido leer. */
  byRange: Partial<Record<ShortRange, number | null>>;
};

export type SubcategoryRow = SectorRow & { subcategory: string; category: Category };
export type CategoryRow = SectorRow & { category: Category; subcategories: SubcategoryRow[] };

function row(data: Period, field: keyof AegisState, total: number, others: Partial<Record<ShortRange, Period>>): SectorRow {
  const units = Number(data.totals.current[field] ?? 0);
  const byRange: Partial<Record<ShortRange, number | null>> = {};
  for (const r of SHORT_RANGES) if (others[r]) byRange[r] = counterChange(others[r], field);
  return { field, units, share: total > 0 ? units / total : 0, change: counterChange(data, field), byRange };
}

/**
 * Las filas de la tabla de sectores de un periodo: una por categoría, cada
 * una con sus subcategorías. `others` son los periodos de las columnas
 * cortas, si ya han llegado. La cuota es sobre el total del periodo
 * (totalSignals, que suma unidades).
 */
export function sectorRows(data: Period, others: Partial<Record<ShortRange, Period>> = {}): CategoryRow[] {
  const total = Number(data.totals.current.totalSignals ?? 0);
  return CATEGORIES.map(category => ({
    ...row(data, CATEGORY_STATE_KEY[category], total, others),
    category,
    subcategories: SUBCATEGORIES[category].map(subcategory => ({
      ...row(data, subcategoryField(subcategory), total, others),
      subcategory,
      category,
    })),
  }));
}

/** Las columnas del mapa del mercado, de izquierda a derecha y cada una de arriba abajo: la moda primero. */
export const SECTOR_COLUMNS: readonly (readonly Category[])[] = [['fashion'], ['electronics'], ['sports', 'home'], ['food', 'other']];

/** El orden de los sectores en la pestaña Sectores (el mapa y la tabla mientras nadie la ordene), siempre el mismo. */
export const SECTOR_TAB_ORDER: readonly Category[] = SECTOR_COLUMNS.flat();

export type SortKey = 'name' | 'units' | 'change' | ShortRange | 'offers';
export type SortDir = 'asc' | 'desc';

/**
 * Ordena las categorías y, dentro de cada una, sus subcategorías. Por nombre
 * se usa la etiqueta que da `name`; por número, lo que no tiene valor (sin
 * comparación) va siempre al final. A igualdad, por unidades.
 */
export function sortSectors(
  rows: readonly CategoryRow[],
  key: SortKey,
  dir: SortDir,
  name: (row: SectorRow & { category: Category; subcategory?: string }) => string,
  offers: (row: SectorRow & { category: Category; subcategory?: string }) => number = () => 0,
): CategoryRow[] {
  const sign = dir === 'asc' ? 1 : -1;
  const value = (r: SectorRow & { category: Category; subcategory?: string }): number | null =>
    key === 'units' ? r.units
      : key === 'change' ? r.change
        : key === 'offers' ? offers(r)
          : key === 'name' ? null
            : r.byRange[key] ?? null;
  const compare = (a: SectorRow & { category: Category; subcategory?: string }, b: SectorRow & { category: Category; subcategory?: string }) => {
    if (key === 'name') return sign * name(a).localeCompare(name(b));
    const va = value(a);
    const vb = value(b);
    if (va === null && vb === null) return b.units - a.units;
    if (va === null) return 1;
    if (vb === null) return -1;
    return sign * (va - vb) || b.units - a.units;
  };
  return [...rows]
    .map(c => ({ ...c, subcategories: [...c.subcategories].sort(compare) }))
    .sort(compare);
}

/**
 * Lo que más sube (`up`) o más baja (`down`): subcategorías con variación,
 * de la que más a la que menos. Sin periodo comparable, vacío. `category`
 * limita a las de una categoría.
 */
export function movers(rows: readonly CategoryRow[], dir: 'up' | 'down', limit = 5, category: Category | null = null): SubcategoryRow[] {
  return rows
    .filter(c => category === null || c.category === category)
    .flatMap(c => c.subcategories)
    .filter(s => s.change !== null && (dir === 'up' ? s.change > 0 : s.change < 0))
    .sort((a, b) => (dir === 'up' ? b.change! - a.change! : a.change! - b.change!) || b.units - a.units)
    .slice(0, limit);
}

/** Variación mínima (en valor absoluto) para marcarla como subida o bajada. */
export const CHANGE_FLAT = 0.02;

/** Cómo se marca la variación de una celda: sube o baja; sin marca si es desconocida o casi nula. */
export function changeMark(change: number | null): 'up' | 'down' | null {
  if (change === null || !Number.isFinite(change) || Math.abs(change) < CHANGE_FLAT) return null;
  return change > 0 ? 'up' : 'down';
}
