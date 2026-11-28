import { describe, expect, it } from 'vitest';
import { heatLevel, rowShares } from './HeatTable.tsx';

describe('nivel de tinte (heatLevel)', () => {
  it('cero si no hay valor o máximo', () => {
    expect(heatLevel(0, 10)).toBe(0);
    expect(heatLevel(5, 0)).toBe(0);
    expect(heatLevel(-1, 10)).toBe(0);
  });

  it('va de 1 a 6 y el máximo es 6', () => {
    expect(heatLevel(1, 1000)).toBe(1);
    expect(heatLevel(10, 10)).toBe(6);
    expect(heatLevel(5, 10)).toBe(3);
    expect(heatLevel(50, 10)).toBe(6);
  });
});

describe('porcentajes de una fila (rowShares)', () => {
  it('reparte la fila entera', () => {
    expect(rowShares([1, 3, 0])).toEqual([0.25, 0.75, 0]);
  });

  it('una fila con alguna celda oculta no lleva porcentajes', () => {
    expect(rowShares([1, 3, null])).toEqual([null, null, null]);
    expect(rowShares([null])).toEqual([null]);
  });

  it('una fila a cero da ceros', () => {
    expect(rowShares([0, 0])).toEqual([0, 0]);
    expect(rowShares([])).toEqual([]);
  });
});
