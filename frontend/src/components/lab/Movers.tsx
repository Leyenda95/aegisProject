import { CATEGORY_LABELS, SUBCATEGORY_LABELS, type Lang, type TimeRange } from '../../api.ts';
import { T } from '../../i18n.ts';
import type { SubcategoryRow } from '../../sectors.ts';
import { Change, MiniSpark } from './parts.tsx';
import styles from './Lab.module.css';

/**
 * Lo que más sube o lo que más baja (ver movers en sectors.ts): puesto,
 * subcategoría con su categoría, unidades, minigráfica si la hay y
 * variación. Sin periodo comparable no hay lista, y la tarjeta no se pinta.
 */
export default function Movers({ lang, title, rows, range, sparks }: {
  lang: Lang;
  title: string;
  rows: readonly SubcategoryRow[];
  range: TimeRange;
  sparks?: Partial<Record<string, readonly number[]>>;
}) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  if (rows.length === 0) return null;
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}><h3 className={styles.cardTitle}>{title}</h3></div>
      <ol className={styles.movers}>
        {rows.map((row, i) => (
          <li key={row.subcategory} className={styles.mover}>
            <span className={styles.rank}>{i + 1}</span>
            <span className={styles.moverName}>
              {SUBCATEGORY_LABELS[lang][row.subcategory]}
              <small>{CATEGORY_LABELS[lang][row.category]}</small>
            </span>
            <span className={styles.moverUnits}>{number.format(row.units)}</span>
            <span className={styles.moverSpark}>{sparks && <MiniSpark values={sparks[row.field] ?? []} />}</span>
            <span className={styles.moverDelta}><Change change={row.change} locale={t.locale} /></span>
          </li>
        ))}
      </ol>
      <div className={styles.src}>{t.marketVsPrevious[range]}</div>
    </section>
  );
}
