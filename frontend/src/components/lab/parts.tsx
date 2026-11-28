// Piezas pequeñas que repiten todas las pestañas del laboratorio: la
// variación (o un punto si no hay con qué comparar), las etiquetas de
// confianza, el pie con la fuente y la minigráfica de una fila.
import type { ReactNode } from 'react';
import type { Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import Delta from '../Delta.tsx';
import styles from './Lab.module.css';

/** Variación frente al periodo anterior; sin comparación, un punto tenue. */
export function Change({ change, locale }: { change: number | null | undefined; locale: string }) {
  if (change === null || change === undefined || !Number.isFinite(change)) {
    return <span className={styles.noDelta} aria-hidden="true">·</span>;
  }
  return <Delta change={change} locale={locale} />;
}

/**
 * De dónde sale un dato y cuánto fiarse: Probado (lo demuestra el recibo
 * sellado), Declarado (lo dice el cliente), Exacto en cadena (un contador
 * del contrato) o Calculado señal a señal (el backend cuenta juntas las
 * señales públicas).
 */
export type Trust = 'proven' | 'declared' | 'exact' | 'perSignal';

export function Badge({ kind, lang }: { kind: Trust; lang: Lang }) {
  const t = T[lang];
  const label = kind === 'proven' ? `✓ ${t.lab.proven}`
    : kind === 'declared' ? t.marketDeclared
      : kind === 'exact' ? t.lab.exact
        : t.lab.perSignal;
  return <span className={cx(styles.badge, styles[kind])}>{label}</span>;
}

/** El pie de una tarjeta: «Fuente:» y los contadores de los que sale, en monoespaciada. */
export function Source({ lang, fields, children }: { lang: Lang; fields: readonly string[]; children?: ReactNode }) {
  const t = T[lang];
  return (
    <div className={styles.src}>
      <span>{t.lab.source}:</span>
      {fields.map(f => <code key={f}>{f}</code>)}
      {children}
    </div>
  );
}

/** Minigráfica de una fila (valores por tramo de tiempo), con un punto en el último. */
export function MiniSpark({ values, width = 84, height = 26 }: { values: readonly number[]; width?: number; height?: number }) {
  if (values.length < 2) return <svg className={styles.spark} width={width} height={height} aria-hidden="true" />;
  const max = Math.max(1, ...values);
  const n = values.length;
  const pts = values.map((v, i): [number, number] => [2 + (i * (width - 6)) / (n - 1), height - 3 - (v / max) * (height - 6)]);
  const [lx, ly] = pts[n - 1];
  return (
    <svg className={styles.spark} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline
        points={pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}
        fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round"
      />
      <circle cx={lx.toFixed(1)} cy={ly.toFixed(1)} r="2.5" fill="var(--accent)" />
    </svg>
  );
}
