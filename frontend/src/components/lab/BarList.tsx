import { cx } from '../../cx.ts';
import { Change } from './parts.tsx';
import { Tip, useTip } from './Tip.tsx';
import styles from './Lab.module.css';

export type BarRow = {
  key: string;
  label: string;
  /** Texto pequeño al lado de la etiqueta (la categoría de una subcategoría). */
  sub?: string;
  /** null si la celda llega oculta (menos señales del mínimo). */
  value: number | null;
  /** Valor del periodo anterior, o null si no hay con qué comparar. */
  previous: number | null;
  change: number | null;
};

/**
 * La base de la cuota de cada barra: la suma de lo visible. Las ocultas no
 * cuentan ni llevan cuota, para no dar otra forma de deducirlas. 1 si no
 * hay nada, para no dividir entre cero.
 */
export function visibleTotal(rows: readonly BarRow[]): number {
  return rows.reduce((s, r) => s + (r.value ?? 0), 0) || 1;
}

/**
 * Barras en lista, una por fila, en el orden que llegan (los tramos van en
 * su orden natural, nunca por valor). Con comparación, una marca fina en el
 * valor del periodo anterior y la variación al lado; con `share`, la cuota.
 * Una barra oculta se pinta como la celda oculta del mapa de calor: un
 * punto, y «< 5» en el cuadro de valores.
 */
export default function BarList({ rows, locale, compare, share = true, stale = false, previousLabel, unitLabel = '' }: {
  rows: readonly BarRow[];
  locale: string;
  compare: boolean;
  share?: boolean;
  stale?: boolean;
  /** Nombre del periodo anterior, para la leyenda de la marca. */
  previousLabel?: string;
  /** Unidad del cuadro de valores de una barra oculta. */
  unitLabel?: string;
}) {
  // Redondeadas: las cifras por día de compra llevan decimales (una compra sin fecha suma 1/7 a cada día de su semana).
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const { shown, bind } = useTip();
  const max = Math.max(1, ...rows.map(r => Math.max(r.value ?? 0, compare ? r.previous ?? 0 : 0)));
  const total = visibleTotal(rows);
  const withPrevious = compare && rows.some(r => r.previous !== null);
  return (
    <div className={cx(stale && styles.stale)}>
      <ul className={styles.bars}>
        {rows.map(r => (
          <li key={r.key} className={cx(styles.barRow, !share && styles.barRowNoShare)}>
            <span className={styles.barLabel}>{r.label}{r.sub && <small>{r.sub}</small>}</span>
            <span className={styles.barTrack}>
              {r.value !== null && <span className={styles.barFill} style={{ width: `${(r.value / max) * 100}%` }} />}
              {compare && r.previous !== null && (
                <span className={styles.barPrev} style={{ left: `calc(${(r.previous / max) * 100}% - 1px)` }} />
              )}
            </span>
            {r.value === null
              ? <span className={styles.barValue} tabIndex={0} {...bind({ title: r.label, rows: [{ value: '< 5', label: unitLabel }] })}>·</span>
              : <span className={styles.barValue}>{number.format(r.value)}</span>}
            {share && <span className={styles.barShare}>{r.value === null ? '·' : percent.format(r.value / total)}</span>}
            <span className={styles.barDelta}>{compare && <Change change={r.change} locale={locale} />}</span>
          </li>
        ))}
      </ul>
      {withPrevious && previousLabel && <div className={styles.keyPrev}><i aria-hidden="true" />{previousLabel}</div>}
      <Tip shown={shown} />
    </div>
  );
}
