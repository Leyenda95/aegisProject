import { useLayoutEffect, useRef } from 'react';

/** Lo que tarda una gráfica en pasar de unos datos a otros; en el CSS, lo mismo. */
export const MOTION_MS = 950;
// Lo más que avanza el reloj en un fotograma: tras un parón el paso sigue por donde iba, sin saltar.
const MAX_STEP = 40;

// Un solo reloj para todo lo que se mueve: las gráficas van a la vez.
type Tick = (now: number, dt: number) => void;
const running = new Set<Tick>();
let raf = 0;
let last = 0;
let clock = 0;

function loop(time: number) {
  const dt = Math.min(Math.max(0, time - last), MAX_STEP);
  last = time;
  clock += dt;
  for (const tick of [...running]) tick(clock, dt);
  raf = running.size > 0 ? requestAnimationFrame(loop) : 0;
}

function follow(tick: Tick): () => void {
  running.add(tick);
  if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  return () => { running.delete(tick); };
}

// Cuánto se arrastra la velocidad que llevaba un paso interrumpido: al principio entera, y se apaga.
const coast = (t: number) => t * (1 - t / MOTION_MS) ** 2;

/**
 * `a` más lo que le separa de `b`, `k` veces, cifra a cifra. Si no tienen la
 * misma forma (otra longitud, otro texto), se queda `a`.
 */
export function carry<T>(a: T, b: T, k: number): T {
  if (typeof a === 'number') {
    const v = typeof b === 'number' ? a + (a - b) * k : a;
    return (Number.isFinite(v) ? v : a) as T;
  }
  if (Array.isArray(a)) return (Array.isArray(b) && b.length === a.length ? a.map((v, i) => carry(v, b[i], k)) : a) as T;
  if (a === null || typeof a !== 'object' || b === null || typeof b !== 'object') return a;
  const out: Record<string, unknown> = {};
  for (const [name, v] of Object.entries(a)) {
    const w = (b as Record<string, unknown>)[name];
    if (typeof v === 'string' && v !== w) return a;
    out[name] = carry(v, w, k);
  }
  return out as T;
}

type State<T> = {
  key: string; jump: string;
  /** Lo que se ve, y lo que se veía un fotograma antes (`dt` ms): de ahí sale la velocidad. */
  shown: T; before: T | null; dt: number;
  run: { from: T; ghost: T | null; ghostDt: number; to: T; start: number } | null;
  stop: (() => void) | null;
};

/**
 * Lleva lo que se ve hasta `target` cuando cambia `key` (el contenido de
 * `target`, en texto) y lo pinta con `paint`, fuera de React: un cambio de
 * periodo no vuelve a renderizar la gráfica en cada fotograma. `between` da el
 * dibujo intermedio, con `p` de 0 a 1 sin suavizar; tiene que sumar y escalar
 * las cifras de `from` sin decidir nada por su valor, porque un cambio a medio
 * camino sigue desde lo que se ve y con la velocidad que llevaba (carry). Si
 * cambia `jump` (otra anchura, otro idioma) o `moves` es false va directo;
 * sin `inertia` un cambio a medio camino no arrastra la velocidad. `paint` se
 * llama también tras cada render, y sabe si el dibujo está de paso (`moving`). Por decisión del autor se mueve igual con
 * prefers-reduced-motion: es un movimiento corto y dentro de la gráfica.
 * Mientras `seen` sea false no se pinta hasta el final: nadie lo ve.
 */
export function useMotion<T>(
  target: T, key: string, jump: string, between: (from: T, to: T, p: number) => T, paint: (frame: T, moving: boolean) => void,
  { moves = true, inertia = true, seen }: { moves?: boolean; inertia?: boolean; seen?: { readonly current: boolean } } = {},
): void {
  const state = useRef<State<T>>(null);
  state.current ??= { key, jump, shown: target, before: null, dt: 0, run: null, stop: null };
  const s = state.current;
  const latest = useRef({ between, paint });
  const tick = useRef<Tick>(null);
  tick.current ??= (now, dt) => {
    const r = s.run;
    if (!r) return;
    const t = now - r.start;
    if (t >= MOTION_MS) {
      s.shown = r.to; s.before = null; s.run = null;
      s.stop?.(); s.stop = null;
    } else if (seen?.current === false) {
      s.before = null;
      return;
    } else if (dt > 0) {
      const p = t / MOTION_MS;
      const frame = latest.current.between(r.from, r.to, p);
      s.before = s.shown; s.dt = dt;
      s.shown = r.ghost ? carry(frame, latest.current.between(r.ghost, r.to, p), coast(t) / r.ghostDt) : frame;
    }
    latest.current.paint(s.shown, s.run !== null);
  };

  useLayoutEffect(() => {
    latest.current = { between, paint };
    if (s.jump !== jump || (s.key !== key && !moves)) {
      s.shown = target; s.before = null; s.run = null;
      s.stop?.(); s.stop = null;
    } else if (s.key !== key) {
      const ghost = inertia && s.before && s.dt > 0 ? s.before : null;
      s.run = { from: s.shown, ghost, ghostDt: s.dt, to: target, start: clock };
      s.shown = between(s.shown, target, 0);
      s.before = ghost && between(ghost, target, 0);
    }
    s.key = key; s.jump = jump;
    // También al volver a montarse (StrictMode) con un paso a medias.
    if (s.run && !s.stop) s.stop = follow(tick.current!);
    paint(s.shown, s.run !== null);
  });
  useLayoutEffect(() => () => { s.stop?.(); s.stop = null; }, [s]);
}
