import { useLayoutEffect, useRef, useState } from 'react';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS, type Category, type Lang, type Subcategory, type TimeRange } from '../../api.ts';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { T } from '../../i18n.ts';
import { CELLS_SPREAD, enterDelay } from '../../marketCharts.ts';
import { SECTOR_COLUMNS, SECTOR_TAB_ORDER, changeMark, type CategoryRow, type SectorRow } from '../../sectors.ts';
import { columnLayout, squarify } from '../../treemap.ts';
import { SectorDot } from './parts.tsx';
import { Tip, useTip, type TipContent } from './Tip.tsx';
import styles from './Lab.module.css';

const NARROW = 560;

/** En pantallas estrechas, dos columnas con el mismo orden: en las cuatro de SECTOR_COLUMNS no caben los nombres. */
const NARROW_COLUMNS: readonly (readonly Category[])[] = [SECTOR_TAB_ORDER.slice(0, 2), SECTOR_TAB_ORDER.slice(2)];

/**
 * Tamaño de cada subcategoría en el mapa, en tanto por ciento. Son fijos, por
 * diseño (los del mapa del tráiler), en todos los periodos: no representan
 * las unidades, que se ven en el cuadro de valores y en la tabla.
 */
const TILE_SIZE: Readonly<Record<Subcategory, number>> = {
  tops: 11.3, shoes: 9.35, bottoms: 8.23, outerwear: 6.92, accessories: 6.1,
  mobile: 6.78, gaming: 5.01, audio: 4.92, tablet: 2.75, computer: 2.49, camera: 1.25,
  clothing: 4.36, footwear: 2.97, equipment: 2.64, supplements: 2.04,
  decor: 4.01, furniture: 2.59, tools: 1.79, appliances: 1.78,
  groceries: 2.76, cafes: 2.72, restaurant: 1.66, fastfood: 1.63, localshops: 0.94,
  other: 3.2,
};
const tileSize = (subcategory: string) => TILE_SIZE[subcategory as Subcategory];

/**
 * Mapa del mercado: cada subcategoría es una celda con un tamaño fijo (ver
 * TILE_SIZE: no representa sus unidades) y el color de su categoría, se compare o no. Al
 * comparar, la variación que lleva dentro va en verde con una flecha hacia
 * arriba si sube y en rojo con una hacia abajo si baja (sin marca si casi no
 * cambia o no se conoce). En pantallas estrechas y con todas las
 * categorías, primero las categorías: al tocar una se filtra por ella. Un nombre solo se pinta si
 * cabe entero; si no, queda en el cuadro de valores y en la tabla.
 */
