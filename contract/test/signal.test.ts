import { describe, expect, it } from 'vitest';
import { pureCircuits, Subcategory } from '../managed/aegis/contract/index.js';
import { buildReceipt } from '../receipt.js';
import {
  AGE_BANDS, AMOUNT_BAND_LIMITS, AMOUNT_BANDS, ageBand, amountBand, averageBand, averageTotal, DAY_KEY_STRIDE, dayKey, NOTHING_SHARED,
  purchaseDay, purchaseWeek, receiptTotal, signalArgsFromJSON, signalArgsToJSON, splitDayKey, submitPurchaseArgs,
  ticketBucket, weekdayOf,
} from '../signal.js';

const STORE = new Uint8Array(32).fill(7);
const NONCE = new Uint8Array(32).fill(9);

describe('tramos del importe (los mismos que el contrato)', () => {
  // Cada corte y el céntimo anterior.
  const edges = AMOUNT_BAND_LIMITS.flatMap(limit => [limit - 1n, limit]);

  it.each([0n, ...edges, 10_000_000n])('%s céntimos', cents => {
    expect(amountBand(cents)).toBe(pureCircuits.amountBand(cents));
  });

  it('cortes en 20, 50, 100 y 300 euros, tramos 1 a 5', () => {
    expect(edges.map(amountBand)).toEqual([1n, 2n, 2n, 3n, 3n, 4n, 4n, 5n]);
    expect(AMOUNT_BANDS).toBe(5);
  });

  it('el total de un recibo cuenta solo las líneas activas, como ticketBucket', () => {
    const base = buildReceipt(STORE, [
      { subcategory: Subcategory.footwear, qty: 1n, amount: 8999n },
      { subcategory: Subcategory.cafes, qty: 2n, amount: 500n },
    ], 1n, NONCE);
    const padded = { ...base, lines: base.lines.map((l, i) => (i === 5 ? { ...l, amount: 99999n } : l)) };

    expect(receiptTotal(padded)).toBe(9499n);
    expect(pureCircuits.ticketTotal(padded)).toBe(9499n);
    expect(ticketBucket(padded)).toBe(pureCircuits.ticketBucket(padded));
    expect(ticketBucket(padded)).toBe(3n);
  });
});

describe('ticket medio, calculado en el móvil', () => {
  it('la media de las compras, redondeada hacia abajo', () => {
    expect(averageTotal([1000n, 3001n])).toBe(2000n);
    expect(averageTotal([])).toBeNull();
  });

  it('es el tramo de la media de las compras del móvil', () => {
    expect(averageBand([1000n, 3000n])).toBe(2n); // 20,00
    expect(averageBand([1999n])).toBe(1n);
    expect(averageBand([30000n, 30000n, 30001n])).toBe(5n);
  });

  it('sin compras no se comparte', () => {
    expect(averageBand([])).toBe(0n);
  });
});

describe('tramo de edad declarado', () => {
  it.each([
    [17, 0n], [18, 1n], [24, 1n], [25, 2n], [34, 2n], [35, 3n], [44, 3n],
    [45, 4n], [54, 4n], [55, 5n], [64, 5n], [65, 6n], [99, 6n], [Number.NaN, 0n],
  ])('%s años -> tramo %s', (age, band) => {
    expect(ageBand(age)).toBe(band);
  });

  it('hay 6 tramos', () => {
    expect(AGE_BANDS).toBe(6);
  });
});

