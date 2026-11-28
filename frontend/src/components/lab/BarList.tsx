import { cx } from '../../cx.ts';
import { Change } from './parts.tsx';
import styles from './Lab.module.css';

export type BarRow = {
  key: string;
  label: string;
  /** Texto pequeño al lado de la etiqueta (la categoría de una subcategoría). */
  sub?: string;
  value: number;
  /** Valor del periodo anterior, o null si no hay con qué comparar. */
  previous: number | null;
  change: number | null;
};

/**
 * Barras en lista, una por fila, en el orden que llegan (los tramos van en
 * su orden natural, nunca por valor). Con comparación, una marca fina en el
 * valor del periodo anterior y la variación al lado; con `share`, la cuota.
 */
export default function BarList({ rows, locale, compare, share = true, stale = false, previousLabel }: {
  rows: readonly BarRow[];
  locale: string;
  compare: boolean;
  share?: boolean;
  stale?: boolean;
  /** Nombre del periodo anterior, para la leyenda de la marca. */
  previousLabel?: string;
}) {
  const number = new Intl.NumberFormat(locale);
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const max = Math.max(1, ...rows.map(r => Math.max(r.value, compare ? r.previous ?? 0 : 0)));
  const total = rows.reduce((s, r) => s + r.value, 0) || 1;
  const withPrevious = compare && rows.some(r => r.previous !== null);
  return (
    <div className={cx(stale && styles.stale)}>
      <ul className={styles.bars}>
        {rows.map(r => (
          <li key={r.key} className={cx(styles.barRow, !share && styles.barRowNoShare)}>
            <span className={styles.barLabel}>{r.label}{r.sub && <small>{r.sub}</small>}</span>
            <span className={styles.barTrack}>
              <span className={styles.barFill} style={{ width: `${(r.value / max) * 100}%` }} />
              {compare && r.previous !== null && (
                <span className={styles.barPrev} style={{ left: `calc(${(r.previous / max) * 100}% - 1px)` }} />
              )}
            </span>
            <span className={styles.barValue}>{number.format(r.value)}</span>
            {share && <span className={styles.barShare}>{percent.format(r.value / total)}</span>}
            <span className={styles.barDelta}>{compare && <Change change={r.change} locale={locale} />}</span>
          </li>
        ))}
      </ul>
      {withPrevious && previousLabel && <div className={styles.keyPrev}><i aria-hidden="true" />{previousLabel}</div>}
    </div>
  );
}

