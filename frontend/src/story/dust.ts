/**
 * La tarjeta que se deshace en polvo de oro (diapositiva del cambio de
 * paradigma): la parte pura, sin DOM ni canvas, para poder probarla.
 *
 * El progreso p va de 0 a 1 a lo largo de toda la animación. La tarjeta se
 * deshace de derecha a izquierda: cada punto (x, y), en coordenadas de la
 * tarjeta entre 0 y 1, tiene su umbral t0 = 1 - x + ruido(y) * EDGE_NOISE, y
 * se deshace cuando el barrido lo alcanza. Como el ruido solo depende de y,
 * en cada fila lo que queda es lo que está a la izquierda de un frente: la
 * misma máscara recorta la tarjeta y suelta las partículas.
 */

/** Cuánto se tuerce el frente por el ruido (en anchos de tarjeta). */
export const EDGE_NOISE = 0.15;
/** La parte del progreso que dura el barrido; el resto es para que el polvo se apague. */
export const SWEEP = 0.6;
/** Lo que vive una partícula, entre un mínimo y un máximo (en progreso). */
export const LIFE_MIN = 0.22;
export const LIFE_MAX = 0.4;
/** Lo que dura toda la animación. */
export const DUST_MS = 2200;
/** Cuántas partículas como mucho, para no bloquear el hilo. */
export const MAX_PARTICLES = 9000;

const clamp01 = (v: number) => Math.min(Math.max(v, 0), 1);

/** Un número entre 0 y 1 fijo para cada n (el mismo desorden siempre). */
export function hash(n: number): number {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Ruido suave de una dimensión, de -1 a 1, en varias escalas: el borde orgánico. */
export function edgeNoise(y: number, seed = 0): number {
  const octaves: [number, number][] = [[3, 0.55], [8, 0.3], [21, 0.15]];
  let sum = 0;
  for (const [k, [freq, amp]] of octaves.entries()) {
    const v = y * freq;
    const i = Math.floor(v);
    const base = seed * 101 + k * 1009;
    const a = hash(base + i);
    const b = hash(base + i + 1);
    sum += (a + (b - a) * smooth(v - i)) * amp;
  }
  return sum * 2 - 1;
}

/** El umbral de un punto de la tarjeta: cuándo lo alcanza el barrido. */
export function threshold(x: number, y: number, seed = 0): number {
  return 1 - x + edgeNoise(y, seed) * EDGE_NOISE;
}

/** Hasta dónde ha llegado el barrido con el progreso p (cubre todos los umbrales). */
export function sweep(p: number): number {
  return -EDGE_NOISE + (1 + 2 * EDGE_NOISE) * clamp01(p / SWEEP);
}

/** Si el punto ya se ha deshecho. */
export function dissolved(x: number, y: number, p: number, seed = 0): boolean {
  return sweep(p) >= threshold(x, y, seed);
}

/** Dónde está el frente en la fila y: a su izquierda, lo que queda de la tarjeta. */
export function frontX(y: number, p: number, seed = 0): number {
  return 1 - sweep(p) + edgeNoise(y, seed) * EDGE_NOISE;
}

/** El progreso en que el barrido alcanza un umbral (la inversa de sweep). */
export function releaseAt(t0: number): number {
  return (SWEEP * (t0 + EDGE_NOISE)) / (1 + 2 * EDGE_NOISE);
}

/** Una partícula de polvo: de dónde sale (px de la tarjeta), cuándo y cuánto vive. */
export type Particle = { x: number; y: number; release: number; life: number; seed: number; tone: number };

/** Lo que se pinta de una partícula en un instante. */
export type ParticleFrame = { x: number; y: number; alpha: number; age: number };

/** Si el punto (px) cae dentro de un rectángulo de esquinas redondeadas. */
export function insideRounded(x: number, y: number, w: number, h: number, r: number): boolean {
  if (x < 0 || y < 0 || x > w || y > h) return false;
  const cx = Math.min(Math.max(x, r), w - r);
  const cy = Math.min(Math.max(y, r), h - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

/**
 * Las partículas de una tarjeta de w × h px con esquinas de radio r: una cada
 * pocos px (más separadas si la tarjeta es grande), con un poco de desorden
 * para que no se vea la rejilla, y nunca más de max.
 */
export function sampleCard(w: number, h: number, r: number, seed = 0, max = MAX_PARTICLES): Particle[] {
  if (w <= 0 || h <= 0) return [];
  const step = Math.max(2.5, Math.sqrt((w * h) / max) * 1.02);
  const out: Particle[] = [];
  let n = 0;
  for (let y = step / 2; y < h; y += step) {
    for (let x = step / 2; x < w; x += step) {
      n++;
      const px = x + (hash(n * 3 + seed) - 0.5) * step;
      const py = y + (hash(n * 3 + 1 + seed) - 0.5) * step;
      if (!insideRounded(px, py, w, h, r)) continue;
      const k = hash(n * 7 + 5 + seed);
      out.push({
        x: px,
        y: py,
        release: releaseAt(threshold(px / w, py / h, seed)),
        life: LIFE_MIN + (LIFE_MAX - LIFE_MIN) * hash(n * 5 + 2 + seed),
        seed: k,
        tone: hash(n * 11 + 3 + seed),
      });
      if (out.length >= max) return out;
    }
  }
  return out;
}

/** Hasta dónde llega el viento, en px: hacia la derecha y hacia arriba. */
const WIND_X = 110;
const WIND_Y = 95;
/** La turbulencia, en px. */
const SWIRL = 9;

/**
 * Dónde está una partícula con el progreso p, en px de la tarjeta, o null si
 * aún no ha salido o ya se ha apagado. Arranca despacio y el viento la
 * acelera hacia arriba a la derecha, con un vaivén barato; se apaga al final.
 */
export function particleAt(part: Particle, p: number): ParticleFrame | null {
  const age = (p - part.release) / part.life;
  if (age < 0 || age >= 1) return null;
  const push = age ** 1.6;
  const reach = 0.45 + 0.55 * part.seed;
  const phase = part.seed * Math.PI * 2;
  const swirl = SWIRL * age;
  return {
    x: part.x + WIND_X * reach * push + Math.sin(age * 7 + phase) * swirl,
    y: part.y - WIND_Y * (1.1 - reach * 0.4) * push + Math.cos(age * 9 + phase) * swirl * 0.6,
    alpha: (1 - age) ** 1.4,
    age,
  };
}
