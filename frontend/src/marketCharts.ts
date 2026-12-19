// Lógica pura de las gráficas del mercado (components/lab/charts.tsx): los
// ejes, el acumulado y el reparto de los puntos. Sin React.
import type { Category } from './api.ts';

/** Los sectores en el orden en que se apilan, siempre el mismo: el color es del sector, no de su puesto. */
export const SECTOR_ORDER: readonly Category[] = ['food', 'fashion', 'electronics', 'sports', 'home', 'other'];

/** Color de datos de un sector (tokens --sector-* de index.css). */
export const sectorColor = (category: Category) => `var(--sector-${category})`;

/**
 * Un eje que empieza en cero y acaba donde acaban los datos: marcas redondas y
 * enteras, como mucho cinco, y ninguna por encima del máximo, para que la
 * gráfica no reserve sitio a cifras que nadie alcanza.
 */
export function axisScale(max: number): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: 1, ticks: [0, 1] };
  const base = 10 ** Math.floor(Math.log10(max / 5));
  const step = [1, 2, 2.5, 5, 10, 20, 25].map(n => n * base).find(s => max / s <= 4.4 && Number.isInteger(s)) ?? 1;
  const count = Math.floor(max / step + 1e-9);
  return { top: max * 1.02, ticks: Array.from({ length: count + 1 }, (_, i) => i * step) };
}

/** Qué puntos llevan etiqueta: uno de cada tantos, contando desde el último, para que el más reciente la lleve siempre. */
export function labelled(count: number, width: number, space: number): number[] {
  const every = Math.ceil(count / Math.max(1, Math.floor(width / space)));
  return Array.from({ length: count }, (_, i) => i).filter(i => (count - 1 - i) % every === 0);
}

/** Lo sumado desde el principio hasta cada punto. */
export function cumulative(values: readonly number[]): number[] {
  let total = 0;
  return values.map(v => (total += v));
}

/** Marcas de un eje logarítmico: 1, 2 y 5 por cada potencia de 10, entre `low` y `top`. */
export function logTicks(top: number, low = 1): number[] {
  const out: number[] = [];
  for (let p = 1; p <= top; p *= 10) for (const n of [1, 2, 5]) if (n * p <= top && n * p >= low) out.push(n * p);
  return out;
}

/** Eje logarítmico ceñido a los datos: desde la marca que queda justo debajo del menor hasta algo más que el mayor. */
export function logScale(values: readonly number[]): { low: number; top: number; ticks: number[] } {
  const min = Math.max(1, values.reduce((a, b) => Math.min(a, b), Infinity));
  const max = values.reduce((a, b) => Math.max(a, b), 2);
  const low = Number.isFinite(min) ? logTicks(min).at(-1)! : 1;
  const top = Math.max(max, low * 2) * 1.12;
  return { low, top, ticks: logTicks(top, low) };
}

// --- La entrada (hooks/useEntrance.ts) ---

/** Cuánto espera para aparecer la pieza que está en `at` (0 la primera, 1 la última); `spread`, lo que espera la última. */
export const enterDelay = (at: number, spread: number) => `${Math.round(Math.min(1, Math.max(0, at)) * spread)}ms`;

/** Lo que espera la última barra, y el último punto o celda (tardan menos en aparecer). */
export const BARS_SPREAD = 350;
export const CELLS_SPREAD = 700;

// --- El paso de unos datos a otros (hooks/useMotion.ts) ---

/** Sale y llega despacio. */
const ease = (p: number) => p * p * (3 - 2 * p);

/** Cuánto va de `p` entre `a` y `b`, de 0 a 1. */
const part = (p: number, a: number, b: number) => Math.min(1, Math.max(0, (p - a) / (b - a)));

export const mix = (a: number, b: number, p: number) => a + (b - a) * p;

/** El avance de la pieza `i` de `n`: las de la izquierda salen antes. */
export function wave(p: number, i: number, n: number): number {
  return ease(Math.min(1, Math.max(0, p * 1.4 - 0.4 * (i / Math.max(1, n)))));
}

/**
 * Empareja `from` piezas con `to`: tantas parejas como la lista más larga, y
 * las que sobran comparten pareja (así 28 barras se juntan en 13 y al revés).
 * `firstFrom` y `firstTo` marcan las que no repiten pareja en cada lado.
 */
export function pairUp(from: number, to: number): { a: number; b: number; firstFrom: boolean; firstTo: boolean }[] {
  if (from === 0 || to === 0) return [];
  const n = Math.max(from, to);
  return Array.from({ length: n }, (_, k) => {
    const a = Math.floor((k * from) / n);
    const b = Math.floor((k * to) / n);
    return { a, b, firstFrom: k === 0 || Math.floor(((k - 1) * from) / n) !== a, firstTo: k === 0 || Math.floor(((k - 1) * to) / n) !== b };
  });
}

/** Una etiqueta de un eje: dónde va (una cifra o un punto del eje de fechas) y cuánto se ve. */
export type AxisMark = { id: string; text: string; at: number; alpha: number };

/** Las etiquetas de un eje de fechas; `id` distingue dos con el mismo texto (el primer y el último día de un año). */
export function dateMarks(shown: readonly { text: string; at: number }[]): AxisMark[] {
  return shown.map((m, i) => ({ ...m, id: shown.findIndex(o => o.text === m.text) === i ? m.text : `${m.text}#${i}`, alpha: 1 }));
}

/** El paso de unas etiquetas a otras: las que se quedan viajan, las que sobran se apagan y luego salen las nuevas. */
export function betweenMarks(from: readonly AxisMark[], to: readonly AxisMark[], p: number): AxisMark[] {
  const q = wave(p, 0, 1);
  const gone = from.filter(f => !to.some(t => t.id === f.id)).map(f => ({ ...f, alpha: f.alpha * (1 - part(p, 0, 0.45)) })).filter(m => m.alpha > 0);
  return [...gone, ...to.map(t => {
    const f = from.find(x => x.id === t.id);
    return f ? { ...t, at: mix(f.at, t.at, q), alpha: mix(f.alpha, 1, q) } : { ...t, alpha: part(p, 0.35, 0.8) };
  })];
}

/** La misma curva con `count` puntos, repartidos por igual. */
export function resample(values: readonly number[], count: number): number[] {
  if (values.length === 0) return Array(count).fill(0);
  return Array.from({ length: count }, (_, i) => {
    const at = count > 1 ? (i / (count - 1)) * (values.length - 1) : 0;
    const k = Math.floor(at);
    return mix(values[k], values[Math.min(values.length - 1, k + 1)], at - k);
  });
}

/**
 * Cuánto se aparta de su fecha el punto de una subcategoría, en partes del
 * hueco de un día (de -0,36 a 0,36). Es fijo para cada una, así que sus
 * puntos guardan siempre la misma distancia y no se tapan con los demás.
 */
export function dotOffset(index: number): number {
  return ((index * 0.618) % 1 - 0.5) * 0.72;
}

/** El valor por debajo del cual queda esa parte (de 0 a 1) de la lista; 0 si está vacía. */
export function percentile(values: readonly number[], part: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * part))] ?? 0;
}

/** Los cortes de una barra apilada, de 0 a 1 desde la base, sin los tramos vacíos. */
export function stackStops(parts: readonly { value: number; color: string }[]): { color: string; from: number; to: number }[] {
  const shown = parts.filter(p => p.value > 0);
  const total = shown.reduce((s, p) => s + p.value, 0);
  let sum = 0;
  return shown.map(p => {
    const from = sum / total;
    sum += p.value;
    return { color: p.color, from, to: sum / total };
  });
}
