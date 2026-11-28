import { describe, expect, it } from 'vitest';
import type { AegisState } from './contract.js';
import {
  CATEGORY_RANGES, KEEP_DAYS, MIN_SIGNALS, crossTable, mergeRecords, parseRecords, serializeRecords, signalRecordOf,
  type SignalRecord,
} from './crosses.js';
import { SUBCATEGORY_FIELDS, ZERO_COUNTERS } from './series.js';

/** Estado con los contadores indicados sumados al de partida. */
const plus = (base: AegisState, add: Partial<Record<keyof AegisState, bigint>>): AegisState => {
  const out = { ...base };
  for (const [k, v] of Object.entries(add)) out[k as keyof AegisState] += v as bigint;
  return out;
};

const SHOES = SUBCATEGORY_FIELDS.indexOf('signalsShoes');
const TOPS = SUBCATEGORY_FIELDS.indexOf('signalsTops');
const MOBILE = SUBCATEGORY_FIELDS.indexOf('signalsMobile');
const CAFES = SUBCATEGORY_FIELDS.indexOf('signalsCafes');
const DAY = 86_400_000;

const rec = (id: string, over: Partial<SignalRecord> = {}): SignalRecord => ({
  id, t: 1000, units: [[MOBILE, 1]], amount: -1, weekday: -1, age: -1, avg: -1, ...over,
});

describe('signalRecordOf', () => {
  it('una señal con varias líneas y tramos da su registro', () => {
    const before = ZERO_COUNTERS;
    const after = plus(before, {
      signalsFashion: 3n, signalsShoes: 2n, signalsTops: 1n, totalSignals: 1n, tickets50to100: 1n, age25to34: 1n,
    });
    expect(signalRecordOf('b1', 42, after, before)).toEqual({
      id: 'b1', t: 42, units: [[SHOES, 2], [TOPS, 1]], amount: 2, weekday: -1, age: 1, avg: -1,
    });
  });

  it('una carga de demo (sube isSeeded) no es una señal', () => {
    const after = plus(ZERO_COUNTERS, { signalsMobile: 5n, totalSignals: 5n, isSeeded: 1n });
    expect(signalRecordOf('s', 1, after, ZERO_COUNTERS)).toBeNull();
  });

  it('una transacción sin unidades (solo campaignCount) no lo es', () => {
    expect(signalRecordOf('c', 1, plus(ZERO_COUNTERS, { campaignCount: 1n }), ZERO_COUNTERS)).toBeNull();
  });

  it('dos tramos de una misma familia no son una señal', () => {
    const after = plus(ZERO_COUNTERS, { signalsMobile: 1n, totalSignals: 1n, age18to24: 1n, age25to34: 1n });
    expect(signalRecordOf('x', 1, after, ZERO_COUNTERS)).toBeNull();
  });

  it('un tramo que sube en 2 tampoco', () => {
    const after = plus(ZERO_COUNTERS, { signalsMobile: 1n, totalSignals: 1n, buysMonday: 2n });
    expect(signalRecordOf('x', 1, after, ZERO_COUNTERS)).toBeNull();
  });
});

describe('mergeRecords', () => {
  it('quita repetidas por id, descarta las viejas y ordena por tiempo', () => {
    const now = 10 * KEEP_DAYS * DAY;
    const old = rec('old', { t: now - (KEEP_DAYS + 1) * DAY });
    const a = rec('a', { t: now - 1000 });
    const b = rec('b', { t: now - 5000 });
    const out = mergeRecords([a, old], [b, { ...a, t: now }], now);
    expect(out.map(r => r.id)).toEqual(['b', 'a']);
    expect(out[1]!.t).toBe(now - 1000);
  });
});

