import { Readable } from 'node:stream';
import { describe, expect, it, vi } from 'vitest';
import {
  BodyTooLargeError, ConnectionLimiter, DEFAULT_MAX_BODY_BYTES, DEFAULT_MAX_TX_BODY_BYTES,
  bodyLimitFor, bodyLimitsFromEnv, intFromEnv, readBody,
} from './requestLimits.js';

describe('intFromEnv', () => {
  it('sin valor o vacío, el de por defecto', () => {
    expect(intFromEnv('X', 5, undefined)).toBe(5);
    expect(intFromEnv('X', 5, '  ')).toBe(5);
  });

  it('un entero no negativo, ese número (0 incluido: sin límite)', () => {
    expect(intFromEnv('X', 5, ' 12 ')).toBe(12);
    expect(intFromEnv('X', 5, '0')).toBe(0);
  });

  it('otra cosa, el de por defecto, avisando sin repetir el valor', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(intFromEnv('X', 5, '-3')).toBe(5);
    expect(intFromEnv('X', 5, 'mucho-secreto')).toBe(5);
    expect(warn.mock.calls.flat().join(' ')).not.toContain('mucho-secreto');
    warn.mockRestore();
  });
});

describe('bodyLimitFor', () => {
  const limits = { body: 100, tx: 1000 };

  it('las rutas con transacción probada tienen el límite grande', () => {
    expect(bodyLimitFor('/sponsor-signal', limits)).toBe(1000);
    expect(bodyLimitFor('/submit-tx', limits)).toBe(1000);
  });

  it('el resto, el general', () => {
    expect(bodyLimitFor('/campaigns', limits)).toBe(100);
    expect(bodyLimitFor('/build-tx/apply', limits)).toBe(100);
    expect(bodyLimitFor('/sponsor-signal/otra', limits)).toBe(100);
  });

  it('por defecto, 64 KiB y 1 MiB', () => {
    expect(bodyLimitsFromEnv({})).toEqual({ body: DEFAULT_MAX_BODY_BYTES, tx: DEFAULT_MAX_TX_BODY_BYTES });
    expect(bodyLimitsFromEnv({ MAX_BODY_BYTES: '10', MAX_TX_BODY_BYTES: '20' })).toEqual({ body: 10, tx: 20 });
  });
});

describe('readBody', () => {
  const stream = (...chunks: string[]) => Readable.from(chunks.map((c) => Buffer.from(c)));

  it('junta el cuerpo entero', async () => {
    expect(await readBody(stream('{"a":', '1}'), 100)).toBe('{"a":1}');
  });

  it('cuenta bytes, no caracteres', async () => {
    // "ñ" ocupa dos bytes: 3 letras son 6 bytes.
    await expect(readBody(stream('ñññ'), 5)).rejects.toBeInstanceOf(BodyTooLargeError);
    expect(await readBody(stream('ñññ'), 6)).toBe('ñññ');
  });

  it('falla en cuanto lo recibido pasa del límite', async () => {
    await expect(readBody(stream('12345', '67890', 'x'), 10)).rejects.toBeInstanceOf(BodyTooLargeError);
  });

  it('falla sin leer si Content-Length ya pasa del límite', async () => {
    const body = stream('pequeño');
    await expect(readBody(body, 10, '11')).rejects.toBeInstanceOf(BodyTooLargeError);
  });

  it('un Content-Length dentro del límite (o raro) no impide leer, se cuenta lo que llega', async () => {
    expect(await readBody(stream('hola'), 10, '4')).toBe('hola');
    expect(await readBody(stream('hola'), 10, 'abc')).toBe('hola');
    await expect(readBody(stream('mentira larga'), 10, '3')).rejects.toBeInstanceOf(BodyTooLargeError);
  });

  it('con límite 0 no limita', async () => {
    expect(await readBody(stream('x'.repeat(10_000)), 0, '10000')).toHaveLength(10_000);
  });

  it('el error no repite nada de lo recibido', async () => {
    const err = await readBody(stream('secreto-del-cliente'), 3).catch((e: Error) => e);
    expect((err as Error).message).toBe('Request body too large');
  });
});

describe('ConnectionLimiter', () => {
  it('deja abrir hasta el límite por clave y responde "key" al pasarlo', () => {
    const limiter = new ConnectionLimiter(10, 2);
    expect(limiter.acquire('ip1')).toHaveProperty('release');
    expect(limiter.acquire('ip1')).toHaveProperty('release');
    expect(limiter.acquire('ip1')).toBe('key');
    // Otra IP tiene su propio cupo.
    expect(limiter.acquire('ip2')).toHaveProperty('release');
    expect(limiter.count()).toBe(3);
  });

  it('responde "total" cuando el servidor está lleno, aunque esa IP no tenga ninguna', () => {
    const limiter = new ConnectionLimiter(2, 5);
    limiter.acquire('a');
    limiter.acquire('b');
    expect(limiter.acquire('c')).toBe('total');
  });

  it('al liberar se recupera el hueco, y liberar dos veces no cuenta doble', () => {
    const limiter = new ConnectionLimiter(2, 1);
    const slot = limiter.acquire('ip');
    if (typeof slot === 'string') throw new Error('debería haber hueco');
    const other = limiter.acquire('otra');
    if (typeof other === 'string') throw new Error('debería haber hueco');
    slot.release();
    slot.release();
    expect(limiter.count()).toBe(1);
    expect(limiter.count('ip')).toBe(0);
    expect(limiter.keys).toBe(1);
    expect(limiter.acquire('ip')).toHaveProperty('release');
    expect(limiter.acquire('tercera')).toBe('total');
  });

  it('con límites a 0 no limita', () => {
    const limiter = new ConnectionLimiter(0, 0);
    for (let i = 0; i < 100; i++) expect(limiter.acquire('ip')).toHaveProperty('release');
    expect(limiter.count('ip')).toBe(100);
  });
});
