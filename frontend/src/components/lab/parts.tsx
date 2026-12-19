// Piezas pequeñas que repiten todas las pestañas del laboratorio: la
// variación (o un punto si no hay con qué comparar), la etiqueta de lo que
// no sale del móvil, el pie con la fuente y la minigráfica de una fila.
import { useEffect, useRef, type ReactNode } from 'react';
import type { Category, Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import { useMotion } from '../../hooks/useMotion.ts';
import { T } from '../../i18n.ts';
import { mix, resample, sectorColor, wave } from '../../marketCharts.ts';
import Delta from '../Delta.tsx';
import { Tip, useTip } from './Tip.tsx';
import { child, set, trim } from './svgPaint.ts';
import styles from './Lab.module.css';

/** Variación frente al periodo anterior; sin comparación, un punto tenue. */
export function Change({ change, locale }: { change: number | null | undefined; locale: string }) {
  if (change === null || change === undefined || !Number.isFinite(change)) {
    return <span className={styles.noDelta} aria-hidden="true">·</span>;
  }
  return <Delta change={change} locale={locale} />;
}

/** Lo calcula el dispositivo del cliente con sus tickets y cupones, y no sale de él: candado y «Solo en tu móvil». */
export function DeviceBadge({ lang }: { lang: Lang }) {
  return <span className={cx(styles.badge, styles.device)}><LockIcon /> {T[lang].phonePrivate}</span>;
}

/**
 * La «i» junto a un rótulo de unidades o de señales: explica qué cuenta cada
 * medida. Sale al pasar el ratón, al enfocarla con el teclado y al tocarla
 * en el móvil (otro toque, o tocar fuera, la cierra).
 */
export function Info({ kind, lang }: { kind: 'units' | 'signals'; lang: Lang }) {
  const t = T[lang];
  const { shown, bind, show, hide } = useTip();
  const title = kind === 'units' ? t.lab.stats.units : t.lab.stats.signals;
  const text = t.lab.about[kind];
  const handlers = bind({ title, rows: [], text });
  const button = useRef<HTMLButtonElement>(null);
  // Tocar fuera la cierra (Safari en iOS no da el foco a un botón al tocarlo, así que no llega onBlur).
  useEffect(() => {
    if (!shown) return;
    const away = (e: PointerEvent) => { if (!button.current?.contains(e.target as Node)) hide(); };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [shown, hide]);
  return (
    <>
      <button
        ref={button} type="button" className={styles.info} aria-label={`${title}: ${text}`}
        {...handlers}
        // Con el dedo, el puntero «sale» al levantarlo: solo se cierra al salir el ratón.
        onPointerUp={undefined}
        onPointerLeave={e => { if (e.pointerType === 'mouse') hide(); }}
        onPointerDown={e => {
          if (e.pointerType !== 'mouse' && shown) { e.preventDefault(); hide(); return; }
          show({ title, rows: [], text }, e.clientX, e.clientY);
        }}
        onClick={e => e.stopPropagation()}
      >
        <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
          <circle cx="8" cy="8" r="6.5" />
          <path d="M8 7.2v4" strokeLinecap="round" />
          <circle cx="8" cy="4.8" r="0.6" fill="currentColor" stroke="none" />
        </svg>
      </button>
      <Tip shown={shown} />
    </>
  );
}

/** Candado de lo que se queda en el dispositivo; tamaño y color, los del texto. */
export function LockIcon() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}

/** Tarjeta de la rejilla del mercado: título, una aclaración tenue al lado y, a la derecha, lo que haga falta. `span`: columnas de 12. */
export function Panel({ title, hint, extra, span, children, className }: {
  title: ReactNode; hint?: ReactNode; extra?: ReactNode; span: 4 | 5 | 6 | 7 | 12; children: ReactNode; className?: string;
}) {
  return (
    <section className={cx(styles.panelCard, styles[`col${span}`], className)}>
      <div className={styles.panelHead}>
        <h3>{title}</h3>
        {hint && <span>{hint}</span>}
        {extra && <span className={styles.panelExtra}>{extra}</span>}
      </div>
      {children}
    </section>
  );
}

/** El cuadrito de color de un sector. */
export function SectorDot({ category }: { category: Category }) {
  return <i className={styles.sectorDot} style={{ background: sectorColor(category) }} aria-hidden="true" />;
}

/** El pie de una tarjeta: una nota breve sobre lo que enseña. */
export function Note({ children }: { children: ReactNode }) {
  return <div className={styles.src}>{children}</div>;
}

/** Minigráfica de una fila (valores por tramo de tiempo), con un punto en el último. */
export function MiniSpark({ values, width = 84, height = 26, color = 'var(--accent)' }: { values: readonly number[]; width?: number; height?: number; color?: string }) {
  const max = Math.max(1, ...values);
  const target = values.map(v => v / max);
  const box = useRef<SVGSVGElement>(null);
  useMotion(target, target.join(' '), '', (from, to, p) => {
    const count = Math.max(from.length, to.length);
    const [a, b] = [resample(from, count), resample(to, count)];
    return b.map((v, i) => mix(a[i], v, wave(p, 0, 1)));
  }, shown => {
    if (!box.current) return;
    const n = shown.length;
    if (n < 2) { trim(box.current, 0); return; }
    const pts = shown.map((v, i): [number, number] => [2 + (i * (width - 6)) / (n - 1), height - 3 - v * (height - 6)]);
    set(child(box.current, 0, 'polyline'), {
      points: pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' '),
      fill: 'none', style: `stroke:${color}`, 'stroke-width': 1.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round',
    });
    set(child(box.current, 1, 'circle'), { cx: pts[n - 1][0].toFixed(1), cy: pts[n - 1][1].toFixed(1), r: 2.5, style: `fill:${color}` });
  });
  return <svg ref={box} className={styles.spark} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" />;
}
