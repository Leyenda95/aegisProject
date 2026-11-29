import { describe, expect, it } from 'vitest';
import {
  BAND_COUNTERS, COUNTER_FIELDS, DAY_MS, PUBLISH_DAYS, RANGE_DAYS, SUBCATEGORY_FIELDS, ZERO_COUNTERS,
  addContribution, buildHistory, campaignPublishedAt, compactSnapshots, couponMarks, laterThan, datedDelta, dayMapOf, deltaCounts, ownDayTables, parseSnapshots,
  periodDays, purchaseDates, purchaseDayOf, purchaseDayStart, serializeSnapshots, sumDays, toCounts, weekdayOfDay,
  type Contribution, type DayTable, type HistorySource, type Published, type Snapshot,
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

  it('el historial guardado conserva los recibos usados y las unidades con fecha', () => {
    const snapshots = [
      { ...snapshot(1, { totalSignals: 1n }), receipts: 1n },
      { ...snapshot(2, { totalSignals: 3n, buysFriday: 1n }), receipts: 2n, dated: [[20_000, 18, 2]] as [number, number, number][] },
    ];
    expect(parseSnapshots(serializeSnapshots(ADDRESS, snapshots))).toEqual({ contractAddress: ADDRESS, snapshots });
  });

  it('el historial guardado conserva los cupones emitidos y canjeados, y uno guardado sin ellos se sigue leyendo', () => {
    const snapshots = [
      snapshot(1, { totalSignals: 1n }),
      { ...snapshot(2, { totalSignals: 2n }), coupons: [0, 0] as const },
      { ...snapshot(3, { totalSignals: 3n }), coupons: [2, 0] as const },
      { ...snapshot(4, { totalSignals: 4n }), coupons: [2, 0] as const },
      { ...snapshot(5, { totalSignals: 5n }), coupons: [3, 1] as const },
    ];
    const text = serializeSnapshots(ADDRESS, snapshots);
    expect(parseSnapshots(text)).toEqual({ contractAddress: ADDRESS, snapshots });
    // Solo las filas donde cambian.
    expect(Object.keys(JSON.parse(text).coupons)).toEqual(['1', '2', '4']);
    const { coupons: _, ...before } = JSON.parse(text);
    expect(parseSnapshots(JSON.stringify(before))!.snapshots.every((s) => s.coupons === undefined)).toBe(true);
  });

  it('un historial guardado con otra lista de contadores, o del formato anterior, se descarta (se vuelve a cargar entero)', () => {
    const saved = JSON.parse(serializeSnapshots(ADDRESS, [snapshot(1, {})]));
    const oldFields = COUNTER_FIELDS.slice(0, 33);
    const old = { ...saved, fields: oldFields, rows: [[1, 1000, 1, -1, ...oldFields.map(() => '0')]] };
    expect(parseSnapshots(JSON.stringify(old))).toBeNull();
    expect(parseSnapshots(JSON.stringify({ ...saved, version: 1 }))).toBeNull();
  });
});

describe('día de compra', () => {
  // 23-11-2026 a las 23:30 en UTC: ya es día 24 en UTC+1.
  const NOW = Date.UTC(2026, 10, 23, 23, 30);
  const TODAY = purchaseDayOf(NOW);

  it('va en UTC+1, como en el contrato', () => {
    expect(TODAY).toBe(Math.floor(Date.UTC(2026, 10, 24) / DAY_MS));
    expect(purchaseDayStart(TODAY)).toBe(Date.UTC(2026, 10, 23, 23));
    expect(purchaseDayOf(purchaseDayStart(TODAY) - 1)).toBe(TODAY - 1);
  });

  it('el día de la semana es el del contrato: 0 domingo (el 24-11-2026 es martes)', () => {
    expect(weekdayOfDay(TODAY)).toBe(2);
    expect(weekdayOfDay(0)).toBe(4);
  });
});

// --- La regla de los días de compra ---

