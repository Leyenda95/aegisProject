import { describe, expect, it, vi } from 'vitest';
import { SharedReadCache } from './readCache.js';

/** Una lectura que no termina hasta que el test la resuelve. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => { resolve = r; });
  return { promise, resolve };
}

describe('SharedReadCache', () => {
  it('sirve lo guardado mientras no pase el ttl, y después vuelve a leer', async () => {
    let now = 0;
    const cache = new SharedReadCache<string, number>(3_000, () => now);
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    expect(await cache.get('a', load)).toBe(1);
    now = 2_999;
    expect(await cache.get('a', load)).toBe(1);
    expect(load).toHaveBeenCalledTimes(1);
    now = 3_000;
    expect(await cache.get('a', load)).toBe(2);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('varias peticiones a la vez comparten una sola lectura', async () => {
    const cache = new SharedReadCache<string, number>(3_000);
    const read = deferred<number>();
    const load = vi.fn(() => read.promise);
    const all = Promise.all([cache.get('a', load), cache.get('a', load), cache.get('a', load, { fresh: true })]);
    read.resolve(7);
    expect(await all).toEqual([7, 7, 7]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('con fresh no usa lo guardado', async () => {
    const cache = new SharedReadCache<string, number>(60_000);
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    await cache.get('a', load);
    expect(await cache.get('a', load, { fresh: true })).toBe(2);
    // Y lo leído con fresh queda guardado para los demás.
    expect(await cache.get('a', load)).toBe(2);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('otra clave (otro contrato) no usa lo guardado de la anterior', async () => {
    const cache = new SharedReadCache<string, number>(60_000);
    expect(await cache.get('a', async () => 1)).toBe(1);
    expect(await cache.get('b', async () => 2)).toBe(2);
  });

  it('invalidate olvida lo guardado', async () => {
    const cache = new SharedReadCache<string, number>(60_000);
    const load = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2);
    await cache.get('a', load);
    cache.invalidate();
    expect(await cache.get('a', load)).toBe(2);
  });

  it('una lectura que empezó antes de invalidate no se guarda ni se comparte', async () => {
    const cache = new SharedReadCache<string, string>(60_000);
    const old = deferred<string>();
    const before = cache.get('a', () => old.promise);
    cache.invalidate();
    const load = vi.fn(async () => 'nuevo');
    const after = cache.get('a', load);
    old.resolve('viejo');
    expect(await before).toBe('viejo');
    expect(await after).toBe('nuevo');
    expect(await cache.get('a', load)).toBe('nuevo');
    expect(load).toHaveBeenCalledTimes(1);
  });

  it('un fallo no se guarda: la siguiente petición vuelve a leer', async () => {
    const cache = new SharedReadCache<string, number>(60_000);
    const load = vi.fn().mockRejectedValueOnce(new Error('indexer caído')).mockResolvedValueOnce(5);
    await expect(cache.get('a', load)).rejects.toThrow('indexer caído');
    expect(await cache.get('a', load)).toBe(5);
  });

  it('con ttl 0 no guarda nada, pero sigue compartiendo la lectura en curso', async () => {
    const cache = new SharedReadCache<string, number>(0);
    const load = vi.fn(async () => 1);
    await cache.get('a', load);
    await cache.get('a', load);
    expect(load).toHaveBeenCalledTimes(2);
  });
});
