import { describe, expect, it } from 'vitest';
import {
  buildHistory, COUNTER_FIELDS, DATE_WINDOW_DAYS, DAY_MS, HOUR_MS, ZERO_COUNTERS, dayUnitsFrom, periodGrid, deltaCounts, parseSnapshots, purchaseDates,
  campaignPublishedAt, purchaseDayOf, purchaseDayStart, serializeSnapshots, toCounts, type Snapshot,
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
      dailyBySub: { signalsCafes: [0, 0, 0, 0, 0, 0, 2], signalsFootwear: [4, 0, 0, 0, 0, 0, 1] },
    });
    expect(dates.previous).toEqual({
      firstDay: TODAY - 13, lastDay: TODAY - 7,
      units: { signalsFootwear: '8', signalsOther: '16' }, total: '24',
      daily: [16, 0, 0, 0, 0, 0, 8],
      dailyBySub: { signalsFootwear: [0, 0, 0, 0, 0, 0, 8], signalsOther: [16, 0, 0, 0, 0, 0, 0] },
    });
  });

  it('el desglose por subcategoría suma lo mismo que los días y que las unidades', () => {
    const days = dayUnitsFrom([
      [key(TODAY, 18), 1n], [key(TODAY, 13), 2n], [key(TODAY - 6, 18), 4n], [key(TODAY - 3, 13), 5n],
    ], TODAY);
    const period = purchaseDates(days, '7d', NOW).current;
    const fields = Object.keys(period.dailyBySub) as (keyof typeof period.dailyBySub)[];
    expect([...fields].sort()).toEqual(['signalsCafes', 'signalsFootwear']);
    period.daily.forEach((d, i) => {
      expect(fields.reduce((acc, f) => acc + period.dailyBySub[f]![i]!, 0)).toBe(d);
    });
    for (const f of fields) {
      expect(period.dailyBySub[f]!.length).toBe(period.daily.length);
      expect(period.dailyBySub[f]!.reduce((a, b) => a + b, 0)).toBe(Number(period.units[f]));
    }
  });
});

describe('buildHistory: series por contador', () => {
  const NOW_MS = Date.UTC(2026, 10, 24, 12);
  const at = (ts: number, change: Partial<typeof ZERO_COUNTERS>): Snapshot => ({
    height: ts, timestamp: ts, state: { ...ZERO_COUNTERS, ...change }, seeded: ZERO_COUNTERS, exact: true,
  });
  // Contrato anterior al periodo anterior de 7 días, con señales en los dos.
  const old = [
    at(NOW_MS - 30 * DAY_MS, {}),
    at(NOW_MS - 10 * DAY_MS, { totalSignals: 1n, signalsShoes: 1n }),
    at(NOW_MS - 3 * DAY_MS, { totalSignals: 3n, signalsShoes: 3n }),
  ];

  it('da una serie por contador con un punto por instante, de cero al total del periodo', () => {
    const h = buildHistory(old, '7d', NOW_MS);
    const shoes = h.counters.current.signalsShoes!;
    expect(shoes.length).toBe(h.current.length);
    expect(shoes[0]).toBe(0);
    expect(shoes.at(-1)).toBe(Number(h.totals.current.signalsShoes));
    expect(shoes.at(-1)).toBe(2);
    expect(shoes).toEqual([...shoes].sort((a, b) => a - b));
  });

  it('omite los contadores que se quedan a cero', () => {
    const h = buildHistory(old, '7d', NOW_MS);
    expect(Object.keys(h.counters.current)).toEqual(['signalsShoes']);
    expect(h.counters.current.signalsCafes).toBeUndefined();
  });

  it('el periodo anterior tiene la misma longitud cuando el contrato es más antiguo', () => {
    const h = buildHistory(old, '7d', NOW_MS);
    expect(h.counters.previous).not.toBeNull();
    expect(h.counters.previous!.signalsShoes!.length).toBe(h.current.length);
    expect(h.counters.previous!.signalsShoes!.at(-1)).toBe(Number(h.totals.previous!.signalsShoes));
  });

  it('sin periodo anterior si el contrato es más nuevo', () => {
    const h = buildHistory([at(NOW_MS - 3 * DAY_MS, { totalSignals: 2n, signalsShoes: 2n })], '7d', NOW_MS);
    expect(h.counters.previous).toBeNull();
    expect(h.counters.current.signalsShoes?.length ?? h.current.length).toBe(h.current.length);
  });

  it('sin historial no hay series', () => {
    const h = buildHistory([], '7d', NOW_MS);
    expect(h.counters.current).toEqual({});
    expect(h.counters.previous).toBeNull();
  });
});

