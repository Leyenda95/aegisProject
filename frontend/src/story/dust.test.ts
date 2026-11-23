import { describe, expect, it } from 'vitest';
import {
  EDGE_NOISE, LIFE_MAX, MAX_PARTICLES, SWEEP,
  dissolved, edgeNoise, frontX, insideRounded, particleAt, releaseAt, sampleCard, sweep, threshold,
} from './dust.ts';

describe('el frente que deshace la tarjeta', () => {
  it('el ruido del borde se queda entre -1 y 1', () => {
    for (let i = 0; i <= 200; i++) {
      const n = edgeNoise(i / 200, 3);
      expect(n).toBeGreaterThanOrEqual(-1);
      expect(n).toBeLessThanOrEqual(1);
    }
  });

  it('al empezar no se ha deshecho nada y al acabar el barrido, todo', () => {
    for (let i = 0; i <= 20; i++) {
      for (let j = 0; j <= 20; j++) {
        expect(dissolved(i / 20, j / 20, 0)).toBe(false);
        expect(dissolved(i / 20, j / 20, SWEEP)).toBe(true);
      }
    }
  });

  it('va de derecha a izquierda: en una fila, la derecha se deshace antes', () => {
    expect(threshold(0.9, 0.4)).toBeLessThan(threshold(0.1, 0.4));
    const p = SWEEP / 2;
    expect(dissolved(0.95, 0.5, p)).toBe(true);
    expect(dissolved(0.05, 0.5, p)).toBe(false);
  });

  it('el frente separa lo que queda de lo deshecho', () => {
    const p = SWEEP * 0.4;
    for (const y of [0.1, 0.37, 0.8]) {
      const f = frontX(y, p);
      expect(dissolved(f - 0.01, y, p)).toBe(false);
      expect(dissolved(f + 0.01, y, p)).toBe(true);
    }
  });

  it('cada punto se suelta justo cuando el barrido alcanza su umbral', () => {
    for (const t0 of [-EDGE_NOISE, 0, 0.5, 1, 1 + EDGE_NOISE]) {
      expect(sweep(releaseAt(t0))).toBeCloseTo(t0, 10);
    }
  });
});

describe('las partículas', () => {
  it('salen de dentro de la tarjeta, sin pasarse del máximo', () => {
    const parts = sampleCard(360, 260, 18);
    expect(parts.length).toBeGreaterThan(1000);
    expect(parts.length).toBeLessThanOrEqual(MAX_PARTICLES);
    for (const q of parts) expect(insideRounded(q.x, q.y, 360, 260, 18)).toBe(true);
    expect(sampleCard(4000, 4000, 18).length).toBeLessThanOrEqual(MAX_PARTICLES);
    expect(sampleCard(0, 100, 18)).toEqual([]);
  });

  it('no se ven antes de soltarse y se apagan antes de acabar', () => {
    for (const q of sampleCard(300, 200, 18)) {
      expect(particleAt(q, q.release - 0.001)).toBeNull();
      expect(q.release + q.life).toBeLessThanOrEqual(SWEEP + LIFE_MAX + 1e-9);
      expect(particleAt(q, 1)).toBeNull();
    }
  });

  it('se van hacia arriba a la derecha mientras se apagan', () => {
    const q = sampleCard(300, 200, 18)[500];
    const start = particleAt(q, q.release)!;
    const mid = particleAt(q, q.release + q.life * 0.5)!;
    const late = particleAt(q, q.release + q.life * 0.9)!;
    expect(start.alpha).toBeCloseTo(1, 5);
    expect(mid.alpha).toBeLessThan(start.alpha);
    expect(late.alpha).toBeLessThan(mid.alpha);
    expect(late.x).toBeGreaterThan(q.x);
    expect(late.y).toBeLessThan(q.y);
  });
});
