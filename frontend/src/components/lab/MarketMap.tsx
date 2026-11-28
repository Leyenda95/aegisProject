import { useLayoutEffect, useRef, useState } from 'react';
import { CATEGORY_LABELS, SUBCATEGORY_LABELS, type Category, type Lang, type TimeRange } from '../../api.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import { changeMark, type CategoryRow, type SectorRow } from '../../sectors.ts';
import { squarify } from '../../treemap.ts';
import { Tip, useTip, type TipContent } from './Tip.tsx';
import styles from './Lab.module.css';

const NARROW = 560;

/**
 * Mapa del mercado: cada subcategoría es una celda con tamaño por sus
 * unidades del periodo y el color de su categoría, se compare o no. Al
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
  const number = new Intl.NumberFormat(t.locale);
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const { shown, bind } = useTip();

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

  const cats = rows
    .filter(c => category === null || c.category === category)
    .map(c => ({ c, value: Math.max(1, c.units) }))
    .sort((a, b) => b.value - a.value);
  const placed = width > 0 ? squarify(cats, { x: 0, y: 0, w: width, h: height }) : [];

  return (
    <div ref={box} className={cx(styles.map, narrow && styles.mapNarrow, stale && styles.stale)} style={{ height }}>
      {placed.map(r => {
        const name = CATEGORY_LABELS[lang][r.c.category];
        if (byCategory) {
          const showName = fits(name, r.w) && r.h > 24;
          const f = fill(r.c.category);
          return (
            <button
              key={r.c.category} type="button"
              className={cx(styles.mapCell, f.className)}
              style={{ left: r.x + 1, top: r.y + 1, width: Math.max(0, r.w - 2), height: Math.max(0, r.h - 2), background: f.background }}
              onClick={() => onPick(r.c.category)}
              aria-label={`${name}: ${number.format(r.c.units)}`}
              {...bind(tip(name, r.c))}
            >
              {showName && <span className={styles.mapName}>{name}</span>}
              {showName && r.h > 42 && <span className={deltaClass(changeOf(r.c))}>{arrow(changeOf(r.c))}{changeText(changeOf(r.c))}</span>}
            </button>
          );
        }
        const head = r.h > 60 && r.w > 70 ? 18 : 0;
        const inner = { x: r.x + 3, y: r.y + 3 + head, w: r.w - 6, h: r.h - 6 - head };
        const subs = r.c.subcategories
          .map(s => ({ s, value: Math.max(1, s.units) }))
          .sort((a, b) => b.value - a.value);
        return (
          <div key={r.c.category}>
            {head > 0 && (
              <button
                type="button" className={styles.mapCat}
                style={{ left: r.x + 5, top: r.y + 3, width: r.w - 10 }}
                onClick={() => onPick(r.c.category)}
              >
                {name}
              </button>
            )}
            {squarify(subs, inner).map(q => {
              const label = SUBCATEGORY_LABELS[lang][q.s.subcategory];
              const showName = fits(label, q.w) && q.h > 24;
              const showDelta = showName && fits(changeText(changeOf(q.s)), q.w) && q.h > 42;
              const f = fill(r.c.category);
              return (
                <div
                  key={q.s.subcategory} tabIndex={0}
                  className={cx(styles.mapCell, f.className)}
                  style={{ left: q.x + 1, top: q.y + 1, width: Math.max(0, q.w - 2), height: Math.max(0, q.h - 2), background: f.background }}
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
      })}
      <Tip shown={shown} />
    </div>
  );
}
