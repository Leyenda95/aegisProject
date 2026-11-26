import { useEffect, useRef, type ReactNode, type RefObject } from 'react';
import { createDust, type Dust, type Rgb } from './dust.ts';
import { rasterize } from './rasterize.ts';
import styles from './DustReveal.module.css';

/*
 * La tarjeta que se deshace en polvo dorado y deja ver lo que hay debajo
 * (el efecto del prototipo dusteffect: dust.js movido por main.js).
 *
 * En el prototipo una barra de tiempo mueve `progress` de 0 a 1; aquí lo
 * mueve el reloj de la vuelta de la diapositiva, desde `at`, a través de
 * flowAt (arranque suave y frenada larga, sin saltos de velocidad). Lo demás
 * es como allí: el resplandor y el halo se apagan mientras se deshace, al
 * llegar al final empieza a contar `after` (la nube que queda, las motas
 * que brillan).
 * Lo de debajo (el cupón) ya está en su sitio, tapado por la tarjeta: el
 * polvo se la come y lo deja al descubierto; solo recibe --p, lo que se ha
 * descubierto, para asentarse un poco (ver .coupon en Slide.module.css).
 *
 * Sin WebGL, la tarjeta de verdad se funde con su halo sobre el cupón,
 * como el billete del prototipo. Con movimiento reducido la deriva va más
 * despacio (0,7).
 */

/** Lo que el resplandor sale de la tarjeta, en px CSS (GLOW_PAD del prototipo). */
const GLOW_PAD = 110;
/*
 * El reloj del polvo, en segundos desde `at`. Su velocidad (lo que avanza
 * por segundo) es continua y sin codos en toda la vuelta:
 *   - sube de 0 a FLOW_SPEED con un smoothstep en FLOW_RISE s (arranque
 *     suave: al principio se sueltan muy pocos puntos, el avance va como u³);
 *   - se mantiene hasta FLOW_KNEE;
 *   - y frena como 1 / (1 + (x / FLOW_SPAN)²): empieza con pendiente cero
 *     (sin tirón) y tiene una cola larga, así que el polvo nunca se para de golpe.
 * progress es este reloj recortado a 1 (la tarjeta); las partículas siguen
 * con el reloj entero, así que al pasar por 1 no cambian de régimen.
 */
const FLOW_SPEED = 0.5;
const FLOW_RISE = 1.2;
const FLOW_KNEE = 2.2;
const FLOW_SPAN = 1.5;

/** Lo que ha avanzado el reloj del polvo a los `u` segundos (la integral de su velocidad). */
function flowAt(u: number): number {
  if (u <= 0) return 0;
  if (u < FLOW_RISE) return FLOW_SPEED * (u ** 3 / FLOW_RISE ** 2 - u ** 4 / (2 * FLOW_RISE ** 3));
  if (u < FLOW_KNEE) return FLOW_SPEED * (FLOW_RISE / 2 + u - FLOW_RISE);
  return FLOW_SPEED * (FLOW_KNEE - FLOW_RISE / 2 + FLOW_SPAN * Math.atan((u - FLOW_KNEE) / FLOW_SPAN));
}

/** El segundo en que el reloj llega a `v` (es creciente: basta con bisecar). */
function flowReaches(v: number): number {
  let lo = 0, hi = 60;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (flowAt(mid) < v) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** Cuándo llega la tarjeta a progress = 1: desde ahí corre `after`. */
const FLOW_END = flowReaches(1);
/** Segundos que el final sigue evolucionando (AFTER_MAX del prototipo; para entonces todo lo que depende de él ya está quieto). */
const AFTER_MAX = 6;

type Rgb255 = [number, number, number];

interface Palette {
  /** --slide-reward y --slide-reward-light, de 0 a 255. */
  reward: Rgb255;
  light: Rgb255;
  /** 1 sobre fondo oscuro, 0 sobre claro (ver uAdditive en dust.ts). */
  additive: number;
}

function smoothstep(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** Un color CSS (también los de los tokens) en rgb; el canvas lo normaliza. */
function rgbOf(css: string, fallback: Rgb255): Rgb255 {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx || !css.trim()) return fallback;
  ctx.fillStyle = '#000';
  ctx.fillStyle = css.trim();
  const v = String(ctx.fillStyle);
  if (v.startsWith('#') && v.length === 7) {
    return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
  }
  const m = /rgba?\(([^)]+)\)/.exec(v);
  if (!m) return fallback;
  const [r, g, b] = m[1].split(',').map(Number);
  return [r, g, b];
}

const mix = (a: Rgb255, b: Rgb255, t: number): Rgb255 => [0, 1, 2].map(i => a[i] + (b[i] - a[i]) * t) as Rgb255;
const rgba = (c: Rgb255, a: number) => `rgba(${c.map(Math.round).join(',')},${a})`;
const unit = (c: Rgb255): Rgb => [c[0] / 255, c[1] / 255, c[2] / 255];

