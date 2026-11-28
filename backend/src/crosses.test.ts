import { describe, expect, it } from 'vitest';
import type { AegisState } from './contract.js';
import {
  CATEGORY_RANGES, KEEP_DAYS, MIN_SIGNALS, crossTable, mergeRecords, parseRecords, parseRecordsFile, serializeRecords, signalRecordOf,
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
    expect(signalRecordOf('b1', 42, after, before, 1n)).toEqual({
      id: 'b1', t: 42, units: [[SHOES, 2], [TOPS, 1]], amount: 2, weekday: -1, age: 1, avg: -1,
    });
  });

  it('una carga de demo (sube isSeeded) no es una señal', () => {
    const after = plus(ZERO_COUNTERS, { signalsMobile: 5n, totalSignals: 5n, isSeeded: 1n });
    expect(signalRecordOf('s', 1, after, ZERO_COUNTERS, 1n)).toBeNull();
  });

  it('una transacción sin unidades (solo campaignCount) no lo es', () => {
    expect(signalRecordOf('c', 1, plus(ZERO_COUNTERS, { campaignCount: 1n }), ZERO_COUNTERS, 1n)).toBeNull();
  });

  it('dos tramos de una misma familia no son una señal', () => {
    const after = plus(ZERO_COUNTERS, { signalsMobile: 1n, totalSignals: 1n, age18to24: 1n, age25to34: 1n });
    expect(signalRecordOf('x', 1, after, ZERO_COUNTERS, 1n)).toBeNull();
  });

  it('un tramo que sube en 2 tampoco', () => {
    const after = plus(ZERO_COUNTERS, { signalsMobile: 1n, totalSignals: 1n, buysMonday: 2n });
    expect(signalRecordOf('x', 1, after, ZERO_COUNTERS, 1n)).toBeNull();
  });

  it('una transacción que usa dos recibos (o ninguno) no es una sola señal', () => {
    const after = plus(ZERO_COUNTERS, { signalsMobile: 2n, totalSignals: 2n });
    expect(signalRecordOf('x', 1, after, ZERO_COUNTERS, 2n)).toBeNull();
    expect(signalRecordOf('x', 1, after, ZERO_COUNTERS, 0n)).toBeNull();
    expect(signalRecordOf('x', 1, after, ZERO_COUNTERS, 1n)).not.toBeNull();
  });
});

