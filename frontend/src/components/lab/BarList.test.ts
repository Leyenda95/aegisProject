import { describe, expect, it } from 'vitest';
import { visibleTotal, type BarRow } from './BarList.tsx';

const row = (key: string, value: number | null): BarRow => ({ key, label: key, value, previous: null, change: null });

describe('base de la cuota (visibleTotal)', () => {
  it('suma lo visible', () => {
    expect(visibleTotal([row('a', 2), row('b', 6)])).toBe(8);
  });

  it('las barras ocultas no cuentan', () => {
    expect(visibleTotal([row('a', 2), row('b', null), row('c', 6)])).toBe(8);
  });

  it('sin nada visible da 1, para no dividir entre cero', () => {
    expect(visibleTotal([row('a', null)])).toBe(1);
    expect(visibleTotal([])).toBe(1);
  });
});
