import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { customerSecret, forgetCustomer } from './customer.ts';

function fakeStorage(): Storage {
  const data = new Map<string, string>();
  return {
    getItem: k => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: k => { data.delete(k); },
    clear: () => data.clear(),
    key: () => null,
    get length() { return data.size; },
  };
}

describe('el secreto del cliente', () => {
  beforeEach(() => vi.stubGlobal('localStorage', fakeStorage()));
  afterEach(() => {
    forgetCustomer();
    vi.unstubAllGlobals();
  });

  it('se crea la primera vez y después es siempre el mismo', () => {
    const secret = customerSecret();
    expect(secret).toMatch(/^[0-9a-f]{64}$/);
    expect(customerSecret()).toBe(secret);
  });

  it('al borrar los datos se olvida: el siguiente no tiene relación', () => {
    const before = customerSecret();
    forgetCustomer();
    expect(customerSecret()).not.toBe(before);
  });

  it('si lo guardado no es un secreto válido, crea uno nuevo', () => {
    localStorage.setItem('aegis-customer-v1', 'no-es-un-secreto');
    expect(customerSecret()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('sin almacenamiento disponible, sigue siendo estable mientras dure la sesión', () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); } });
    const secret = customerSecret();
    expect(customerSecret()).toBe(secret);
  });
});
