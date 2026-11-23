import { useEffect, useRef, type RefObject } from 'react';
import { DUST_MS, SWEEP, frontX, particleAt, sampleCard, type Particle } from './dust.ts';
import styles from './Slide.module.css';

/** El radio de las esquinas de la tarjeta (el mismo que en el CSS). */
const RADIUS = 18;
/** Cada cuántos px se calcula el frente al recortar la tarjeta. */
const FRONT_STEP = 4;
/** Los niveles de opacidad con que se agrupan las partículas para pintarlas de pocas veces. */
const ALPHA_LEVELS = 6;
/** Hasta qué edad sale una partícula casi blanca, como una brasa. */
const HOT_AGE = 0.12;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Un token de color de CSS, leído donde se pinta (sirve en claro y en oscuro). */
const token = (el: Element, name: string) => getComputedStyle(el).getPropertyValue(name).trim();

/** El polígono que deja a la vista lo que queda de la tarjeta: a la izquierda del frente. */
function clipPolygon(w: number, h: number, p: number, seed: number): string {
  const pad = 80;
  const pts: string[] = [`${-pad}px ${-pad}px`];
  for (let y = 0; y <= h; y += FRONT_STEP) {
    const x = frontX(y / h, p, seed) * w;
    if (y === 0) pts.push(`${x.toFixed(1)}px ${-pad}px`);
    pts.push(`${x.toFixed(1)}px ${y}px`);
  }
  const last = frontX(1, p, seed) * w;
  pts.push(`${last.toFixed(1)}px ${h}px`, `${last.toFixed(1)}px ${h + pad}px`, `${-pad}px ${h + pad}px`);
  return `polygon(${pts.join(', ')})`;
}

/**
 * La tarjeta de la oferta se deshace en polvo de oro y deja a la vista el
 * cupón que tiene debajo. Arranca a los startMs de montarse (la línea de
 * tiempo de la diapositiva va en el CSS y empieza también al montarse), dura
 * DUST_MS y se para sola. La tarjeta de verdad se recorta con el mismo frente
 * con que salen las partículas; el canvas pinta encima el borde encendido y
 * el polvo. Con movimiento reducido no hace nada: el CSS funde la tarjeta.
 */
export default function DustReveal({ cardRef, startMs, seed }: {
  cardRef: RefObject<HTMLDivElement | null>;
  startMs: number;
  seed: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card || reducedMotion()) return;
    let frame = 0;

    const start = () => {
      const ctx = canvas.getContext('2d');
      const box = canvas.getBoundingClientRect();
      const rect = card.getBoundingClientRect();
      // El transform del flotar mueve las dos cosas a la vez: el desfase es fijo.
      const ox = rect.left - box.left;
      const oy = rect.top - box.top;
      const w = card.offsetWidth;
      const h = card.offsetHeight;
      if (!ctx || w === 0 || h === 0) {
        card.style.visibility = 'hidden';
        return;
      }
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(box.width * dpr);
      canvas.height = Math.round(box.height * dpr);
      ctx.scale(dpr, dpr);

      const gold = token(canvas, '--slide-reward');
      const light = token(canvas, '--slide-reward-light');
      const white = token(canvas, '--deck-white');
      // Un tercio de las partículas en oro claro, el resto en oro.
      const tones = [gold, light];
      const parts: Particle[] = sampleCard(w, h, RADIUS, seed);
      const size = Math.max(1, Math.min(2, w / 240));
      const t0 = performance.now();

      const draw = (now: number) => {
        const p = Math.min((now - t0) / DUST_MS, 1);
        ctx.clearRect(0, 0, box.width, box.height);

        // Lo que queda de la tarjeta.
        const gone = p >= SWEEP;
        if (gone) card.style.visibility = 'hidden';
        else card.style.clipPath = clipPolygon(w, h, p, seed);

        // El polvo, agrupado para pintarlo de pocas veces: un trazo por color
        // y nivel de opacidad, más el de las brasas.
        const buckets = Array.from({ length: tones.length * ALPHA_LEVELS }, () => new Path2D());
        const hot = new Path2D();
        for (const q of parts) {
          const f = particleAt(q, p);
          if (!f) continue;
          const x = ox + f.x;
          const y = oy + f.y;
          if (f.age < HOT_AGE) { hot.rect(x, y, size, size); continue; }
          const tone = q.tone < 0.33 ? 1 : 0;
          const level = Math.min(ALPHA_LEVELS - 1, Math.floor(f.alpha * ALPHA_LEVELS));
          buckets[tone * ALPHA_LEVELS + level].rect(x, y, size, size);
        }
        tones.forEach((color, tone) => {
          ctx.fillStyle = color;
          for (let level = 0; level < ALPHA_LEVELS; level++) {
            ctx.globalAlpha = (level + 0.5) / ALPHA_LEVELS;
            ctx.fill(buckets[tone * ALPHA_LEVELS + level]);
          }
        });
        ctx.globalAlpha = 1;
        ctx.fillStyle = white;
        ctx.fill(hot);

        // El borde encendido: una franja casi blanca sobre un resplandor dorado.
        if (!gone && p < 1) {
          const edge = new Path2D();
          let open = false;
          for (let y = 0; y <= h; y += FRONT_STEP / 2) {
            const fx = frontX(y / h, p, seed) * w;
            if (fx < 0 || fx > w) { open = false; continue; }
            if (open) edge.lineTo(ox + fx, oy + y);
            else edge.moveTo(ox + fx, oy + y);
            open = true;
          }
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(ox, oy, w, h, RADIUS);
          ctx.clip();
          ctx.globalCompositeOperation = 'lighter';
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.strokeStyle = gold;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 9;
          ctx.stroke(edge);
          ctx.strokeStyle = light;
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 4;
          ctx.stroke(edge);
          ctx.strokeStyle = white;
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1.5;
          ctx.stroke(edge);
          ctx.restore();
        }
        ctx.globalCompositeOperation = 'source-over';

        if (p < 1) frame = requestAnimationFrame(draw);
        else ctx.clearRect(0, 0, box.width, box.height);
      };
      frame = requestAnimationFrame(draw);
    };

    const timer = window.setTimeout(start, startMs);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      card.style.clipPath = '';
      card.style.visibility = '';
    };
  }, [cardRef, startMs, seed]);

  return <canvas ref={canvasRef} className={styles.dust} aria-hidden="true" />;
}