describe('día de la compra en UTC+1', () => {
  const at = (y: number, m: number, d: number, h: number, min = 0) => BigInt(Date.UTC(y, m, d, h, min));

  it('el 1-1-1970 en UTC+1 fue jueves, día 0 y semana 0', () => {
    expect(purchaseDay(0n)).toBe(0n);
    expect(purchaseWeek(0n)).toBe(0n);
    expect(weekdayOf(0n)).toBe(4n);
  });

  it('el cambio de día va con la hora de España', () => {
    expect(weekdayOf(at(2026, 10, 22, 22, 59))).toBe(0n); // domingo 23:59
    expect(weekdayOf(at(2026, 10, 22, 23, 0))).toBe(1n); // lunes 00:00
  });

  it('el día cambia a medianoche de España, una hora antes que en UTC', () => {
    expect(purchaseDay(at(2026, 10, 22, 22, 59))).toBe(20_779n); // domingo 22, 23:59
    expect(purchaseDay(at(2026, 10, 22, 23, 0))).toBe(20_780n); // lunes 23, 0:00
    expect(purchaseDay(at(2026, 10, 23, 22, 59))).toBe(20_780n); // lunes 23, 23:59
  });

  it('día y semana encajan con lo que comprueba el contrato', () => {
    for (const ts of [0n, at(2026, 10, 23, 20, 30), at(2026, 10, 29, 23, 59), at(2030, 0, 1, 0, 0)]) {
      const t = ts + 3_600_000n;
      const day = purchaseDay(ts);
      const week = purchaseWeek(day);
      expect(day * 86_400_000n <= t && t < (day + 1n) * 86_400_000n).toBe(true);
      expect(week * 7n <= day + 4n && day + 4n < week * 7n + 7n).toBe(true);
      expect(day + 4n - week * 7n).toBe(weekdayOf(ts));
    }
  });
});

describe('claves de unitsByDay', () => {
  const subcategories = Object.values(Subcategory).filter((v): v is number => typeof v === 'number');

  it('hay menos de 32 subcategorías: dos claves no pueden coincidir', () => {
    expect(subcategories.length).toBeLessThan(Number(DAY_KEY_STRIDE));
    const keys = new Set([20_779n, 20_780n, 20_781n].flatMap(day => subcategories.map(sub => dayKey(day, sub))));
    expect(keys.size).toBe(3 * subcategories.length);
  });

  it('día * 32 + subcategoría, y vuelta atrás', () => {
    expect(dayKey(20_780n, Subcategory.footwear)).toBe(20_780n * 32n + BigInt(Subcategory.footwear));
    expect(dayKey(0n, Subcategory.mobile)).toBe(0n);
    for (const sub of subcategories) {
      expect(splitDayKey(dayKey(20_780n, sub))).toEqual({ day: 20_780n, subcategory: sub });
    }
  });

  it('rechaza una subcategoría que se saldría de su día', () => {
    expect(() => dayKey(1n, 32)).toThrow(/subcategory/);
    expect(() => dayKey(1n, -1)).toThrow(/subcategory/);
  });
});

describe('argumentos de la señal', () => {
  it('van en el orden del circuito', () => {
    expect(submitPurchaseArgs({ shareAmount: true, shareDate: false, ageBand: 3n, avgBand: 5n })).toEqual([true, false, 3n, 5n]);
    expect(submitPurchaseArgs(NOTHING_SHARED)).toEqual([false, false, 0n, 0n]);
  });

  it('ida y vuelta por JSON', () => {
    const args = { shareAmount: true, shareDate: true, ageBand: 6n, avgBand: 1n };
    expect(signalArgsFromJSON(JSON.parse(JSON.stringify(signalArgsToJSON(args))))).toEqual(args);
  });

  it.each([
    [{ shareDate: false, ageBand: 0, avgBand: 0 }, /shareAmount/],
    [{ shareAmount: 1, shareDate: false, ageBand: 0, avgBand: 0 }, /shareAmount/],
    [{ shareAmount: false, ageBand: 0, avgBand: 0 }, /shareDate/],
    [{ shareAmount: false, shareDate: false, ageBand: 7, avgBand: 0 }, /ageBand/],
    [{ shareAmount: false, shareDate: false, ageBand: 1.5, avgBand: 0 }, /ageBand/],
    [{ shareAmount: false, shareDate: false, ageBand: 0, avgBand: 6 }, /avgBand/],
    [{ shareAmount: false, shareDate: false, ageBand: 0, avgBand: -1 }, /avgBand/],
    [null, /shareAmount/],
  ])('rechaza %j nombrando el campo', (json, error) => {
    expect(() => signalArgsFromJSON(json)).toThrow(error);
  });
});