/** Los dorados de la recompensa y si el fondo de la diapositiva es claro, leídos de los tokens. */
function palette(el: HTMLElement): Palette {
  const cs = getComputedStyle(el);
  // Si faltara un token, el oro del prototipo.
  const reward = rgbOf(cs.getPropertyValue('--slide-reward'), [240, 184, 82]);
  const light = rgbOf(cs.getPropertyValue('--slide-reward-light'), [255, 212, 122]);
  const bg = rgbOf(cs.getPropertyValue('--l-bg'), [255, 255, 255]);
  const lum = (0.2126 * bg[0] + 0.7152 * bg[1] + 0.0722 * bg[2]) / 255;
  return { reward, light, additive: 1 - smoothstep(0.25, 0.6, lum) };
}

/** Resplandor ceñido a la silueta, a media resolución: es todo desenfoque (makeGlow del prototipo). */
function makeGlow(ticket: HTMLCanvasElement, w: number, h: number, p: Palette): HTMLCanvasElement {
  const s = 0.5, far = 10000;
  const c = document.createElement('canvas');
  c.width = Math.ceil((w + GLOW_PAD * 2) * s);
  c.height = Math.ceil((h + GLOW_PAD * 2) * s);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  // Se dibuja fuera del lienzo para que aquí solo caiga su sombra.
  ctx.shadowOffsetX = far;
  const layers: [number, string][] = [[70, rgba(p.reward, 0.4)], [20, rgba(mix(p.reward, p.light, 0.5), 0.45)]];
  for (const [blur, color] of layers) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur * s;
    ctx.drawImage(ticket, GLOW_PAD * s - far, GLOW_PAD * s, w * s, h * s);
  }
  return c;
}

