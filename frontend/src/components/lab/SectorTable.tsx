import { useState, type ReactNode } from 'react';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS, type Category, type Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { T } from '../../i18n.ts';
import { sectorColor } from '../../marketCharts.ts';
import { SECTOR_TAB_ORDER, SHORT_RANGES, sortSectors, type CategoryRow, type SectorRow, type SortDir, type SortKey } from '../../sectors.ts';
import { Change, Info, MiniSpark, SectorDot } from './parts.tsx';
import styles from './Lab.module.css';

type Props = {
  lang: Lang;
  rows: readonly CategoryRow[];
  /** Solo esta categoría (el filtro de arriba), ya desplegada. */
  category: Category | null;
  /** Ofertas activas por subcategoría; sin ella no sale la columna. */
  offers?: (subcategory: string) => number;
  /** Minigráfica de cada fila por contador; sin ella no sale la columna. */
  sparks?: Partial<Record<string, readonly number[]>>;
  stale?: boolean;
};

type Named = SectorRow & { category: Category; subcategory?: string };

/**
 * Tabla de sectores: cada categoría con sus unidades, su cuota y su
 * variación en el periodo y en 1S, 1M y 3M, y se despliega en sus
 * subcategorías. Empieza en el orden del mapa (SECTOR_TAB_ORDER) y las
 * cabeceras ordenan (y lo dicen con aria-sort); en móvil se esconden las columnas secundarias.
 */
export default function SectorTable({ lang, rows, category, offers, sparks, stale = false }: Props) {
  const entering = useEntrance();
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale, { useGrouping: true });
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1 });
  const [sort, setSort] = useState<{ key: SortKey; dir: SortDir } | null>(null);
  const [open, setOpen] = useState<ReadonlySet<Category>>(() => new Set(['fashion']));

  const name = (r: Named) => (r.subcategory ? SUBCATEGORY_LABELS[lang][r.subcategory] : CATEGORY_LABELS[lang][r.category]);
  const offersOf = (r: Named) => (offers ? (r.subcategory ? offers(r.subcategory) : rows.find(c => c.category === r.category)?.subcategories.reduce((s, x) => s + offers(x.subcategory), 0) ?? 0) : 0);
  const visible = category ? rows.filter(r => r.category === category) : rows;
  // Sin ordenar por ninguna columna, los sectores en su orden fijo y las subcategorías de cada uno por unidades.
  const sorted = sort
    ? sortSectors(visible, sort.key, sort.dir, name, offersOf)
    : sortSectors(visible, 'units', 'desc', name).sort((a, b) => SECTOR_TAB_ORDER.indexOf(a.category) - SECTOR_TAB_ORDER.indexOf(b.category));
  const isOpen = (c: Category) => category !== null || open.has(c);
  const toggle = (c: Category) => setOpen(prev => {
    const next = new Set(prev);
    if (next.has(c)) next.delete(c); else next.add(c);
    return next;
  });
  const orderBy = (key: SortKey) => setSort(s => ({ key, dir: s?.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));
  const hasRanges = rows.some(r => Object.keys(r.byRange).length > 0);

  const header = (key: SortKey, label: string, optional = false, info?: ReactNode) => (
    <th
      key={key}
      className={cx(optional && styles.optional)}
      aria-sort={sort?.key === key ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined}
    >
      <button type="button" onClick={() => orderBy(key)}>
        {label}{sort?.key === key ? (sort.dir === 'desc' ? ' ↓' : ' ↑') : ''}
      </button>
      {info}
    </th>
  );

  const cells = (r: Named) => (
    <>
      <td>{number.format(r.units)}</td>
      <td className={styles.optional}>{percent.format(r.share)}</td>
      <td><Change change={r.change} locale={t.locale} /></td>
      {hasRanges && SHORT_RANGES.map(range => (
        <td key={range} className={styles.optional}><Change change={r.byRange[range]} locale={t.locale} /></td>
      ))}
      {sparks && <td className={styles.optional}><MiniSpark values={sparks[r.field] ?? []} color={sectorColor(r.category)} /></td>}
      {offers && <td>{offersOf(r) || <span className={styles.faint}>0</span>}</td>}
    </>
  );

  return (
    <div className={cx(styles.tableWrap, stale && styles.stale)}>
      <table className={styles.table}>
        <thead>
          <tr>
            {header('name', t.shareCategory)}
            {header('units', t.lab.stats.units, false, <Info kind="units" lang={lang} />)}
            <th className={styles.optional}>%</th>
            {header('change', t.marketPeriod)}
            {hasRanges && SHORT_RANGES.map(range => header(range, t.insightsRanges[range], true))}
            {sparks && <th className={styles.optional} aria-hidden="true" />}
            {offers && header('offers', t.lab.tabs.offers)}
          </tr>
        </thead>
        <tbody className={cx(entering && styles.enter)}>
          {sorted.map(c => (
            <CategoryRows key={c.category} row={c} open={isOpen(c.category)} onToggle={() => toggle(c.category)} name={name} cells={cells} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CategoryRows({ row, open, onToggle, name, cells }: {
  row: CategoryRow; open: boolean; onToggle: () => void;
  name: (r: Named) => string; cells: (r: Named) => ReactNode;
}) {
  // «Otros» tiene una sola subcategoría, la suya: no se despliega.
  const single = row.subcategories.length === 1;
  return (
    <>
      <tr className={styles.catRow}>
        <td>
          {single ? <span className={styles.toggle}><SectorDot category={row.category} />{name(row)}</span> : (
            <button type="button" className={styles.toggle} aria-expanded={open} onClick={onToggle}>
              <svg viewBox="0 0 10 10" aria-hidden="true">
                <path d="M3 1l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <SectorDot category={row.category} />{name(row)}
            </button>
          )}
        </td>
        {cells(row)}
      </tr>
      {open && !single && row.subcategories.map(s => (
        <tr key={s.subcategory} className={styles.subRow}>
          <td>{name(s)}</td>
          {cells(s)}
        </tr>
      ))}
    </>
  );
}
