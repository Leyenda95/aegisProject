import { describe, expect, it } from 'vitest';
import type { CrossTable } from '../../api.ts';
import { crossBandRows, sharingRows } from './BuyersView.tsx';

const LABELS = { category: 'cat', date: 'date', amount: 'amount', age: 'age', avg: 'avg' };

// Como responde GET /crosses con una semana: celdas ocultas (null) y lo compartido callado.
const WEEK: CrossTable = {
  a: 'age', b: null, rows: ['0', '1', '2', '3', '4', '5'], cols: null,
  cells: [[11], [null], [11], [null], [null], [null]],
  unit: 'signals', signals: 49, sharing: { amount: null, weekday: 31, age: null, avg: null }, min: 5,
};

describe('Quién compra con pocos datos (una semana)', () => {
  it('las celdas ocultas o que faltan van como null, en el orden de los tramos', () => {
    const rows = crossBandRows({ ...WEEK, cells: WEEK.cells.slice(0, 3) }, ['a', 'b', 'c', 'd', 'e', 'f']);
    expect(rows.map(r => r.value)).toEqual([11, null, 11, null, null, null]);
    expect(rows.map(r => r.label)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('lo compartido callado sale sin parte, y lo demás sobre el total', () => {
    const rows = sharingRows(WEEK, LABELS)!;
    expect(rows.map(r => r.share)).toEqual([1, 31 / 49, null, null, null]);
  });

  it('sin total (oculto, cero o sin reparto) no hay tarjeta ni divisiones entre cero', () => {
    expect(sharingRows({ ...WEEK, signals: null, sharing: null }, LABELS)).toBeNull();
    expect(sharingRows({ ...WEEK, signals: 0 }, LABELS)).toBeNull();
    expect(sharingRows({ ...WEEK, sharing: null }, LABELS)).toBeNull();
  });
});