/** Halo elíptico ancho (drawHalo del prototipo). */
function drawHalo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, p: Palette) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(1, (h / w) * 1.35);
  const r = w * 0.82;
  const halo = ctx.createRadialGradient(0, 0, w * 0.12, 0, 0, r);
  halo.addColorStop(0, rgba(p.reward, 0.34));
  halo.addColorStop(0.45, rgba(p.reward, 0.15));
  halo.addColorStop(0.75, rgba(p.reward, 0.045));
  halo.addColorStop(1, rgba(p.reward, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
}

interface Box { left: number; top: number; w: number; h: number }

/** La caja visible de la primera capa que corta lo que se sale (el scroll de la diapositiva) o la ventana. */
function clipBox(from: Element | null): Box {
  for (let n = from; n; n = n.parentElement) {
    if (getComputedStyle(n).overflowY !== 'visible') {
      const r = n.getBoundingClientRect();
      return { left: r.left + n.clientLeft, top: r.top + n.clientTop, w: n.clientWidth, h: n.clientHeight };
    }
  }
  return { left: 0, top: 0, w: window.innerWidth, h: window.innerHeight };
}

interface Run {
  stageEl: HTMLCanvasElement;
  dustEl: HTMLCanvasElement;
  cardEl: HTMLElement;
  revealEl: HTMLElement;
  at: number;
  lead: number;
}

/** Pone en marcha el efecto de una vuelta; devuelve cómo pararlo y limpiarlo todo. */
function run({ stageEl, dustEl, cardEl, revealEl, at, lead }: Run): () => void {
  const t0 = performance.now();
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const stage = stageEl.getContext('2d');
  let colors: Palette | null = null;
  let dust: Dust | null = null;
  let ticket: HTMLCanvasElement | null = null;
  let glow: HTMLCanvasElement | null = null;
  let box: Box = { left: 0, top: 0, w: 0, h: 0 };
  let dpr = 1;

  let frame = 0;
  let pending = 0;

  function layout() {
    if (!colors) return;
    box = clipBox(stageEl.parentElement);
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const c of [stageEl, dustEl]) {
      c.style.left = `${box.left}px`;
      c.style.top = `${box.top}px`;
      c.style.width = `${box.w}px`;
      c.style.height = `${box.h}px`;
    }
    stageEl.width = Math.round(box.w * dpr);
    stageEl.height = Math.round(box.h * dpr);
    try {
      ticket = rasterize(cardEl, dpr);
      glow = makeGlow(ticket, ticket.width / dpr, ticket.height / dpr, colors);
    } catch (err) {
      console.warn('Card raster unavailable:', err);
      ticket = glow = null;
    }
    if (dust && ticket && glow) {
      try {
        dust.resize({ w: box.w, h: box.h, dpr, ticket, glow, glowPad: GLOW_PAD });
      } catch (err) {
        console.warn('Dissolve effect unavailable:', err);
        dust.destroy();
        dust = null;
      }
    }
    if (!dust) dustEl.style.visibility = 'hidden';
    // Con WebGL la tarjeta de verdad se esconde y la pinta el lienzo; sin él, se funde ella (ver render).
    cardEl.style.opacity = dust ? '0' : '';
    render(performance.now());
  }

  function render(now: number) {
    if (!colors) return;
    const elapsed = now - t0;
    const glowIn = smoothstep(at - lead, at, elapsed);
    // Todo sale del reloj, sin estado: la velocidad no depende de los fotogramas.
    const u = (elapsed - at) / 1000;
    const flow = flowAt(u);
    const shown = Math.min(1, flow);
    const after = Math.min(AFTER_MAX, Math.max(0, u - FLOW_END));
    const light = 1 - smoothstep(0.06, 0.86, shown);
    // Lo que va quedando al descubierto: la tarjeta se ha ido del todo en
    // progress = .56 (el último release); sin WebGL, lo que se ha fundido.
    const uncovered = dust ? Math.min(1, shown / 0.56) : 1 - light;
    revealEl.style.setProperty('--p', uncovered.toFixed(4));

    // Ajustado a píxeles del dispositivo, para que la textura caiga 1:1 y se vea nítida
    const snap = (v: number) => Math.round(v * dpr) / dpr;
    const cr = cardEl.getBoundingClientRect();
    const x = snap(cr.left - box.left), y = snap(cr.top - box.top);
    const w = ticket ? ticket.width / dpr : cr.width, h = ticket ? ticket.height / dpr : cr.height;

    stageEl.style.opacity = String(light);
    // Sin WebGL: la tarjeta solo se funde con su halo, sobre el cupón que ya está debajo
    if (!dust) cardEl.style.opacity = String(light);
    if (stage && light > 0) {
      // El halo (y sin WebGL, también el resplandor) va detrás de la tarjeta y del cupón.
      stage.setTransform(1, 0, 0, 1, 0, 0);
      stage.clearRect(0, 0, stageEl.width, stageEl.height);
      stage.setTransform(dpr, 0, 0, dpr, 0, 0);
      stage.globalAlpha = glowIn;
      drawHalo(stage, x, y, w, h, colors);
      if (!dust && glow) stage.drawImage(glow, x - GLOW_PAD, y - GLOW_PAD, w + GLOW_PAD * 2, h + GLOW_PAD * 2);
      stage.globalAlpha = 1;
    }
    // Movimiento reducido: deriva más lenta
    dust?.render({ progress: shown, flow, after, time: (now / 1000) * (calm.matches ? 0.7 : 1), glowIn, x, y });
  }

  function tick(now: number) {
    render(now);
    // Mientras dure la vuelta el polvo siempre se mueve: sin pausa hasta desmontar.
    frame = requestAnimationFrame(tick);
  }

  function onResize() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(layout);
  }

  // La tarjeta pasa al lienzo `lead` ms antes de deshacerse, para encender su resplandor.
  const timer = window.setTimeout(() => {
    colors = palette(cardEl);
    dust = createDust(dustEl, { gold: unit(colors.reward), goldLight: unit(mix(colors.reward, colors.light, 0.5)), additive: colors.additive });
    stageEl.style.visibility = 'visible';
    dustEl.style.visibility = 'visible';
    layout();
    window.addEventListener('resize', onResize);
    frame = requestAnimationFrame(tick);
  }, Math.max(0, at - lead));

  return () => {
    window.clearTimeout(timer);
    cancelAnimationFrame(frame);
    cancelAnimationFrame(pending);
    window.removeEventListener('resize', onResize);
    dust?.destroy();
    dust = null;
    cardEl.style.opacity = '';
    revealEl.style.removeProperty('--p');
  };
}

interface Props {
  /** La tarjeta y lo que hay debajo, ya en su sitio (lo de debajo, tapado por la tarjeta). */
  children: ReactNode;
  /** Lo que se deshace. */
  card: RefObject<HTMLElement | null>;
  /** Lo que queda al descubierto: recibe --p, de 0 a 1, lo que se ha descubierto. */
  reveal: RefObject<HTMLElement | null>;
  /** Cuándo empieza a deshacerse, en ms desde que se monta. */
  at: number;
  /** Cuánto antes se enciende el resplandor, en ms. */
  lead: number;
}

/**
 * Los dos lienzos del efecto alrededor de su contenido: el halo detrás (no
 * tiñe el cupón que se descubre) y la tarjeta con su polvo delante (el polvo
 * flota por delante del cupón, como en el prototipo por delante del mensaje).
 */
export default function DustReveal({ children, card, reveal, at, lead }: Props) {
  const stageRef = useRef<HTMLCanvasElement>(null);
  const dustRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const stageEl = stageRef.current, dustEl = dustRef.current;
    const cardEl = card.current, revealEl = reveal.current;
    if (!stageEl || !dustEl || !cardEl || !revealEl) return;
    return run({ stageEl, dustEl, cardEl, revealEl, at, lead });
  }, [card, reveal, at, lead]);
  return (
    <>
      <canvas ref={stageRef} className={styles.layer} aria-hidden="true" />
      {children}
      <canvas ref={dustRef} className={styles.layer} aria-hidden="true" />
    </>
  );
}