describe('periodGrid: tramo de las series según el periodo', () => {
  // Las 15:20 en UTC+1.
  const NOW_MS = Date.UTC(2026, 10, 24, 14, 20);
  const OLD = NOW_MS - 1000 * DAY_MS;
  const points = (g: { from: number; step: number; gridEnd: number }) => (g.gridEnd - g.from) / g.step + 1;

  it('una hora con una semana, seis con un mes y un día con tres meses y con un año',() => {
    const steps = (['7d', '30d', '90d', '365d'] as const).map((r) => periodGrid(OLD, r, NOW_MS));
    expect(steps.map((g) => g.step)).toEqual([HOUR_MS, 6 * HOUR_MS, DAY_MS, DAY_MS]);
    expect(steps.map(points)).toEqual([169, 121, 91, 366]);
  });

  it('los tramos empiezan en horas redondas de UTC+1: a las 0, 6, 12 y 18 h, y los días a medianoche', () => {
    const month = periodGrid(OLD, '30d', NOW_MS);
    expect(month.gridEnd).toBe(Date.UTC(2026, 10, 24, 11));
    expect((month.from + HOUR_MS) % (6 * HOUR_MS)).toBe(0);
    const year = periodGrid(OLD, '365d', NOW_MS);
    expect(year.gridEnd).toBe(purchaseDayStart(purchaseDayOf(NOW_MS)));
    expect(year.from).toBe(year.gridEnd - 365 * DAY_MS);
  });

  it('con un contrato más nuevo que el periodo, empieza en el tramo de su despliegue', () => {
    const since = NOW_MS - 2 * DAY_MS - 30 * 60_000;
    const g = periodGrid(since, '365d', NOW_MS);
    expect(g.step).toBe(HOUR_MS);
    expect(g.from).toBe(Math.floor(since / HOUR_MS) * HOUR_MS);
  });

  it('buildHistory dice el tramo de sus puntos', () => {
    const h = buildHistory([{ height: 1, timestamp: OLD, state: ZERO_COUNTERS, seeded: ZERO_COUNTERS, exact: true }], '30d', NOW_MS);
    expect(h.step).toBe(6 * HOUR_MS);
    expect(h.current[1]![0] - h.current[0]![0]).toBe(6 * HOUR_MS);
  });
});

describe('fecha de publicación de cada oferta', () => {
  const at = (height: number, campaignCount: bigint) => snapshot(height, { campaignCount });

  it('sin ofertas pedidas no hay fechas', () => {
    expect(campaignPublishedAt([at(1, 2n)], 0)).toEqual([]);
  });

  it('sin instantáneas todas quedan en null', () => {
    expect(campaignPublishedAt([], 3)).toEqual([null, null, null]);
  });

  it('cada oferta toma la primera instantánea que ya la cuenta', () => {
    const snaps = [at(1, 0n), at(2, 1n), at(3, 1n), at(4, 2n)];
    expect(campaignPublishedAt(snaps, 2)).toEqual([2000, 4000]);
  });

  it('varias ofertas publicadas en la misma instantánea comparten fecha', () => {
    const snaps = [at(1, 0n), at(5, 3n), at(6, 4n)];
    expect(campaignPublishedAt(snaps, 3)).toEqual([5000, 5000, 5000]);
  });

  it('con el historial compactado por horas, los saltos se reparten por instantánea', () => {
    const snaps = [at(10, 0n), at(20, 2n), at(30, 5n)];
    expect(campaignPublishedAt(snaps, 5)).toEqual([20000, 20000, 30000, 30000, 30000]);
  });

  it('las ofertas que ninguna instantánea llega a contar quedan en null al final', () => {
    const snaps = [at(1, 1n), at(2, 2n)];
    expect(campaignPublishedAt(snaps, 4)).toEqual([1000, 2000, null, null]);
  });

  it('un campaignCount mayor que count no rompe ni añade huecos', () => {
    const snaps = [at(1, 9n), at(2, 12n)];
    expect(campaignPublishedAt(snaps, 2)).toEqual([1000, 1000]);
  });
});