const SHOES = SUBCATEGORY_FIELDS.indexOf('signalsShoes');
const CAFES = SUBCATEGORY_FIELDS.indexOf('signalsCafes');
const band = (field: typeof BAND_COUNTERS[number]) => BAND_COUNTERS.indexOf(field);
const DAY = 20_000;

/** Una señal: `units` como [subcategoría, unidades], sus tramos y, si la compartió, su día de compra. */
function signal(pubDay: number, units: [number, number][], opts: { day?: number; bands?: (typeof BAND_COUNTERS[number])[] } = {}): Contribution {
  const u = SUBCATEGORY_FIELDS.map(() => 0);
  for (const [s, q] of units) u[s] += q;
  const b = BAND_COUNTERS.map(() => 0);
  for (const f of opts.bands ?? []) b[band(f)] += 1;
  const dated = opts.day !== undefined;
  if (dated) b[band('buysSunday') + weekdayOfDay(opts.day!)] += 1;
  return {
    day: pubDay, units: u, signals: 1, datedSignals: dated ? 1 : 0, bands: b,
    dated: dated ? units.map(([s, q]) => [opts.day!, s, q] as const) : [],
  };
}

/** Una fuente con estas aportaciones, cada una publicada en su instante `t`. */
function sourceOf(published: Published[], since: number | null, opts: { demo?: boolean } = {}): HistorySource {
  const sorted = [...published].sort((a, b) => a.t - b.t);
  const table: DayTable = new Map();
  for (const p of sorted) addContribution(table, p.contribution);
  return {
    table, demo: opts.demo ? table : null, since,
    publishedAfter: (time) => laterThan(sorted, time).map((p) => p.contribution),
  };
}

/** Publicada a las `hour` (UTC+1) de su día de publicación. */
const published = (contribution: Contribution, hour = 10): Published => ({ t: purchaseDayStart(contribution.day) + hour * 3_600_000, contribution });

const unitsOn = (table: DayTable, day: number, sub = SHOES) => table.get(day)?.units[sub] ?? 0;
const sumAll = (table: DayTable, pick: (row: { units: number[]; bands: number[]; signals: number }) => number) =>
  [...table.values()].reduce((acc, row) => acc + pick(row), 0);

