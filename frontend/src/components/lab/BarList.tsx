import { useRef } from 'react';
import { cx } from '../../cx.ts';
import { useEntrance } from '../../hooks/useEntrance.ts';
import { useMotion } from '../../hooks/useMotion.ts';
import { BARS_SPREAD, enterDelay, mix, wave } from '../../marketCharts.ts';
import { Count, CountChange, useChanged } from './Count.tsx';
import { Tip, useTip } from './Tip.tsx';
import styles from './Lab.module.css';

export type BarRow = {
  key: string;
  label: string;
  /** Texto pequeño al lado de la etiqueta (la categoría de una subcategoría); en un móvil, solo si hay otra con el mismo nombre. */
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

/** Una fila como se ve: su puesto, y lo que ocupan la barra y la marca, en % del ancho, y cuánto se ve la marca. */
type Drawn = { key: string; at: number; bar: number; previous: number; alpha: number };

function betweenRows(from: Drawn[], to: Drawn[], p: number): Drawn[] {
  const q = wave(p, 0, 1);
  return to.map(t => {
    const f = from.find(x => x.key === t.key) ?? { ...t, bar: 0 };
    return { key: t.key, at: mix(f.at, t.at, q), bar: mix(f.bar, t.bar, q), previous: mix(f.previous, t.previous, q), alpha: mix(f.alpha, t.alpha, q) };
  });
}

/**
 * Barras en lista, una por fila, en el orden que llegan (los tramos van en
 * su orden natural, nunca por valor). Con comparación, una marca fina en el
 * valor del periodo anterior y la variación al lado; con `share`, la cuota.
 * Una barra oculta se pinta como la celda oculta del mapa de calor: un
 * punto, y «< 5» en el cuadro de valores.
 */
export default function BarList({ rows, period, locale, compare, share = true, stale = false, previousLabel, unitLabel = '' }: {
  rows: readonly BarRow[];
  /** El periodo de estos datos: al cambiar, las cifras cuentan hasta las nuevas (ver Count). */
  period: string;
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
  const entering = useEntrance();
  const max = Math.max(1, ...rows.map(r => Math.max(r.value ?? 0, compare ? r.previous ?? 0 : 0)));
  const total = visibleTotal(rows);
  const part = (v: number | null) => ((v ?? 0) / max) * 100;
  const target = rows.map((r, at): Drawn => ({ key: r.key, at, bar: part(r.value), previous: part(r.previous ?? r.value), alpha: compare && r.previous !== null ? 1 : 0 }));
  const list = useRef<HTMLUListElement>(null);
  const moves = useChanged(period);
  // Fuera de React: el puesto de cada fila, su barra y la marca del periodo anterior.
  useMotion(target, JSON.stringify(target), '', betweenRows, frame => {
    const drawn = new Map(frame.map(d => [d.key, d]));
    [...(list.current?.children ?? [])].forEach((li, i) => {
      const d = drawn.get(rows[i]?.key ?? '') ?? target[i];
      if (!d) return;
      // Si cambia el orden, la fila viaja a su puesto: su alto y los 9 px de hueco (.bars).
      const away = d.at - i;
      (li as HTMLElement).style.transform = away ? `translateY(calc(${away * 100}% + ${away * 9}px))` : '';
      const fill = li.querySelector<HTMLElement>(`.${styles.barFill}`);
      if (fill) fill.style.width = `${d.bar}%`;
      // Sin periodo anterior se apaga en la punta de la barra.
      const mark = li.querySelector<HTMLElement>(`.${styles.barPrev}`);
      if (mark) { mark.style.left = `calc(${d.previous}% - 1px)`; mark.style.opacity = String(d.alpha); }
    });
  });
  const withPrevious = compare && rows.some(r => r.previous !== null);
  return (
    <div className={cx(stale && styles.stale)}>
      <ul ref={list} className={cx(styles.bars, entering && styles.enter)}>
        {rows.map((r, i) => {
          return (
            <li key={r.key} className={cx(styles.barRow, !share && styles.barRowNoShare)}>
              <span className={styles.barLabel}>{r.label}{r.sub && <small className={cx(rows.filter(o => o.label === r.label).length === 1 && styles.optional)}>{r.sub}</small>}</span>
              <span className={styles.barTrack}>
                {r.value !== null && <span className={styles.barFill} style={{ animationDelay: enterDelay(i / rows.length, BARS_SPREAD) }} />}
                <span className={styles.barPrev} style={{ animationDelay: enterDelay(i / rows.length, BARS_SPREAD) }} />
              </span>
              {r.value === null
                ? <span className={styles.barValue} tabIndex={0} {...bind({ title: r.label, rows: [{ value: '< 5', label: unitLabel }] })}><Count value={null} format={number.format} moves={moves} /></span>
                : <span className={styles.barValue}><Count value={r.value} format={number.format} moves={moves} /></span>}
              {share && <span className={styles.barShare}><Count value={r.value === null ? null : r.value / total} format={percent.format} moves={moves} /></span>}
              <span className={styles.barDelta}>{compare && <CountChange change={r.change} locale={locale} moves={moves} />}</span>
            </li>
          );
        })}
      </ul>
      {withPrevious && previousLabel && <div className={styles.keyPrev}><i aria-hidden="true" />{previousLabel}</div>}
      <Tip shown={shown} />
    </div>
  );
}
