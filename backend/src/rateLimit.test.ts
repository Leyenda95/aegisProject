import { describe, expect, it, vi } from 'vitest';
import { clientIpFrom, limitFromEnv, perIpLimit, RateLimiter } from './rateLimit.js';

describe('RateLimiter', () => {
  const HOUR = 60 * 60 * 1000;

  it('deja pasar hasta el límite y luego no', () => {
    const limiter = new RateLimiter(3, HOUR);
    expect([1, 2, 3, 4].map(() => limiter.take('1.2.3.4', 0))).toEqual([true, true, true, false]);
  });

  it('cada clave tiene su propio cupo', () => {
    const limiter = new RateLimiter(1, HOUR);
    expect(limiter.take('a', 0)).toBe(true);
    expect(limiter.take('b', 0)).toBe(true);
    expect(limiter.take('a', 0)).toBe(false);
  });

  it('un intento rechazado no cuenta: el cupo vuelve en cuanto sale de la ventana el primer uso', () => {
    const limiter = new RateLimiter(2, HOUR);
    limiter.take('ip', 0);
    limiter.take('ip', 10);
    expect(limiter.take('ip', 20)).toBe(false);
    expect(limiter.take('ip', HOUR - 1)).toBe(false);
    expect(limiter.take('ip', HOUR)).toBe(true);
    expect(limiter.take('ip', HOUR + 5)).toBe(false);
    expect(limiter.take('ip', HOUR + 10)).toBe(true);
  });

  it('reserve ocupa cupo como take y devuelve null sin cupo', () => {
    const limiter = new RateLimiter(2, HOUR);
    expect(limiter.reserve('ip', 0)).not.toBeNull();
    expect(limiter.take('ip', 1)).toBe(true);
    expect(limiter.reserve('ip', 2)).toBeNull();
  });

  it('un uso devuelto con release no cuenta', () => {
    const limiter = new RateLimiter(1, HOUR);
    limiter.reserve('ip', 0)!.release();
    expect(limiter.size).toBe(0);
    expect(limiter.take('ip', 1)).toBe(true);
    expect(limiter.take('ip', 2)).toBe(false);
  });

  it('mientras no se devuelve, el uso reservado ocupa cupo: dos a la vez no pasan por un solo hueco', () => {
    const limiter = new RateLimiter(1, HOUR);
    const first = limiter.reserve('ip', 0);
    expect(limiter.reserve('ip', 1)).toBeNull();
    first!.release();
    expect(limiter.reserve('ip', 2)).not.toBeNull();
  });

  it('release solo devuelve su propio uso, y una vez', () => {
    const limiter = new RateLimiter(3, HOUR);
    const first = limiter.reserve('ip', 0)!;
    limiter.take('ip', 0);
    limiter.take('ip', 5);
    first.release();
    first.release();
    expect(limiter.take('ip', 6)).toBe(true);
    expect(limiter.take('ip', 7)).toBe(false);
  });

  it('release tras sweep no falla ni deja rastro', () => {
    const limiter = new RateLimiter(1, HOUR);
    const old = limiter.reserve('ip', 0)!;
    limiter.sweep(HOUR);
    old.release();
    expect(limiter.size).toBe(0);
    expect(limiter.take('ip', HOUR)).toBe(true);
  });

  it('sweep olvida las claves sin usos en la ventana', () => {
    const limiter = new RateLimiter(5, HOUR);
    limiter.take('vieja', 0);
    limiter.take('nueva', HOUR - 1);
    limiter.sweep(HOUR);
    expect(limiter.size).toBe(1);
    // La que queda conserva su uso.
    for (let i = 0; i < 4; i++) expect(limiter.take('nueva', HOUR)).toBe(true);
    expect(limiter.take('nueva', HOUR)).toBe(false);
  });
});

describe('límite desde una variable de entorno', () => {
  const HOUR = 60 * 60 * 1000;

  it('sin la variable, vacía o a 0, no hay límite', () => {
    expect(limitFromEnv('X', undefined)).toBe(0);
    expect(limitFromEnv('X', '')).toBe(0);
    expect(limitFromEnv('X', '  ')).toBe(0);
    expect(limitFromEnv('X', '0')).toBe(0);
  });

  it('un entero positivo es el cupo', () => {
    expect(limitFromEnv('X', '10')).toBe(10);
    expect(limitFromEnv('X', ' 30 ')).toBe(30);
  });

  it('un valor que no es un entero no negativo deja sin límite', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const value of ['-1', '2.5', 'diez', '1e3']) expect(limitFromEnv('X', value)).toBe(0);
    expect(warn).toHaveBeenCalledTimes(4);
    warn.mockRestore();
  });

  it('con límite 0 todo pasa y no se guarda nada', () => {
    const limiter = new RateLimiter(0, HOUR);
    expect(limiter.unlimited).toBe(true);
    for (let i = 0; i < 100; i++) expect(limiter.take('ip', i)).toBe(true);
    const reservation = limiter.reserve('ip', 100);
    expect(reservation).not.toBeNull();
    reservation!.release();
    expect(limiter.size).toBe(0);
  });

  it('perIpLimit lee la variable: sin ella no limita, con ella sí', () => {
    const NAME = 'RATE_LIMIT_TEST_PER_HOUR';
    delete process.env[NAME];
    expect(perIpLimit(NAME, HOUR).unlimited).toBe(true);
    process.env[NAME] = '2';
    try {
      const limiter = perIpLimit(NAME, HOUR);
      expect([1, 2, 3].map(() => limiter.take('ip'))).toEqual([true, true, false]);
    } finally {
      delete process.env[NAME];
    }
  });
});

describe('clientIpFrom', () => {
  it('detrás del proxy de Railway usa X-Real-IP', () => {
    expect(clientIpFrom({ 'x-real-ip': '203.0.113.7' }, '10.0.0.2', true)).toBe('203.0.113.7');
  });

  it('no se fía de X-Forwarded-For, que el cliente puede escribir', () => {
    const headers = { 'x-forwarded-for': '1.1.1.1, 203.0.113.7', 'x-real-ip': '203.0.113.7' };
    expect(clientIpFrom(headers, '10.0.0.2', true)).toBe('203.0.113.7');
    expect(clientIpFrom({ 'x-forwarded-for': '1.1.1.1' }, '10.0.0.2', true)).toBe('10.0.0.2');
  });

  it('fuera de Railway no mira ninguna cabecera: la IP de la conexión', () => {
    expect(clientIpFrom({ 'x-real-ip': '1.1.1.1', 'x-forwarded-for': '2.2.2.2' }, '127.0.0.1', false)).toBe('127.0.0.1');
  });

  it('sin X-Real-IP (red privada de Railway), la IP de la conexión', () => {
    expect(clientIpFrom({ 'x-real-ip': '  ' }, '10.0.0.2', true)).toBe('10.0.0.2');
  });

  it('sin nada, "unknown"', () => {
    expect(clientIpFrom({}, undefined, false)).toBe('unknown');
  });
});