describe('addContribution: cada compra en su día de compra', () => {
  it('una señal con fecha cuenta entera en su día de compra, no en el de publicación', () => {
    const table: DayTable = new Map();
    addContribution(table, signal(DAY, [[SHOES, 3]], { day: DAY - 4, bands: ['tickets50to100'] }));
    expect([...table.keys()]).toEqual([DAY - 4]);
    const row = table.get(DAY - 4)!;
    expect(row.units[SHOES]).toBe(3);
    expect(row.signals).toBe(1);
    expect(row.bands[band('tickets50to100')]).toBe(1);
    expect(row.bands[band('buysSunday') + weekdayOfDay(DAY - 4)]).toBe(1);
  });

  it('una señal sin fecha se reparte a partes iguales entre el día de publicación y los 6 anteriores', () => {
    const table: DayTable = new Map();
    addContribution(table, signal(DAY, [[SHOES, 7], [CAFES, 14]], { bands: ['age25to34'] }));
    expect([...table.keys()].sort((a, b) => a - b)).toEqual(Array.from({ length: PUBLISH_DAYS }, (_, i) => DAY - 6 + i));
    for (let d = DAY - 6; d <= DAY; d++) {
      expect(unitsOn(table, d)).toBeCloseTo(1);
      expect(unitsOn(table, d, CAFES)).toBeCloseTo(2);
      expect(table.get(d)!.signals).toBeCloseTo(1 / 7);
      expect(table.get(d)!.bands[band('age25to34')]).toBeCloseTo(1 / 7);
    }
    // Nada después del día de publicación ni antes de su semana.
    expect(table.has(DAY + 1)).toBe(false);
    expect(table.has(DAY - 7)).toBe(false);
  });

  it('se conservan los totales: unidades, señales y tramos', () => {
    const table: DayTable = new Map();
    addContribution(table, signal(DAY, [[SHOES, 5]], { bands: ['tickets20to50', 'avgOver300'] }));
    addContribution(table, signal(DAY + 2, [[SHOES, 2], [CAFES, 1]], { day: DAY - 10, bands: ['tickets20to50'] }));
    expect(sumAll(table, (r) => r.units.reduce((a, b) => a + b, 0))).toBeCloseTo(8);
    expect(sumAll(table, (r) => r.signals)).toBeCloseTo(2);
    expect(sumAll(table, (r) => r.bands[band('tickets20to50')]!)).toBeCloseTo(2);
    expect(sumAll(table, (r) => r.bands[band('avgOver300')]!)).toBeCloseTo(1);
    const weekdays = sumAll(table, (r) => r.bands.slice(band('buysSunday'), band('buysSunday') + 7).reduce((a, b) => a + b, 0));
    expect(weekdays).toBeCloseTo(2);
  });

  it('una señal sin fecha suma 1/7 a cada día de la semana (cuándo se compra)', () => {
    const table: DayTable = new Map();
    addContribution(table, signal(DAY, [[SHOES, 1]]));
    const sum = sumDays(table, DAY - 6, DAY);
    for (let w = 0; w < 7; w++) expect(sum.bands[band('buysSunday') + w]).toBeCloseTo(1 / 7);
  });

  it('con varias señales en una transacción, las fechadas van a su día y el resto se reparte', () => {
    const table: DayTable = new Map();
    // Dos señales: una con 2 zapatos fechados el día DAY - 2 y otra con 7 cafés sin fecha.
    const u = SUBCATEGORY_FIELDS.map(() => 0);
    u[SHOES] = 2;
    u[CAFES] = 7;
    const b = BAND_COUNTERS.map(() => 0);
    b[band('buysSunday') + weekdayOfDay(DAY - 2)] = 1;
    addContribution(table, { day: DAY, units: u, dated: [[DAY - 2, SHOES, 2]], signals: 2, datedSignals: 1, bands: b });
    expect(unitsOn(table, DAY - 2)).toBe(2);
    expect(unitsOn(table, DAY - 1)).toBe(0);
    for (let d = DAY - 6; d <= DAY; d++) expect(unitsOn(table, d, CAFES)).toBeCloseTo(1);
    expect(table.get(DAY - 2)!.signals).toBeCloseTo(1 + 1 / 7);
    expect(table.get(DAY)!.signals).toBeCloseTo(1 / 7);
  });

  it('una carga de datos de demo no tiene señales: se reparte toda por la semana de publicación', () => {
    const table: DayTable = new Map();
    const u = SUBCATEGORY_FIELDS.map(() => 0);
    u[SHOES] = 70;
    const b = BAND_COUNTERS.map(() => 0);
    b[band('buysMonday')] = 14;
    addContribution(table, { day: DAY, units: u, dated: [], signals: 0, datedSignals: 0, bands: b, seed: true });
    for (let d = DAY - 6; d <= DAY; d++) {
      expect(unitsOn(table, d)).toBeCloseTo(10);
      expect(table.get(d)!.bands[band('buysMonday')]).toBeCloseTo(2);
      expect(table.get(d)!.signals).toBe(0);
    }
  });
});

