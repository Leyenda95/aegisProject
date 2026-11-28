import { useEffect, useState } from 'react';
import { cx } from '../../cx.ts';
import { Tip, useTip } from './Tip.tsx';
import styles from './Lab.module.css';

const LEVEL_CLASS = [styles.sq0, styles.sq1, styles.sq2, styles.sq3, styles.sq4, styles.sq5, styles.sq6];
const NARROW = 760;

/**
 * Nivel de tinte de una celda (1 a 6) sobre el máximo de la tabla o, al leer
 * como «% de la fila», sobre el de su fila. Las celdas ocultas no cuentan.
 */
export function heatLevel(value: number, max: number): number {
  if (max <= 0 || value <= 0) return 0;
  return Math.max(1, Math.min(6, Math.ceil((value / max) * 6)));
}

/** El porcentaje de cada celda sobre lo visible de su fila (las ocultas, null). */
export function rowShares(row: readonly (number | null)[]): (number | null)[] {
  const sum = row.reduce<number>((s, v) => s + (v ?? 0), 0);
  return row.map(v => (v === null ? null : sum > 0 ? v / sum : 0));
}

/**
 * Mapa de calor de un cruce: filas por la primera dimensión, columnas por la
 * segunda, de un solo tono (más oscuro es más). Las celdas con menos señales
 * del mínimo llegan ya ocultas del servidor y se pintan como un punto. En
 * móvil no se imprimen los números: salen en el cuadro de valores. Como
 * «Tabla», las mismas celdas sin tinte.
 */
export default function HeatTable({ rows, cols, colsShort, cells, readAs, plain, locale, unitLabel, stale = false }: {
  rows: readonly string[];
  cols: readonly string[];
  colsShort?: readonly string[];
  cells: readonly (readonly (number | null)[])[];
  readAs: 'total' | 'row';
  plain: boolean;
  locale: string;
  unitLabel: string;
  stale?: boolean;
}) {
  const number = new Intl.NumberFormat(locale);
  const compact = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const { shown, bind } = useTip();
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.innerWidth > NARROW);
  useEffect(() => {
    const onResize = () => setWide(window.innerWidth > NARROW);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const max = Math.max(0, ...cells.flat().map(v => v ?? 0));

  return (
    <div className={cx(styles.tableWrap, stale && styles.stale)}>
      <table className={cx(styles.heat, plain && styles.heatPlain)}>
        <thead>
          <tr>
            <th className={styles.rowLabel} />
            {cols.map((c, j) => <th key={c} scope="col" title={c}>{colsShort?.[j] ?? c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const row = cells[i] ?? [];
            const shares = rowShares(row);
            const rowMax = Math.max(0, ...row.map(v => v ?? 0));
            return (
              <tr key={r}>
                <th scope="row" className={styles.rowLabel}>{r}</th>
                {cols.map((c, j) => {
                  const v = row[j] ?? null;
                  if (v === null) {
                    return <td key={c} tabIndex={0} className={styles.suppressed} {...bind({ title: `${r} · ${c}`, rows: [{ value: '< 5', label: unitLabel }] })}>·</td>;
                  }
                  const level = heatLevel(v, readAs === 'row' ? rowMax : max);
                  const text = readAs === 'row' ? percent.format(shares[j] ?? 0) : compact.format(v);
                  return (
                    <td
                      key={c} tabIndex={0} className={plain ? undefined : LEVEL_CLASS[level]}
                      {...bind({ title: `${r} · ${c}`, rows: [{ value: number.format(v), label: unitLabel }, { value: percent.format(shares[j] ?? 0), label: '%' }] })}
                    >
                      {wide || plain ? text : ''}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      <Tip shown={shown} />
    </div>
  );
}
