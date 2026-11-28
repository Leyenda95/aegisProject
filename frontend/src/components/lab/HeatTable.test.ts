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
  it('reparte sobre lo visible y deja las ocultas en null', () => {
    expect(rowShares([1, 3, null])).toEqual([0.25, 0.75, null]);
  });

  it('una fila sin nada visible da ceros', () => {
    expect(rowShares([0, 0, null])).toEqual([0, 0, null]);
    expect(rowShares([])).toEqual([]);
  });
});