describe('unidades con fecha de cada transacción (unitsByDay)', () => {
  const key = (day: number, sub: number) => BigInt(day) * 32n + BigInt(sub);

  it('datedDelta da lo que sumó cada clave', () => {
    const before = new Map([[key(DAY, SHOES), 2n]]);
    expect(datedDelta(before, [[key(DAY, SHOES), 5n], [key(DAY - 3, CAFES), 1n]])).toEqual([[DAY, SHOES, 3], [DAY - 3, CAFES, 1]]);
    expect(datedDelta(before, [[key(DAY, SHOES), 2n]])).toEqual([]);
  });

  it('dayMapOf rehace el mapa sumando lo de todas las instantáneas', () => {
    const map = dayMapOf([{ dated: [[DAY, SHOES, 2]] }, {}, { dated: [[DAY, SHOES, 1], [DAY - 1, CAFES, 4]] }]);
    expect(map).toEqual(new Map([[key(DAY, SHOES), 3n], [key(DAY - 1, CAFES), 4n]]));
  });

  it('al compactar por horas, las unidades con fecha de las quitadas pasan a la que queda', () => {
    const t = Date.UTC(2026, 10, 1, 10);
    const snaps: Snapshot[] = [
      { ...snapshot(1, {}), timestamp: t, dated: [[DAY, SHOES, 1]] },
      { ...snapshot(2, {}), timestamp: t + 60_000, dated: [[DAY, SHOES, 2], [DAY, CAFES, 1]] },
      { ...snapshot(3, {}), timestamp: t + 120_000 },
    ];
    const compacted = compactSnapshots(snaps, t + DAY_MS);
    expect(compacted).toHaveLength(1);
    expect(compacted[0]!.dated).toEqual([[DAY, SHOES, 3], [DAY, CAFES, 1]]);
    expect(dayMapOf(compacted)).toEqual(dayMapOf(snaps));
  });
});

describe('ownDayTables: lo que hizo cada transacción del contrato propio', () => {
  const T = purchaseDayStart(DAY) + 12 * 3_600_000;
  const at = (ts: number, receipts: bigint, change: Partial<typeof ZERO_COUNTERS>, dated?: [number, number, number][]): Snapshot => ({
    height: ts, timestamp: ts, state: { ...ZERO_COUNTERS, ...change }, seeded: ZERO_COUNTERS, exact: true, receipts, ...(dated ? { dated } : {}),
  });

  it('con fecha, en su día; sin ella, por la semana de publicación; las cargas de demo, aparte', () => {
    const { table, demo } = ownDayTables([
      at(T - DAY_MS, 0n, {}),
      // Señal con fecha: 3 zapatos comprados el día DAY - 3.
      at(T, 1n, { signalsShoes: 3n, signalsFashion: 3n, totalSignals: 3n, [BAND_COUNTERS[band('buysSunday') + weekdayOfDay(DAY - 3)]!]: 1n }, [[DAY - 3, SHOES, 3]]),
      // Señal sin fecha: 7 zapatos más.
      at(T + 1000, 2n, { signalsShoes: 10n, signalsFashion: 10n, totalSignals: 10n, [BAND_COUNTERS[band('buysSunday') + weekdayOfDay(DAY - 3)]!]: 1n }),
      // Carga de demo.
      at(T + 2000, 2n, { signalsShoes: 24n, signalsFashion: 24n, totalSignals: 24n, isSeeded: 1n, [BAND_COUNTERS[band('buysSunday') + weekdayOfDay(DAY - 3)]!]: 1n }),
    ]);
    expect(unitsOn(table, DAY - 3)).toBeCloseTo(4);
    expect(unitsOn(table, DAY)).toBeCloseTo(1);
    expect(sumAll(table, (r) => r.units[SHOES]!)).toBeCloseTo(10);
    expect(sumAll(table, (r) => r.signals)).toBeCloseTo(2);
    expect(sumAll(demo, (r) => r.units[SHOES]!)).toBeCloseTo(14);
    expect(unitsOn(demo, DAY)).toBeCloseTo(2);
  });
});

// --- Las cifras de un periodo ---

