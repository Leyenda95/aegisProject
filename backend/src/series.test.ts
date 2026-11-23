import { describe, expect, it } from 'vitest';
import {
  COUNTER_FIELDS, DATE_WINDOW_DAYS, DAY_MS, ZERO_COUNTERS, dayUnitsFrom, deltaCounts, parseSnapshots, purchaseDates,
  purchaseDayOf, purchaseDayStart, serializeSnapshots, toCounts, type Snapshot,
} from './series.js';

const ADDRESS = 'ab'.repeat(32);

const snapshot = (height: number, change: Partial<typeof ZERO_COUNTERS>): Snapshot => ({
  height, timestamp: height * 1000, state: { ...ZERO_COUNTERS, ...change }, seeded: ZERO_COUNTERS, exact: true,
});

describe('contadores de lo compartido', () => {
  it('van en /state, /history y /events como los de productos', () => {
    const state = { ...ZERO_COUNTERS, tickets50to100: 3n, buysSaturday: 2n, age25to34: 1n, avgOver300: 4n };
    expect(toCounts(state)).toMatchObject({ tickets50to100: '3', buysSaturday: '2', age25to34: '1', avgOver300: '4' });
    expect(deltaCounts(state, ZERO_COUNTERS)).toEqual({ tickets50to100: '3', buysSaturday: '2', age25to34: '1', avgOver300: '4' });
  });

  it('el historial guardado los conserva', () => {
    const snapshots = [snapshot(1, { totalSignals: 1n }), snapshot(2, { totalSignals: 2n, buysFriday: 1n })];
    expect(parseSnapshots(serializeSnapshots(ADDRESS, snapshots))).toEqual({ contractAddress: ADDRESS, snapshots });
  });

  it('un historial guardado con otra lista de contadores se descarta (se vuelve a cargar entero)', () => {
    const saved = JSON.parse(serializeSnapshots(ADDRESS, [snapshot(1, {})]));
    const oldFields = COUNTER_FIELDS.slice(0, 33);
    const old = { ...saved, fields: oldFields, rows: [[1, 1000, 1, ...oldFields.map(() => '0')]] };
    expect(parseSnapshots(JSON.stringify(old))).toBeNull();
  });
});

describe('unidades por fecha de compra', () => {
  // 23-11-2026 a las 23:30 en UTC: ya es día 24 en UTC+1.
  const NOW = Date.UTC(2026, 10, 23, 23, 30);
  const TODAY = purchaseDayOf(NOW);
  const key = (day: number, sub: number) => BigInt(day) * 32n + BigInt(sub);

  it('el día de compra va en UTC+1, como en el contrato', () => {
    expect(TODAY).toBe(Math.floor(Date.UTC(2026, 10, 24) / DAY_MS));
    expect(purchaseDayStart(TODAY)).toBe(Date.UTC(2026, 10, 23, 23));
    expect(purchaseDayOf(purchaseDayStart(TODAY) - 1)).toBe(TODAY - 1);
  });

  it('se queda solo con los días de la ventana y las subcategorías que existen', () => {
    const days = dayUnitsFrom([
      [key(TODAY, 0), 2n],
      [key(TODAY + 1, 1), 3n],
      [key(TODAY + 2, 1), 5n],
      [key(TODAY - DATE_WINDOW_DAYS + 1, 2), 7n],
      [key(TODAY - DATE_WINDOW_DAYS, 2), 11n],
      [key(TODAY, 30), 13n],
      [2n ** 64n - 1n, 17n],
    ], TODAY);
    expect([...days.keys()].sort((a, b) => a - b)).toEqual([TODAY - DATE_WINDOW_DAYS + 1, TODAY, TODAY + 1]);
    expect(days.get(TODAY)![0]).toBe(2n);
  });

  it('suma el periodo y el anterior por subcategoría y por día', () => {
    const days = dayUnitsFrom([
      [key(TODAY, 18), 1n], [key(TODAY, 13), 2n], [key(TODAY - 6, 18), 4n],
      [key(TODAY - 7, 18), 8n], [key(TODAY - 13, 24), 16n], [key(TODAY - 14, 0), 32n],
      [key(TODAY + 1, 0), 64n],
    ], TODAY);
    const dates = purchaseDates(days, '7d', NOW);
    expect(dates.today).toBe(TODAY);
    expect(dates.current).toEqual({
      firstDay: TODAY - 6, lastDay: TODAY,
      units: { signalsCafes: '2', signalsFootwear: '5' }, total: '7',
      daily: [4, 0, 0, 0, 0, 0, 3],
    });
    expect(dates.previous).toEqual({
      firstDay: TODAY - 13, lastDay: TODAY - 7,
      units: { signalsFootwear: '8', signalsOther: '16' }, total: '24',
      daily: [16, 0, 0, 0, 0, 0, 8],
    });
  });
});