describe('crossTable', () => {
  const many = (n: number, over: Partial<SignalRecord> = {}, prefix = 'r') =>
    Array.from({ length: n }, (_, i) => rec(`${prefix}${i}`, over));

  it('una sola dimensión de tramos cuenta señales', () => {
    const records = [...many(6, { age: 1 }, 'a'), ...many(2, { age: 3 }, 'b')];
    const t = crossTable(records, { a: 'age', b: null, category: null }, 0, 2000, 5);
    expect(t.unit).toBe('signals');
    expect(t.cols).toBeNull();
    expect(t.rows).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(t.cells.map(r => r[0])).toEqual([null, 6, null, null, null, null]);
  });

  it('subcategoría por edad suma las unidades del producto', () => {
    const records = many(6, { age: 2, units: [[SHOES, 2], [TOPS, 1]] });
    const t = crossTable(records, { a: 'sub', b: 'age', category: null }, 0, 2000, 5);
    expect(t.unit).toBe('units');
    expect(t.cells[SHOES]![2]).toBe(12);
    expect(t.cells[TOPS]![2]).toBe(6);
    expect(t.cells[SHOES]![1]).toBeNull();
  });

  it('edad por importe cuenta señales y oculta celdas con menos de min', () => {
    const records = [...many(6, { age: 0, amount: 1 }, 'a'), ...many(2, { age: 4, amount: 3 }, 'b')];
    const t = crossTable(records, { a: 'age', b: 'amount', category: null }, 0, 2000, 5);
    expect(t.unit).toBe('signals');
    expect(t.cells[0]![1]).toBe(6);
    expect(t.cells[4]![3]).toBeNull();
  });

  it('ignora lo que cae fuera de [from, to]', () => {
    const records = [...many(6, { t: 500 }, 'a'), ...many(6, { t: 5000 }, 'b')];
    const t = crossTable(records, { a: 'amount', b: null, category: null }, 1000, 2000, 5);
    expect(t.signals).toBeNull();
    const all = crossTable(records, { a: 'cat', b: null, category: null }, 0, 9000, 5);
    expect(all.signals).toBe(12);
  });

  it('el filtro de categoría deja solo las señales y los productos de ella', () => {
    const fashion = many(6, { age: 1, units: [[SHOES, 2], [MOBILE, 4]] }, 'f');
    const food = many(6, { age: 1, units: [[CAFES, 1]] }, 'c');
    const t = crossTable([...fashion, ...food], { a: 'sub', b: 'age', category: 'signalsFashion' }, 0, 2000, 5);
    const [, lo, hi] = CATEGORY_RANGES[1];
    expect(t.rows).toEqual(SUBCATEGORY_FIELDS.slice(lo, hi + 1));
    expect(t.signals).toBe(6);
    expect(t.cells[0]![1]).toBe(12);

    const c = crossTable([...fashion, ...food], { a: 'cat', b: null, category: 'signalsFashion' }, 0, 2000, 5);
    expect(c.rows).toEqual(['signalsFashion']);
    expect(c.cells).toEqual([[12]]);
  });

  it('signals y sharing son null con menos de min señales y números si no', () => {
    const few = crossTable(many(4, { amount: 0 }), { a: 'amount', b: null, category: null }, 0, 2000, 5);
    expect(few.signals).toBeNull();
    expect(few.sharing).toBeNull();
    const records = [...many(3, { amount: 0, age: 1 }, 'a'), ...many(3, { weekday: 2 }, 'b')];
    const ok = crossTable(records, { a: 'amount', b: null, category: null }, 0, 2000, 5);
    expect(ok.signals).toBe(6);
    // Cada familia por debajo del mínimo también se oculta.
    expect(ok.sharing).toEqual({ amount: null, weekday: null, age: null, avg: null });
    expect(ok.min).toBe(5);
  });

  it('sharing de la familia de la tabla se oculta si hay celdas ocultas (si no, restando se verían)', () => {
    const records = [...many(6, { amount: 0, age: 1 }, 'a'), ...many(2, { amount: 1, weekday: 2 }, 'b')];
    const t = crossTable(records, { a: 'amount', b: null, category: null }, 0, 2000, 5);
    expect(t.cells[0]).toEqual([6]);
    expect(t.cells[1]).toEqual([null]);
    expect(t.sharing).toEqual({ amount: null, weekday: null, age: 6, avg: null });
    // En un cruce no es el total de una sola tabla: se sirve.
    const cross = crossTable(records, { a: 'amount', b: 'age', category: null }, 0, 2000, 5);
    expect(cross.sharing?.amount).toBe(8);
  });

  it('usa MIN_SIGNALS por defecto', () => {
    expect(crossTable([], { a: 'amount', b: null, category: null }, 0, 1).min).toBe(MIN_SIGNALS);
  });
});

describe('serializeRecords y parseRecords', () => {
  const records = [rec('a', { age: 2 }), rec('b')];

  it('van y vuelven', () => {
    expect(parseRecords(serializeRecords('0xabc', records), '0xabc')).toEqual(records);
  });

  it('de otro contrato dan vacío', () => {
    expect(parseRecords(serializeRecords('0xabc', records), '0xdef')).toEqual([]);
  });

  it('de otra versión dan vacío', () => {
    const text = JSON.stringify({ version: 2, contractAddress: '0xabc', records });
    expect(parseRecords(text, '0xabc')).toEqual([]);
  });
});
