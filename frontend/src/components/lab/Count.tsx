// Las cifras del laboratorio que cambian con el periodo: cuentan desde la que
// se ve hasta la nueva, al paso de las gráficas (hooks/useMotion.ts) y sin
// volver a renderizar la tabla en cada fotograma.
import { useLayoutEffect, useRef, useState } from 'react';
import { cx } from '../../cx.ts';
import { useMotion } from '../../hooks/useMotion.ts';
import { mix, wave } from '../../marketCharts.ts';
import delta from '../Delta.module.css';
import { child, trim, write } from './svgPaint.ts';
import styles from './Lab.module.css';

/** Si `value` acaba de cambiar: true solo en el render en que cambia. */
export function useChanged(value: string): boolean {
  const last = useRef(value);
  useLayoutEffect(() => { last.current = value; });
  return last.current !== value;
}

/** Una cifra como se ve; `n` null es que no hay (un punto). */
type Shown = { n: number | null; alpha: number };
// La parte del paso en que se apaga lo que había; lo nuevo tarda lo mismo en encenderse.
const FADE = 0.35;

function between(from: Shown, to: Shown, p: number): Shown {
  if (from.n !== null && to.n !== null) {
    const q = wave(p, 0, 1);
    return { n: mix(from.n, to.n, q), alpha: mix(from.alpha, 1, q) };
  }
  // Aparece o desaparece: un fundido corto, sin contar desde cero.
  return p < FADE ? { n: from.n, alpha: from.alpha * (1 - p / FADE) } : { n: to.n, alpha: Math.min(1, (p - FADE) / FADE) };
}

const fade = (el: HTMLElement, alpha: number) => {
  const opacity = alpha < 1 ? String(Math.max(0, alpha)) : '';
  if (el.style.opacity !== opacity) el.style.opacity = opacity;
};

/**
 * Una cifra con el formato de siempre. Con `moves` (el periodo acaba de
 * cambiar) cuenta desde la que se ve; si no (llega una señal, otro idioma),
 * cambia sin más. La que se monta en pleno cambio entra con un fundido.
 */
export function Count({ value, format, moves, blank = '·' }: {
  value: number | null; format: (value: number) => string; moves: boolean; blank?: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [fresh] = useState(moves);
  useMotion<Shown>({ n: value, alpha: 1 }, String(value), '', between, f => {
    if (!box.current) return;
    // Hacia un entero se cuenta en enteros: sin decimales que no hay en ninguno de los dos extremos.
    write(box.current, f.n === null ? blank : format(value !== null && Number.isInteger(value) ? Math.round(f.n) : f.n));
    fade(box.current, f.alpha);
  }, { moves, inertia: false });
  return <span ref={box} className={fresh ? styles.countIn : undefined} />;
}

/** La variación frente al periodo anterior (como Change, en parts.tsx), que cuenta igual que Count. */
export function CountChange({ change, locale, moves }: { change: number | null | undefined; locale: string; moves: boolean }) {
  const box = useRef<HTMLSpanElement>(null);
  const [fresh] = useState(moves);
  const value = change === null || change === undefined || !Number.isFinite(change) ? null : change;
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  useMotion<Shown>({ n: value, alpha: 1 }, String(value), '', between, f => {
    if (!box.current) return;
    const el = child(box.current, 0, 'span');
    if (f.n === null) {
      el.className = cx(styles.noDelta, fresh && styles.countIn);
      el.setAttribute('aria-hidden', 'true');
      write(el, '·');
    } else {
      // Lo mismo que pinta Delta: la flecha, el signo para lectores de pantalla y la cifra.
      const up = f.n >= 0.005;
      const down = f.n <= -0.005;
      el.className = cx(delta.delta, fresh && styles.countIn);
      el.removeAttribute('aria-hidden');
      const glyph = child(el, 0, 'span');
      glyph.className = cx(delta.glyph, up && delta.up, down && delta.down);
      glyph.setAttribute('aria-hidden', 'true');
      write(glyph, up ? '▲' : down ? '▼' : '=');
      const sign = child(el, 1, 'span');
      sign.className = delta.srOnly;
      write(sign, up ? '+' : down ? '−' : '');
      write(child(el, 2, 'span'), percent.format(Math.abs(f.n)));
      trim(el, 3);
    }
    fade(el, f.alpha);
  }, { moves, inertia: false });
  return <span ref={box} style={{ display: 'contents' }} />;
}