describe('buildHistory: cifras por día de compra', () => {
  // Las 12:00 en UTC+1 del día NOW_DAY.
  const NOW_MS = Date.UTC(2026, 10, 24, 11);
  const NOW_DAY = purchaseDayOf(NOW_MS);
  const OLD = NOW_MS - 100 * DAY_MS;

  /** El periodo actual tiene una señal con fecha (3 zapatos hace dos días) y una sin ella publicada hoy (7 cafés). */
  function source(): HistorySource {
    return sourceOf([
      published(signal(NOW_DAY, [[SHOES, 3]], { day: NOW_DAY - 2 })),
      published(signal(NOW_DAY, [[CAFES, 7]])),
      // En el periodo anterior, lo mismo pero sin fecha: 14 zapatos publicados hace 8 días.
      published(signal(NOW_DAY - 8, [[SHOES, 14]])),
    ], OLD);
  }

  it('un punto por día de compra: lo que sube cada día es lo comprado ese día', () => {
    const h = buildHistory(source(), '7d', NOW_MS);
    expect(h.step).toBe(DAY_MS);
    expect(h.current).toHaveLength(8);
    expect(h.current[0]![0]).toBe(purchaseDayStart(NOW_DAY - 6));
    expect(h.current.at(-1)![0]).toBe(purchaseDayStart(NOW_DAY + 1));
    const perDay = h.current.slice(1).map(([, v], i) => v - h.current[i]![1]);
    expect(perDay.map((v) => Math.round(v * 1000) / 1000)).toEqual([1, 1, 1, 1, 4, 1, 1]);
  });

  it('los totales del periodo y del anterior siguen la misma regla y conservan las unidades', () => {
    const h = buildHistory(source(), '7d', NOW_MS);
    expect(h.totals.current).toMatchObject({ signalsShoes: '3', signalsCafes: '7', signalsFashion: '3', signalsFood: '7', totalSignals: '10' });
    // De los 14 zapatos sin fecha publicados hace 8 días, 2 caen el día antes del periodo anterior (el primero de su semana).
    expect(h.totals.previous).toMatchObject({ signalsShoes: '12', totalSignals: '12' });
    expect(h.previous!.at(-1)![1]).toBeCloseTo(12);
    expect(h.counters.current.signalsShoes!.at(-1)).toBeCloseTo(3);
    expect(h.counters.previous!.signalsShoes!.at(-1)).toBeCloseTo(12);
  });

  it('cuándo se compra: la señal con fecha en su día de la semana y la otra, 1/7 en cada uno', () => {
    const { bands } = sumDays(source().table, NOW_DAY - 6, NOW_DAY);
    for (let w = 0; w < 7; w++) {
      const expected = w === weekdayOfDay(NOW_DAY - 2) ? 1 + 1 / 7 : 1 / 7;
      expect(bands[band('buysSunday') + w]).toBeCloseTo(expected);
    }
    const h = buildHistory(source(), '7d', NOW_MS);
    expect(h.totals.current[BAND_COUNTERS[band('buysSunday') + weekdayOfDay(NOW_DAY - 2)]!]).toBe('1');
  });

  it('las fechas de compra dan las mismas cifras que la serie', () => {
    const src = source();
    const h = buildHistory(src, '7d', NOW_MS);
    const dates = purchaseDates(src, '7d', NOW_MS);
    expect(dates.current.firstDay).toBe(NOW_DAY - 6);
    expect(dates.current.total).toBe(h.totals.current.totalSignals);
    dates.current.daily.forEach((v, i) => expect(v).toBeCloseTo(h.current[i + 1]![1] - h.current[i]![1]));
    expect(dates.previous.total).toBe(h.totals.previous!.totalSignals);
  });

  it('las señales de cada día: la de fecha en su día, la otra 1/7 en cada uno; y las del anterior', () => {
    const h = buildHistory(source(), '7d', NOW_MS);
    expect(h.signals.current).toHaveLength(7);
    h.signals.current.forEach((n, i) => expect(n).toBeCloseTo(i === 4 ? 1 + 1 / 7 : 1 / 7, 2));
    // La de hace 8 días, sin fecha: 6/7 caen en el periodo anterior.
    expect(h.signals.previous!.reduce((a, b) => a + b, 0)).toBeCloseTo(6 / 7, 2);
  });

  it('omite los contadores que se quedan a cero', () => {
    const h = buildHistory(source(), '7d', NOW_MS);
    expect(Object.keys(h.counters.current).sort()).toEqual(['signalsCafes', 'signalsFashion', 'signalsFood', 'signalsShoes']);
  });

  it('nada en los días posteriores a hoy', () => {
    const h = buildHistory(sourceOf([published(signal(NOW_DAY, [[SHOES, 2]], { day: NOW_DAY + 1 }))], OLD), '7d', NOW_MS);
    expect(h.totals.current.totalSignals).toBe('0');
  });

  it('con un contrato más nuevo que el periodo, empieza en la semana antes de su despliegue y sin periodo anterior', () => {
    const since = NOW_MS - 2 * DAY_MS;
    const h = buildHistory(sourceOf([], since), '30d', NOW_MS);
    expect(h.from).toBe(purchaseDayStart(NOW_DAY - 2 - (PUBLISH_DAYS - 1)));
    expect(h.previous).toBeNull();
    expect(h.counters.previous).toBeNull();
    expect(periodDays(since, '30d', NOW_MS)).toEqual({ firstDay: NOW_DAY - 8, lastDay: NOW_DAY, previousFirstDay: null });
  });

  it('cada periodo son semanas enteras: el anterior empieza el mismo día de la semana', () => {
    for (const range of ['7d', '30d', '90d', '365d'] as const) {
      expect(RANGE_DAYS[range] % 7).toBe(0);
      const { firstDay, lastDay, previousFirstDay } = periodDays(NOW_MS - 800 * DAY_MS, range, NOW_MS);
      expect(lastDay - firstDay + 1).toBe(RANGE_DAYS[range]);
      expect(firstDay - previousFirstDay!).toBe(RANGE_DAYS[range]);
      expect(weekdayOfDay(previousFirstDay!)).toBe(weekdayOfDay(firstDay));
    }
  });

  it('dice lo que viene de cargas de datos de demo', () => {
    const u = SUBCATEGORY_FIELDS.map(() => 0);
    u[SHOES] = 70;
    const seed: Contribution = { day: NOW_DAY, units: u, dated: [], signals: 0, datedSignals: 0, bands: BAND_COUNTERS.map(() => 0), seed: true };
    const h = buildHistory(sourceOf([published(seed)], OLD, { demo: true }), '7d', NOW_MS);
    expect(h.demo).toEqual({ current: '70', previous: '0' });
  });

  it('sin historial no hay series', () => {
    const h = buildHistory(sourceOf([], null), '7d', NOW_MS);
    expect(h.counters.current).toEqual({});
    expect(h.counters.previous).toBeNull();
    expect(h.current).toHaveLength(8);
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

describe('comparar con el periodo anterior a igual madurez', () => {
  // Las 12:00 en UTC+1 del día NOW_DAY.
  const NOW_MS = Date.UTC(2026, 10, 24, 11);
  const NOW_DAY = purchaseDayOf(NOW_MS);
  const START = NOW_DAY - 80;

  /**
   * Un mercado quieto: cada día, a las 9, 13, 17 y 21, se publican una compra
   * con fecha de ese mismo día (2 zapatos), una con fecha del día anterior (4
   * zapatos) y una sin fecha (3 cafés). Solo lo publicado hasta ahora.
   */
  function steady(): HistorySource {
    const list: Published[] = [];
    for (let day = START; day <= NOW_DAY; day++) {
      for (const hour of [9, 13, 17, 21]) {
        for (const c of [
          signal(day, [[SHOES, 2]], { day }),
          signal(day, [[SHOES, 4]], { day: day - 1 }),
          signal(day, [[CAFES, 3]]),
        ]) {
          const p = published(c, hour);
          if (p.t <= NOW_MS) list.push(p);
        }
      }
    }
    return sourceOf(list, purchaseDayStart(START));
  }

  it('con un mercado quieto la variación es cero, en 7 y en 28 días', () => {
    const src = steady();
    for (const range of ['7d', '30d'] as const) {
      const h = buildHistory(src, range, NOW_MS);
      expect(h.totals.previous!.totalSignals).toBe(h.totals.current.totalSignals);
      expect(h.totals.previous!.signalsCafes).toBe(h.totals.current.signalsCafes);
      h.previous!.forEach(([, v], i) => expect(v).toBeCloseTo(h.current[i]![1]));
      const dates = purchaseDates(src, range, NOW_MS);
      dates.previous.daily.forEach((v, i) => expect(v).toBeCloseTo(dates.current.daily[i]!));
      // Sin igual madurez, el anterior tendría todo su velo y el último día entero: saldría a la baja.
      const { firstDay } = periodDays(src.since, range, NOW_MS);
      const complete = sumDays(src.table, firstDay - RANGE_DAYS[range], firstDay - 1).daily.reduce((a, b) => a + b, 0);
      expect(complete).toBeGreaterThan(Number(h.totals.current.totalSignals) + 1);
    }
  });

  it('del periodo anterior no cuenta lo publicado después de hace un periodo, a la misma hora', () => {
    const cut = NOW_MS - 7 * DAY_MS;
    const src = sourceOf([
      // Sin fecha, publicada hace 5 días: 5 de sus 7 días caen en el periodo anterior y 2 en el actual.
      published(signal(NOW_DAY - 5, [[CAFES, 7]])),
      // Con fecha en el periodo anterior, publicada después del corte.
      published(signal(NOW_DAY - 6, [[SHOES, 4]], { day: NOW_DAY - 10 })),
      // El último día del anterior: la de las 11 ya se sabía, la de las 15 no.
      published(signal(NOW_DAY - 7, [[SHOES, 1]], { day: NOW_DAY - 7 }), 11),
      published(signal(NOW_DAY - 7, [[SHOES, 5]], { day: NOW_DAY - 7 }), 15),
    ], NOW_MS - 100 * DAY_MS);
    expect(published(signal(NOW_DAY - 7, [], {}), 15).t).toBeGreaterThan(cut);
    const h = buildHistory(src, '7d', NOW_MS);
    expect(h.totals.previous).toMatchObject({ signalsShoes: '1', signalsCafes: '0', totalSignals: '1' });
    expect(h.previous!.at(-1)![1]).toBeCloseTo(1);
    expect(h.counters.previous!.signalsCafes).toBeUndefined();
    const dates = purchaseDates(src, '7d', NOW_MS);
    expect(dates.previous.total).toBe('1');
    expect(dates.previous.units).toEqual({ signalsShoes: '1' });
    // El periodo en curso sigue contando todo lo publicado hasta ahora.
    expect(h.totals.current.signalsCafes).toBe('2');
  });
});

describe('cuándo se emitieron y canjearon los cupones de la cadena', () => {
  const at = (height: number, coupons?: readonly [number, number]) => ({ ...snapshot(height, {}), ...(coupons ? { coupons } : {}) });

  it('una marca por cada instantánea en que cambian, con lo que han subido', () => {
    const snaps = [at(1, [0, 0]), at(2, [1, 0]), at(3, [1, 0]), at(4, [3, 1])];
    expect(couponMarks(snaps)).toEqual([{ t: 2000, issued: 1, redeemed: 0 }, { t: 4000, issued: 2, redeemed: 1 }]);
  });

  it('las de una versión anterior no los saben: lo de entonces va en la primera que sí', () => {
    const snaps = [at(1), at(2), at(3, [5, 2]), at(4, [6, 2])];
    expect(couponMarks(snaps)).toEqual([{ t: 3000, issued: 5, redeemed: 2 }, { t: 4000, issued: 1, redeemed: 0 }]);
    expect(couponMarks([at(1), at(2)])).toEqual([]);
  });
});