export default function MarketMap({ lang, rows, category, range, compare, onPick, stale = false }: {
  lang: Lang;
  rows: readonly CategoryRow[];
  category: Category | null;
  range: TimeRange;
  compare: boolean;
  onPick: (category: Category) => void;
  stale?: boolean;
}) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale, { useGrouping: true });
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const { shown, bind, hide } = useTip();
  const entering = useEntrance();

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const narrow = width < NARROW;
  const byCategory = narrow && category === null;
  const height = byCategory ? 300 : 380;
  const fits = (text: string, w: number) => text.length * (narrow ? 6.2 : 6.9) + 16 <= w;
  const changeOf = (r: SectorRow) => (compare ? r.change : null);
  const changeText = (c: number | null) => (c === null ? '·' : percent.format(c));
  // El color de una celda es siempre el de su categoría.
  const fill = (cat: Category) => ({ className: styles.catFill, background: `var(--cat-${cat})` });
  // La variación: verde si sube, roja si baja, sin color si casi no cambia.
  const deltaClass = (c: number | null) => {
    const m = changeMark(c);
    return cx(styles.mapDelta, m && (m === 'up' ? styles.deltaUp : styles.deltaDown));
  };
  // Las celdas aparecen desde la esquina de arriba a la izquierda.
  const animationDelay = (x: number, y: number) => enterDelay((x / width + y / height) / 2, CELLS_SPREAD);
  // Flecha decorativa antes del porcentaje; el texto no cambia.
  const arrow = (c: number | null) => {
    const m = changeMark(c);
    return m && <span aria-hidden="true">{m === 'up' ? '▲ ' : '▼ '}</span>;
  };
  const tip = (title: string, r: SectorRow): TipContent => ({
    title,
    rows: [
      { value: number.format(r.units), label: t.lab.stats.units },
      ...(changeOf(r) !== null ? [{ value: changeText(changeOf(r)), label: t.marketVsPrevious[range] }] : []),
    ],
  });

  const columns = (byCategory ? NARROW_COLUMNS : SECTOR_COLUMNS).map(column => column.flatMap(cat => rows
    .filter(c => c.category === cat && (category === null || c.category === category))
    .map(c => ({ c, value: c.subcategories.reduce((sum, s) => sum + tileSize(s.subcategory), 0) }))));
  // Se colocan en sus columnas pero se pintan siempre en el mismo orden: así, al
  // cambiar el ancho de la pantalla, cada celda viaja a su sitio nuevo (transición en el CSS).
  const placed = (width > 0 ? columnLayout(columns, { x: 0, y: 0, w: width, h: height }) : [])
    .sort((a, b) => a.c.category.localeCompare(b.c.category));

  return (
    <div ref={box} className={cx(styles.map, narrow && styles.mapNarrow, stale && styles.stale)} style={{ height }}>
      <div className={cx(entering && styles.enter)}>{placed.map(r => {
        const name = CATEGORY_LABELS[lang][r.c.category];
        if (byCategory) {
          const showName = fits(name, r.w) && r.h > 24;
          const f = fill(r.c.category);
          return (
            <button
              key={r.c.category} type="button"
              className={cx(styles.mapCell, f.className)}
              style={{ left: r.x + 1, top: r.y + 1, width: Math.max(0, r.w - 2), height: Math.max(0, r.h - 2), background: f.background, animationDelay: animationDelay(r.x, r.y) }}
              // La celda desaparece al tocarla: con ella, su cuadro.
              onClick={() => { hide(); onPick(r.c.category); }}
              aria-label={`${name}: ${number.format(r.c.units)}`}
              {...bind(tip(name, r.c))}
            >
              {showName && <span className={styles.mapName}>{name}</span>}
              {showName && r.h > 42 && fits(changeText(changeOf(r.c)), r.w - 6) && <span className={deltaClass(changeOf(r.c))}>{arrow(changeOf(r.c))}{changeText(changeOf(r.c))}</span>}
            </button>
          );
        }
        const head = r.h > 60 && r.w > 70 ? 18 : 0;
        const inner = { x: r.x + 3, y: r.y + 3 + head, w: r.w - 6, h: r.h - 6 - head };
        const subs = r.c.subcategories
          .map(s => ({ s, value: tileSize(s.subcategory) }))
          .sort((a, b) => b.value - a.value);
        return (
          <div key={r.c.category}>
            {head > 0 && (
              <button
                type="button" className={styles.mapCat}
                style={{ left: r.x + 5, top: r.y + 3, width: r.w - 10, animationDelay: animationDelay(r.x, r.y) }}
                onClick={() => onPick(r.c.category)}
              >
                <SectorDot category={r.c.category} />{name}
              </button>
            )}
            {squarify(subs, inner).sort((a, b) => a.s.subcategory.localeCompare(b.s.subcategory)).map(q => {
              const label = SUBCATEGORY_LABELS[lang][q.s.subcategory];
              const showName = fits(label, q.w) && q.h > 24;
              // Con sitio también para la flecha, para que no se corte.
              const showDelta = showName && fits(`▲ ${changeText(changeOf(q.s))}`, q.w) && q.h > 42;
              const f = fill(r.c.category);
              return (
                <div
                  key={q.s.subcategory} tabIndex={0}
                  className={cx(styles.mapCell, f.className)}
                  style={{ left: q.x + 1, top: q.y + 1, width: Math.max(0, q.w - 2), height: Math.max(0, q.h - 2), background: f.background, animationDelay: animationDelay(q.x, q.y) }}
                  aria-label={`${name} · ${label}: ${number.format(q.s.units)}`}
                  {...bind(tip(`${name} · ${label}`, q.s))}
                >
                  {showName && <span className={styles.mapName}>{label}</span>}
                  {showDelta && <span className={deltaClass(changeOf(q.s))}>{arrow(changeOf(q.s))}{changeText(changeOf(q.s))}</span>}
                </div>
              );
            })}
          </div>
        );
      })}</div>
      <Tip shown={shown} />
    </div>
  );
}
