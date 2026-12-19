import { useEffect, useState } from 'react';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { CELLS_SPREAD, enterDelay } from '../../marketCharts.ts';
import { Count, useChanged } from './Count.tsx';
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

/**
 * El porcentaje de cada celda sobre su fila. Una fila con alguna celda oculta
 * no lleva porcentajes (todo null): repartir solo lo visible daría otra forma
 * de deducir lo oculto.
 */
export function rowShares(row: readonly (number | null)[]): (number | null)[] {
  if (row.some(v => v === null)) return row.map(() => null);
  const sum = row.reduce<number>((s, v) => s + (v ?? 0), 0);
  return row.map(v => (sum > 0 ? (v ?? 0) / sum : 0));
}

/**
 * Mapa de calor de un cruce: filas por la primera dimensión, columnas por la
 * segunda, de un solo tono (más oscuro es más). Las celdas con menos señales
 * del mínimo llegan ya ocultas del servidor y se pintan como un punto. En
 * móvil no se imprimen los números: salen en el cuadro de valores. Como
 * «Tabla», las mismas celdas sin tinte.
 */
export default function HeatTable({ rows, cols, colsShort, cells, period, readAs, plain, locale, unitLabel, stale = false }: {
  rows: readonly string[];
  cols: readonly string[];
  colsShort?: readonly string[];
  cells: readonly (readonly (number | null)[])[];
  /** El periodo de estos datos: al cambiar, las cifras cuentan hasta las nuevas (ver Count). */
  period: string;
  readAs: 'total' | 'row';
  plain: boolean;
  locale: string;
  unitLabel: string;
  stale?: boolean;
}) {
  const entering = useEntrance() && !plain;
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
  const moves = useChanged(period);
  const shows = wide || plain;
  // En un móvil, sin decimales: en la celda no caben (salen en el cuadro de valores).
  const whole = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, useGrouping: false });
  const short = new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 0 });
  const inCell = wide ? compact.format : (v: number) => (v < 10_000 ? whole : short).format(v);

  return (
    <div className={cx(styles.tableWrap, stale && styles.stale)}>
      <table className={cx(styles.heat, plain && styles.heatPlain)}>
        <thead>
          <tr>
            <th className={styles.rowLabel} />
            {cols.map((c, j) => <th key={c} scope="col" title={c}>{colsShort?.[j] ?? c}</th>)}
          </tr>
        </thead>
        <tbody className={cx(entering && styles.enter)}>
          {rows.map((r, i) => {
            const row = cells[i] ?? [];
            const shares = rowShares(row);
            const rowMax = Math.max(0, ...row.map(v => v ?? 0));
            return (
              <tr key={r}>
                <th scope="row" className={styles.rowLabel}>{r}</th>
                {cols.map((c, j) => {
                  const v = row[j] ?? null;
                  const style = { animationDelay: enterDelay((i / rows.length + j / cols.length) / 2, CELLS_SPREAD) };
                  if (v === null) {
                    return <td key={c} tabIndex={0} className={styles.suppressed} style={style} {...bind({ title: `${r} · ${c}`, rows: [{ value: '< 5', label: unitLabel }] })}><Count value={null} format={compact.format} moves={moves} /></td>;
                  }
                  // Sin porcentaje (fila con celdas ocultas): el punto y, como «% de la fila», sin tinte.
                  const share = shares[j] ?? null;
                  const shareText = share === null ? '·' : percent.format(share);
                  const level = readAs === 'row' ? (share === null ? 0 : heatLevel(v, rowMax)) : heatLevel(v, max);
                  return (
                    <td
                      key={c} tabIndex={0} className={plain ? undefined : LEVEL_CLASS[level]} style={style}
                      {...bind({ title: `${r} · ${c}`, rows: [{ value: number.format(v), label: unitLabel }, { value: shareText, label: '%' }] })}
                    >
                      {shows && (readAs === 'row'
                        ? <Count value={share} format={percent.format} moves={moves} />
                        : <Count value={v} format={inCell} moves={moves} />)}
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