describe('mergeRecords', () => {
  it('quita repetidas por id, descarta las viejas y ordena por tiempo', () => {
    const now = 10 * KEEP_DAYS * DAY;
    // Se guarda una semana de más, por el redondeo del principio del periodo.
    const old = rec('old', { t: now - (KEEP_DAYS + 8) * DAY });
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
    const records = [...many(6, { age: 1 }, 'a'), ...many(7, { age: 3 }, 'b')];
    const t = crossTable(records, { a: 'age', b: null, category: null }, 0, 2000, 5);
    expect(t.unit).toBe('signals');
    expect(t.cols).toBeNull();
    expect(t.rows).toEqual(['0', '1', '2', '3', '4', '5']);
    expect(t.cells.map(r => r[0])).toEqual([null, 6, null, 7, null, null]);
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
    const records = [...many(6, { age: 0, amount: 1 }, 'a'), ...many(7, { age: 4, amount: 1 }, 'b')];
    const t = crossTable(records, { a: 'age', b: 'amount', category: null }, 0, 2000, 5);
    expect(t.unit).toBe('signals');
    expect(t.cells[0]![1]).toBe(6);
    expect(t.cells[4]![1]).toBe(7);
    expect(t.cells[4]![3]).toBeNull();
    const few = crossTable([...records, ...many(2, { age: 4, amount: 3 }, 'c')], { a: 'age', b: 'amount', category: null }, 0, 2000, 5);
    expect(few.cells[4]![3]).toBeNull();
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
    const records = [...many(6, { amount: 0, age: 1 }, 'a'), ...many(2, { amount: 1, weekday: 2 }, 'b'), ...many(7, { amount: 2 }, 'c')];
    const t = crossTable(records, { a: 'amount', b: null, category: null }, 0, 2000, 5);
    // Sin filtro, el reparto por tramos sale de contadores públicos: solo se
    // oculta lo de menos de 5, pero el total ya no se sirve.
    expect(t.cells.map(r => r[0])).toEqual([6, null, 7, null, null]);
    expect(t.sharing?.amount).toBeNull();
    expect(t.signals).toBe(15);
    // Sea cual sea la tabla pedida: el total de una familia no se sirve si su reparto oculta algo.
    const cross = crossTable(records, { a: 'age', b: null, category: null }, 0, 2000, 5);
    expect(cross.sharing?.amount).toBeNull();
  });

  // Moda con tramos de importe 10, 8, 3, 6 y 7 y todas en martes: antes, el
  // reparto por día servía el total por importe (34) y restando las visibles
  // (31) salía la oculta (3).
  it('no deja deducir una celda oculta restando el total que sirve otra tabla', () => {
    let n = 0;
    const records = [10, 8, 3, 6, 7].flatMap((count, amount) =>
      Array.from({ length: count }, () => rec(`m${n++}`, { units: [[SHOES, 1]], amount, weekday: 2 })));
    const q = (a: 'amount' | 'weekday') => crossTable(records, { a, b: null, category: 'signalsFashion' }, 0, 2000, 5);
    const byAmount = q('amount');
    const visible = byAmount.cells.reduce((s, r) => s + (r[0] ?? 0), 0);
    expect(byAmount.cells[2]![0]).toBeNull();
    // Lo oculto son al menos dos celdas y al menos 5 señales.
    expect(byAmount.cells.filter(r => r[0] === null).length).toBeGreaterThanOrEqual(2);
    expect(34 - visible).toBeGreaterThanOrEqual(5);
    expect(q('weekday').sharing?.amount).toBeNull();
    expect(byAmount.sharing?.amount).toBeNull();
    expect(crossTable(records, { a: 'weekday', b: null, category: null }, 0, 2000, 5).sharing?.amount).toBeNull();
  });

  it('una celda vacía no obliga a ocultar nada ni a callar el total', () => {
    const records = [...many(6, { amount: 0 }, 'a'), ...many(7, { amount: 1 }, 'b')];
    const t = crossTable(records, { a: 'amount', b: null, category: null }, 0, 2000, 5);
    expect(t.cells.map(r => r[0])).toEqual([6, 7, null, null, null]);
    expect(t.sharing?.amount).toBe(13);
  });

  const grid2 = () => [
    ...many(8, { age: 0, amount: 0 }, 'a'), ...many(9, { age: 0, amount: 1 }, 'b'), ...many(2, { age: 0, amount: 2 }, 'c'),
    ...many(7, { age: 1, amount: 0 }, 'd'), ...many(6, { age: 1, amount: 1 }, 'e'), ...many(10, { age: 1, amount: 2 }, 'f'),
  ];

  it('en un cruce, cada fila y columna con algo oculto oculta al menos dos celdas y 5 señales', () => {
    const t = crossTable(grid2(), { a: 'age', b: 'amount', category: null }, 0, 2000, 5);
    const counts = [[8, 9, 2, 0, 0], [7, 6, 10, 0, 0], ...Array.from({ length: 4 }, () => [0, 0, 0, 0, 0])];
    const transpose = <T>(m: T[][]) => m[0]!.map((_, j) => m.map(r => r[j]!));
    const lines = [...t.cells, ...transpose(t.cells)];
    const countLines = [...counts, ...transpose(counts)];
    lines.forEach((line, n) => {
      const hidden = line.map((v, j) => (v === null ? countLines[n]![j]! : 0)).filter(c => c > 0);
      if (hidden.length > 0) {
        expect(hidden.length).toBeGreaterThanOrEqual(2);
        expect(hidden.reduce((s, c) => s + c, 0)).toBeGreaterThanOrEqual(5);
      }
    });
    expect(t.cells[0]![2]).toBeNull();
  });

  it('el cruce al revés oculta las mismas celdas', () => {
    const transpose = <T>(m: T[][]) => m[0]!.map((_, j) => m.map(r => r[j]!));
    const ab = crossTable(grid2(), { a: 'age', b: 'amount', category: null }, 0, 2000, 5);
    const ba = crossTable(grid2(), { a: 'amount', b: 'age', category: null }, 0, 2000, 5);
    expect(ba.cells).toEqual(transpose(ab.cells));
    const subAge = crossTable(grid2(), { a: 'sub', b: 'age', category: null }, 0, 2000, 5);
    const ageSub = crossTable(grid2(), { a: 'age', b: 'sub', category: null }, 0, 2000, 5);
    expect(ageSub.cells).toEqual(transpose(subAge.cells));
  });

  it('no deja deducir la celda de una categoría restando las de las otras al total sin filtro', () => {
    // Importe 0: 3 de moda y 10 de comida; importe 1: 10 y 10. Sin filtro el
    // tramo 0 tiene 13: si comida enseñara sus 10, saldrían las 3 de moda.
    const records = [
      ...many(3, { amount: 0, units: [[SHOES, 1]] }, 'a'), ...many(10, { amount: 0, units: [[CAFES, 1]] }, 'b'),
      ...many(10, { amount: 1, units: [[SHOES, 1]] }, 'c'), ...many(10, { amount: 1, units: [[CAFES, 1]] }, 'd'),
    ];
    const q = (category: string | null) => crossTable(records, { a: 'amount', b: null, category }, 0, 2000, 5);
    expect(q(null).cells[0]![0]).toBe(13);
    expect(q('signalsFashion').cells[0]![0]).toBeNull();
    expect(q('signalsFood').cells[0]![0]).toBeNull();
    // Lo mismo en «categoría por importe», que cuenta las mismas señales.
    const catAmount = crossTable(records, { a: 'cat', b: 'amount', category: null }, 0, 2000, 5);
    expect(catAmount.cells[1]![0]).toBeNull();
    expect(catAmount.cells[2]![0]).toBeNull();
  });

  it('no deja deducir una subcategoría restando las otras a su categoría', () => {
    // Moda con importe 0: 3 de zapatos y 9 de camisetas.
    const records = [
      ...many(3, { amount: 0, units: [[SHOES, 1]] }, 'a'), ...many(9, { amount: 0, units: [[TOPS, 2]] }, 'b'),
      ...many(9, { amount: 1, units: [[SHOES, 1]] }, 'c'), ...many(9, { amount: 1, units: [[TOPS, 1]] }, 'd'),
    ];
    const catAmount = crossTable(records, { a: 'cat', b: 'amount', category: null }, 0, 2000, 5);
    expect(catAmount.cells[1]![0]).toBe(21);
    const subAmount = crossTable(records, { a: 'sub', b: 'amount', category: 'signalsFashion' }, 0, 2000, 5);
    expect(subAmount.cells[subAmount.rows.indexOf('signalsShoes')]![0]).toBeNull();
    expect(subAmount.cells[subAmount.rows.indexOf('signalsTops')]![0]).toBeNull();
  });

  /** Lo oculto de cada fila: el total de esa fila en el reparto de `a` menos lo visible del cruce. */
  const rowGaps = (records: SignalRecord[], a: 'age' | 'sub', b: 'amount') => {
    const one = crossTable(records, { a, b: null, category: null }, 0, 2000, 5);
    const cross = crossTable(records, { a, b, category: null }, 0, 2000, 5);
    return one.cells.map((r, i) => (r[0] === null ? null : r[0] - cross.cells[i]!.reduce<number>((s, v) => s + (v ?? 0), 0)));
  };

  it('no deja ver a quien no compartió una familia restando el cruce a su fila', () => {
    const records: SignalRecord[] = [];
    for (let age = 0; age < 3; age++) {
      for (let amount = 0; amount < 2; amount++) {
        records.push(...many(6, { age, amount, units: [[SHOES, 1]] }, `s${age}${amount}`), ...many(6, { age, amount, units: [[CAFES, 1]] }, `c${age}${amount}`));
      }
    }
    // Una sola sin importe, con 3 zapatos y 2 cafés.
    records.push(rec('v', { age: 2, units: [[SHOES, 3], [CAFES, 2]] }));
    for (const gap of [...rowGaps(records, 'age', 'amount'), ...rowGaps(records, 'sub', 'amount')]) {
      expect(gap === null || gap === 0 || gap >= 5).toBe(true);
    }
  });

  it('no deja ver por resta los tramos de la única señal con dos categorías', () => {
    const records = [
      ...many(24, { amount: 0, age: 0, units: [[SHOES, 1]] }, 'a'), ...many(24, { amount: 1, age: 1, units: [[SHOES, 1]] }, 'b'),
      ...many(24, { amount: 0, age: 1, units: [[CAFES, 1]] }, 'c'), ...many(24, { amount: 1, age: 0, units: [[CAFES, 1]] }, 'd'),
      rec('v', { amount: 1, age: 0, units: [[SHOES, 1], [CAFES, 2]] }),
    ];
    const q = (category: string | null) => crossTable(records, { a: 'amount', b: 'age', category }, 0, 2000, 5);
    const all = q(null);
    const fashion = q('signalsFashion');
    const food = q('signalsFood');
    // Si la celda de la señal (importe 1, edad 0) se viera en las tres, moda más comida menos el total daría 1.
    const seen = (t: ReturnType<typeof q>) => t.cells[1]![0] !== null;
    expect(seen(all) && seen(fashion) && seen(food)).toBe(false);
    const signals = ['signalsElectronics', 'signalsFashion', 'signalsFood'].map(c => crossTable(records, { a: 'amount', b: null, category: c }, 0, 2000, 5).signals);
    // Las señales por categoría no suman 98 a la vista (97 sin filtro): alguna se calla.
    expect(signals.includes(null)).toBe(true);
  });

  it('no deja ver una señal restando un periodo más corto a uno más largo', () => {
    const recent = many(72, { t: 1900, age: 1, amount: 0, weekday: 1, units: [[SHOES, 1]] }, 'n');
    const old = rec('v', { t: 1100, age: 2, amount: 1, weekday: 1, units: [[SHOES, 3], [CAFES, 2]] });
    const records = [old, ...recent];
    const short = (a: 'age' | 'amount') => crossTable(records, { a, b: null, category: 'signalsFashion' }, 1500, 2000, 5);
    const long = (a: 'age' | 'amount') => crossTable(records, { a, b: null, category: 'signalsFashion' }, 1000, 2000, 5, [1500]);
    expect(long('age').signals === null || short('age').signals === null || long('age').signals! - short('age').signals! !== 1).toBe(true);
    for (const a of ['age', 'amount'] as const) {
      long(a).cells.forEach((r, i) => {
        const s = short(a).cells[i]![0];
        if (r[0] !== null && s !== null) expect(r[0] - s === 0 || r[0] - s >= 5).toBe(true);
      });
    }
  });

  it('no deja despejar una celda sumando y restando varias filas y columnas', () => {
    const counts = [[3, 3, 1, 6, 6], [3, 3, 6, 6, 6], [6, 6, 3, 3, 6], [6, 6, 3, 3, 6], [6, 6, 6, 6, 6], [6, 6, 6, 6, 6]];
    let n = 0;
    const records = counts.flatMap((row, age) => row.flatMap((c, amount) => Array.from({ length: c }, () => rec(`x${n++}`, { age, amount }))));
    const t = crossTable(records, { a: 'age', b: 'amount', category: null }, 0, 2000, 5);
    const hiddenIn = (cells: (number | null)[], real: number[]) => cells.reduce<number>((s, v, j) => s + (v === null ? real[j]! : 0), 0);
    const rows01 = hiddenIn(t.cells[0]!, counts[0]!) + hiddenIn(t.cells[1]!, counts[1]!);
    const col = (j: number) => t.cells.map(r => r[j]!);
    const realCol = (j: number) => counts.map(r => r[j]!);
    const cols01 = hiddenIn(col(0), realCol(0)) + hiddenIn(col(1), realCol(1));
    // Antes, filas 0 y 1 menos columnas 0 y 1 daba la celda (0, 2), que tiene 1.
    expect(t.cells[0]![2]).toBeNull();
    expect(rows01 - cols01 === 1 && t.cells.slice(2).every(r => r[0] !== null && r[1] !== null)).toBe(false);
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

  it('guardan hasta qué bloque se miró todo, y un fichero sin él da null', () => {
    expect(parseRecordsFile(serializeRecords('0xabc', records, 42), '0xabc')).toEqual({ records, coveredTo: 42 });
    const text = JSON.stringify({ version: 1, contractAddress: '0xabc', records });
    expect(parseRecordsFile(text, '0xabc')).toEqual({ records, coveredTo: null });
  });
});
