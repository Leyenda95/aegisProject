// Piezas pequeñas que repiten todas las pestañas del laboratorio: la
// variación (o un punto si no hay con qué comparar), las etiquetas de
// confianza, el pie con la fuente y la minigráfica de una fila.
import { useEffect, useRef, type ReactNode } from 'react';
import type { Lang } from '../../api.ts';
import { useChain } from '../../app/ChainProvider.tsx';
import { NETWORK_ID } from '../../chainConfig.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import Delta from '../Delta.tsx';
import { Tip, useTip } from './Tip.tsx';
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
export type Trust = 'proven' | 'declared' | 'exact' | 'perSignal' | 'device';

/** Además, `device`: lo calcula el dispositivo del cliente con sus tickets y cupones, y no sale de él. */
export function Badge({ kind, lang }: { kind: Trust; lang: Lang }) {
  const t = T[lang];
  if (kind === 'device') return <span className={cx(styles.badge, styles.device)}><LockIcon /> {t.phonePrivate}</span>;
  const label = kind === 'proven' ? `✓ ${t.lab.proven}`
    : kind === 'declared' ? t.marketDeclared
      : kind === 'exact' ? t.lab.exact
        : t.lab.perSignal;
  return <span className={cx(styles.badge, styles[kind])}>{label}</span>;
}

/**
 * La «i» junto a un rótulo de unidades o de señales: explica qué cuenta cada
 * medida. Sale al pasar el ratón, al enfocarla con el teclado y al tocarla
 * en el móvil (otro toque, o tocar fuera, la cierra).
 */
export function Info({ kind, lang }: { kind: 'units' | 'signals'; lang: Lang }) {
  const t = T[lang];
  const { shown, bind, hide } = useTip();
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
        onPointerLeave={e => { if (e.pointerType === 'mouse') hide(); }}
        onPointerDown={e => {
          if (e.pointerType !== 'mouse' && shown) { e.preventDefault(); hide(); return; }
          handlers.onPointerDown(e);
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

/** Una dirección larga, abreviada por los dos extremos: 7d1981…4f0b. */
export function shortHex(hex: string): string {
  return hex.length > 12 ? `${hex.slice(0, 6)}…${hex.slice(-4)}` : hex;
}

/** La banda de la cadena: en directo, la red, el contrato y el último bloque. La comparten el laboratorio y el catálogo de ofertas. */
export function ChainBand({ lang }: { lang: Lang }) {
  const t = T[lang];
  const { contractAddress, live, recent } = useChain();
  const block = recent[0]?.height;
  return (
    <div className={styles.chain}>
      {live && <span className={styles.live}>{t.signalsLive}</span>}
      <span className={styles.mono}>{NETWORK_ID}</span>
      {contractAddress && <span className={styles.mono} title={contractAddress}>{shortHex(contractAddress)}</span>}
      {block !== undefined && <span className={styles.mono}>#{new Intl.NumberFormat(t.locale).format(block)}</span>}
    </div>
  );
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
