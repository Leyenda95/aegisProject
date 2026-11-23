import { describe, expect, it } from 'vitest';
import { setupAuthHeader, setupTokenFromHash } from './setupToken.ts';

describe('setupTokenFromHash', () => {
  it('lee el token del fragmento', () => {
    expect(setupTokenFromHash('#token=abc123')).toBe('abc123');
    expect(setupTokenFromHash('token=abc123')).toBe('abc123');
    expect(setupTokenFromHash('#otra=1&token=a%2Bb')).toBe('a+b');
  });

  it('sin token devuelve null', () => {
    expect(setupTokenFromHash('')).toBeNull();
    expect(setupTokenFromHash('#')).toBeNull();
    expect(setupTokenFromHash('#token=')).toBeNull();
    expect(setupTokenFromHash('#otra=1')).toBeNull();
  });
});

describe('setupAuthHeader', () => {
  it('manda el token como Bearer, y nada si no hay', () => {
    expect(setupAuthHeader('abc')).toEqual({ Authorization: 'Bearer abc' });
    expect(setupAuthHeader(null)).toEqual({});
  });
});
