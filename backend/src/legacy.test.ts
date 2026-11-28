// La base histórica del Mercado (legacy.ts): lo que se lee del programa de una
// transacción del contrato anterior, lo que se genera de cada señal y cómo se
// junta con el contrato propio.
import { describe, expect, it } from 'vitest';
import type { AegisState } from './contract.js';
import { BAND_FIELDS, crossTable } from './crosses.js';
import {
  BACKFILL_FIRST_DAY, addDayUnits, addLedgerCounts, buildLegacy, daySignals, denseStartDay, generatedPerDay, generatedSignals, legacyChanges, mergeRecent, mergeSnapshots,
  overLegacy, parseLegacyRead, programIncrements, serializeLegacyRead, signalUnits, weekdayOfDay, withAttributes,
  type LegacyRecord, type LegacySignal,
} from './legacy.js';
import { DAY_MS, HOUR_MS, SUBCATEGORY_FIELDS, ZERO_COUNTERS, buildHistory, purchaseDayOf, purchaseDayStart, type Snapshot } from './series.js';

const SHOES = SUBCATEGORY_FIELDS.indexOf('signalsShoes');
const CAFES = SUBCATEGORY_FIELDS.indexOf('signalsCafes');
const COMPUTER = SUBCATEGORY_FIELDS.indexOf('signalsComputer');
const GAMING = SUBCATEGORY_FIELDS.indexOf('signalsGaming');
const TOOLS = SUBCATEGORY_FIELDS.indexOf('signalsTools');
const TOPS = SUBCATEGORY_FIELDS.indexOf('signalsTops');
const OTHER = SUBCATEGORY_FIELDS.indexOf('signalsOther');

// --- El programa de una transacción ---

/** Una clave del camino de un `idx`, como la da el ledger: el 0 va vacío. */
const key = (n: number) => ({ tag: 'value', value: { value: [n === 0 ? new Uint8Array() : new Uint8Array([n])], alignment: [] } });
/** Las tres operaciones de `contador.increment(n)` en el contrato anterior. */
const increment = (group: number, cell: number, n: number) => [
  { idx: { cached: false, pushPath: true, path: [key(group), key(cell)] } },
  { addi: { immediate: n } },
  { ins: { cached: true, n: 2 } },
];
/** El principio de submitPurchase: comprueba el recibo sellado y lo apunta como usado, sin sumar nada. */
const USE_RECEIPT = [
  { dup: { n: 0 } },
  { idx: { cached: false, pushPath: false, path: [key(2), key(13)] } },
  { push: { storage: false, value: {} } },
  'member',
  { popeq: { cached: true, result: {} } },
  { idx: { cached: false, pushPath: true, path: [key(2), key(14)] } },
  { push: { storage: false, value: {} } },
  { push: { storage: true, value: { tag: 'null' } } },
  { ins: { cached: false, n: 1 } },
  { ins: { cached: true, n: 2 } },
];

describe('programIncrements y signalUnits', () => {
  it('lee de un submitPurchase las unidades de cada subcategoría', () => {
    // Moda (grupo 0, celda 1) y zapatos (grupo 1, celda 5) suben 2; el total (grupo 2, celda 8), 2.
    const program = [...USE_RECEIPT, ...increment(0, 1, 2), ...increment(1, 5, 2), { noop: { n: 120 } }, ...increment(2, 8, 2)];
    const increments = programIncrements(program);
    expect([...increments]).toEqual([[1, 2], [12, 2], [30, 2]]);
    expect(signalUnits(increments)).toEqual([[SHOES, 2]]);
  });

  it('junta dos líneas de la misma subcategoría y ordena por subcategoría', () => {
    const program = [
      ...increment(0, 1, 1), ...increment(1, 6, 1), ...increment(2, 8, 1),
      ...increment(0, 1, 2), ...increment(1, 5, 2), ...increment(2, 8, 2),
      ...increment(0, 1, 1), ...increment(1, 6, 1), ...increment(2, 8, 1),
    ];
    expect(signalUnits(programIncrements(program))).toEqual([[SHOES, 2], [TOPS, 2]]);
  });

  it('cuenta "otros" una sola vez: es a la vez categoría y subcategoría', () => {
    expect(signalUnits(programIncrements([...increment(0, 5, 3), ...increment(2, 8, 3)]))).toEqual([[OTHER, 3]]);
  });

  it('un addi sin camino a un contador no cuenta', () => {
    const program = [{ idx: { cached: false, pushPath: false, path: [key(0), key(1)] } }, { addi: { immediate: 5 } }, ...increment(0, 1, 1), { addi: { immediate: 7 } }];
    expect([...programIncrements(program)]).toEqual([[1, 1]]);
  });

  it('no es una señal: una carga de demo, algo que no suma unidades o un total que no cuadra', () => {
    const seed = [...increment(1, 5, 300), ...increment(0, 1, 300), ...increment(2, 8, 300), ...increment(2, 10, 1)];
    expect(signalUnits(programIncrements(seed))).toBeNull();
    expect(signalUnits(programIncrements(USE_RECEIPT))).toBeNull();
    expect(signalUnits(programIncrements([...increment(1, 5, 2), ...increment(2, 8, 3)]))).toBeNull();
  });
});

// --- Lo generado de cada señal ---

const T0 = Date.UTC(2026, 9, 15, 10);
const signal = (id: string, units: [number, number][], t = T0): LegacySignal => ({ id, h: 100, t, units });
/** Muchas señales iguales salvo el identificador, repartidas en cuatro semanas. */
const many = (units: [number, number][], n = 1500) =>
  Array.from({ length: n }, (_, i) => withAttributes(signal(`s${i}`, units, T0 + (i % 28) * DAY_MS)));
const share = (records: LegacyRecord[], test: (r: LegacyRecord) => boolean) => records.filter(test).length / records.length;

describe('withAttributes', () => {
  it('da siempre lo mismo para la misma señal, y otra cosa para otra', () => {
    const a = withAttributes(signal('3000:abcd', [[SHOES, 1]]));
    expect(withAttributes(signal('3000:abcd', [[SHOES, 1]]))).toEqual(a);
    const others = Array.from({ length: 30 }, (_, i) => withAttributes(signal(`3000:${i}`, [[SHOES, 1]])));
    expect(new Set(others.map((r) => `${r.amount}:${r.weekday}:${r.age}:${r.avg}`)).size).toBeGreaterThan(5);
  });

  it('conserva lo leído de la cadena y solo da tramos que existen', () => {
    for (const r of many([[SHOES, 1], [TOPS, 2]], 400)) {
      expect(r.h).toBe(100);
      expect(r.units).toEqual([[SHOES, 1], [TOPS, 2]]);
      expect(r.amount).toBeGreaterThanOrEqual(-1);
      expect(r.amount).toBeLessThan(BAND_FIELDS.amount.length);
      expect(r.age).toBeGreaterThanOrEqual(-1);
      expect(r.age).toBeLessThan(BAND_FIELDS.age.length);
      expect(r.avg).toBeGreaterThanOrEqual(-1);
      expect(r.avg).toBeLessThan(BAND_FIELDS.avg.length);
    }
  });

  it('la fecha de compra es el día de la señal o hasta 6 antes, y el día de la semana es el suyo', () => {
    const records = many([[CAFES, 1]], 400);
    for (const r of records) {
      if (r.day === -1) {
        expect(r.weekday).toBe(-1);
        continue;
      }
      const lag = purchaseDayOf(r.t) - r.day;
      expect(lag).toBeGreaterThanOrEqual(0);
      expect(lag).toBeLessThanOrEqual(6);
      expect(r.weekday).toBe(weekdayOfDay(r.day));
    }
    // El 15-10-2026 es jueves (4), en hora UTC+1.
    expect(weekdayOfDay(purchaseDayOf(T0))).toBe(4);
  });

  it('cada cosa la comparten bastantes, pero no todos', () => {
    const records = many([[SHOES, 1]]);
    for (const shared of [share(records, (r) => r.amount >= 0), share(records, (r) => r.day >= 0), share(records, (r) => r.age >= 0), share(records, (r) => r.avg >= 0)]) {
      expect(shared).toBeGreaterThan(0.35);
      expect(shared).toBeLessThan(0.95);
    }
  });

  it('el importe va con el producto: un café casi nunca pasa de 20 euros y un ordenador casi siempre pasa de 300', () => {
    const cafes = many([[CAFES, 1]]).filter((r) => r.amount >= 0);
    const computers = many([[COMPUTER, 1]]).filter((r) => r.amount >= 0);
    expect(share(cafes, (r) => r.amount === 0)).toBeGreaterThan(0.9);
    expect(share(computers, (r) => r.amount === 4)).toBeGreaterThan(0.85);
  });

  it('la edad va con el producto: los videojuegos los compra gente más joven que las herramientas', () => {
    const mean = (records: LegacyRecord[]) => {
      const shared = records.filter((r) => r.age >= 0);
      return shared.reduce((sum, r) => sum + r.age, 0) / shared.length;
    };
    expect(mean(many([[GAMING, 1]]))).toBeLessThan(mean(many([[TOOLS, 1]])) - 1);
  });

  it('hay semana: la moda se compra más en sábado que en martes', () => {
    const bought = many([[TOPS, 1]], 3000).filter((r) => r.weekday >= 0);
    expect(share(bought, (r) => r.weekday === 6)).toBeGreaterThan(1.5 * share(bought, (r) => r.weekday === 2));
  });

  it('con el tiempo se comparte más', () => {
    const early = Array.from({ length: 1500 }, (_, i) => withAttributes(signal(`e${i}`, [[SHOES, 1]], purchaseDayStart(BACKFILL_FIRST_DAY) + i * 1000)));
    const late = Array.from({ length: 1500 }, (_, i) => withAttributes(signal(`l${i}`, [[SHOES, 1]], purchaseDayStart(BACKFILL_FIRST_DAY + 150) + i * 1000)));
    expect(share(late, (r) => r.age >= 0)).toBeGreaterThan(share(early, (r) => r.age >= 0) + 0.05);
  });
});

// --- Las señales generadas ---

const FIRST = BACKFILL_FIRST_DAY;
const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

describe('daySignals', () => {
  const day = FIRST + 20;
  const signals = daySignals(day, 120);

  it('da siempre lo mismo, y la n-ésima de un día es la misma se pidan las que se pidan', () => {
    expect(daySignals(day, 120)).toEqual(signals);
    expect(daySignals(day, 50)).toEqual(signals.slice(0, 50));
    expect(daySignals(day, 0)).toEqual([]);
  });

  it('cada señal cae en su día, con identificador único y productos que existen', () => {
    expect(new Set(signals.map((s) => s.id)).size).toBe(signals.length);
    for (const s of signals) {
      expect(s.id.startsWith(`syn:${day}:`)).toBe(true);
      expect(purchaseDayOf(s.t)).toBe(day);
      expect(s.h).toBe(0);
      expect(s.units.length).toBeGreaterThan(0);
      expect(s.units.length).toBeLessThanOrEqual(3);
      for (const [sub, qty] of s.units) {
        expect(sub).toBeGreaterThanOrEqual(0);
        expect(sub).toBeLessThan(SUBCATEGORY_FIELDS.length);
        expect(qty).toBeGreaterThanOrEqual(1);
        expect(qty).toBeLessThanOrEqual(9);
      }
    }
  });
});

describe('generatedPerDay', () => {
  // Cuatro meses sin nada leído: todo generado.
  const days = 120;
  const plain = generatedPerDay([], FIRST, FIRST + days - 1);
  const counts = Array.from({ length: days }, (_, i) => plain.get(FIRST + i)!);

  it('cada día tiene un volumen creíble: unas 100 al principio y de 150 a 400 a los tres meses', () => {
    for (const n of counts.slice(0, 14)) {
      expect(n).toBeGreaterThan(70);
      expect(n).toBeLessThan(200);
    }
    for (const n of counts.slice(70, 95)) {
      expect(n).toBeGreaterThan(150);
      expect(n).toBeLessThan(400);
    }
    const lastWeeks = counts.slice(78, 92);
    expect(sum(lastWeeks) / lastWeeks.length).toBeGreaterThan(200);
    expect(sum(lastWeeks) / lastWeeks.length).toBeLessThan(300);
  });

  it('crece despacio, con más en sábado que en martes y sin dos días seguidos iguales', () => {
    expect(sum(counts.slice(-14))).toBeGreaterThan(1.5 * sum(counts.slice(0, 14)));
    // De una semana a la siguiente cambia poco.
    for (let w = 4; w + 14 <= days; w += 7) {
      const ratio = sum(counts.slice(w + 7, w + 14)) / sum(counts.slice(w, w + 7));
      expect(ratio).toBeGreaterThan(0.85);
      expect(ratio).toBeLessThan(1.2);
    }
    const byWeekday = (weekday: number) => sum(counts.filter((_, i) => weekdayOfDay(FIRST + i) === weekday));
    expect(byWeekday(6)).toBeGreaterThan(1.3 * byWeekday(2));
    expect(new Set(counts).size).toBeGreaterThan(days / 2);
  });

  it('las leídas de un día cuentan: entre las dos llegan a lo mismo', () => {
    const day = FIRST + 30;
    const read = Array.from({ length: 60 }, (_, n) => ({ id: `r${n}`, h: 1, t: purchaseDayStart(day) + n * 60_000, units: [[SHOES, 1]] as [number, number][] }));
    expect(generatedPerDay(read, day, day).get(day)! + 60).toBe(plain.get(day)!);
    expect(generatedPerDay(read, day + 1, day + 1).get(day + 1)).toBe(plain.get(day + 1));
  });

  it('un pico de las leídas no domina: suben un poco los días de antes y bajan los de después, sin hundirse', () => {
    const peak = FIRST + 40;
    const read = Array.from({ length: 800 }, (_, n) => ({ id: `p${n}`, h: 1, t: purchaseDayStart(peak) + n * 60_000, units: [[CAFES, 1]] as [number, number][] }));
    const shaped = generatedPerDay(read, FIRST, FIRST + days - 1);
    expect(shaped.get(peak)).toBe(0);
    expect(shaped.get(peak - 1)!).toBeGreaterThan(plain.get(peak - 1)!);
    for (let d = peak + 1; d <= peak + 21; d++) {
      expect(shaped.get(d)!).toBeLessThanOrEqual(plain.get(d)!);
      expect(shaped.get(d)!).toBeGreaterThan(0.2 * plain.get(d)!);
    }
    // El mes alrededor del pico suma bastante menos que con el pico entero encima.
    const month = (map: Map<number, number>) => sum(Array.from({ length: 30 }, (_, i) => map.get(peak - 8 + i)!));
    expect(month(shaped) + 800).toBeLessThan(month(plain) + 0.6 * 800);
    // Lejos del pico, nada cambia.
    expect(shaped.get(peak + 40)).toBe(plain.get(peak + 40));
  });
});

/** Señales leídas de la cadena: 60 al día durante 3 días, a partir de 40 días después del primer día generado. */
function chainSignals(): LegacySignal[] {
  const start = purchaseDayStart(FIRST + 40);
  const out: LegacySignal[] = [];
  for (let day = 0; day < 3; day++) {
    for (let n = 0; n < 60; n++) {
      const units: [number, number][] = n % 3 === 0 ? [[SHOES, 1], [TOPS, 2]] : n % 3 === 1 ? [[CAFES, 1]] : [[OTHER, 1], [COMPUTER, 1]];
      out.push({ id: `${1000 + day * 100 + n}:aa${n}`, h: 1000 + day * 100 + n, t: start + day * DAY_MS + n * 20 * 60_000, units });
    }
  }
  return out;
}

describe('generatedSignals', () => {
  const read = chainSignals();
  // A las 10:30 (UTC+1) del día 92, unos tres meses después del primero.
  const until = purchaseDayStart(FIRST + 92) + 10.5 * HOUR_MS;
  const generated = generatedSignals(read, until);

  it('van del primer día hasta el instante pedido, sin incluirlo, y siguen después de lo leído', () => {
    expect(purchaseDayOf(generated[0]!.t)).toBe(FIRST);
    expect(generated.every((s) => s.t < until)).toBe(true);
    expect(Math.max(...generated.map((s) => purchaseDayOf(s.t)))).toBe(FIRST + 92);
    const lastRead = Math.max(...read.map((s) => purchaseDayOf(s.t)));
    expect(generated.filter((s) => purchaseDayOf(s.t) > lastRead).length).toBeGreaterThan(40 * 150);
  });

  it('del día en curso solo las que ya tocaba publicar, y con el tiempo se suman sin cambiar las de antes', () => {
    const today = generated.filter((s) => purchaseDayOf(s.t) === FIRST + 92);
    const whole = generatedPerDay(read, FIRST + 92, FIRST + 92).get(FIRST + 92)!;
    expect(today.length).toBeGreaterThan(0.1 * whole);
    expect(today.length).toBeLessThan(0.6 * whole);

    const later = generatedSignals(read, until + 3 * HOUR_MS);
    expect(later.length).toBeGreaterThan(generated.length);
    const byId = new Map(later.map((s) => [s.id, s]));
    for (const s of generated) expect(byId.get(s.id)).toEqual(s);
    expect(generatedSignals(read, until)).toEqual(generated);

    // Días después, el día de hoy ya está entero.
    const days = generatedSignals(read, until + 5 * DAY_MS);
    expect(days.filter((s) => purchaseDayOf(s.t) === FIRST + 92)).toHaveLength(whole);
  });

  it('sin ningún día con actividad regular no genera nada', () => {
    expect(generatedSignals(read.slice(0, 10), until)).toEqual([]);
  });
});

describe('denseStartDay', () => {
  it('es el primer día con actividad regular; null si ninguno llega', () => {
    const day = purchaseDayOf(T0);
    const sparse = [signal('a', [[SHOES, 1]], T0 - 5 * DAY_MS), signal('b', [[SHOES, 1]], T0 - 5 * DAY_MS)];
    const dense = Array.from({ length: 6 }, (_, i) => signal(`d${i}`, [[SHOES, 1]], T0 + i * 1000));
    const later = Array.from({ length: 9 }, (_, i) => signal(`l${i}`, [[SHOES, 1]], T0 + DAY_MS + i * 1000));
    expect(denseStartDay([...sparse, ...later, ...dense], 5)).toBe(day);
    expect(denseStartDay(sparse, 5)).toBeNull();
  });
});

// --- La base ---

const sumOf = (state: AegisState, fields: readonly (keyof AegisState)[]) => fields.reduce((total, f) => total + state[f], 0n);
const CATEGORY_FIELDS = ['signalsElectronics', 'signalsFashion', 'signalsFood', 'signalsSports', 'signalsHome', 'signalsOther'] as const;

describe('buildLegacy', () => {
  const signals = chainSignals();
  const until = purchaseDayStart(FIRST + 92) + 10.5 * HOUR_MS;
  const data = buildLegacy(signals, 190, until);
  const generated = data.records.filter((r) => r.h === 0);
  const read = data.records.filter((r) => r.h !== 0);

  it('lleva las leídas tal cual y las generadas hasta el instante pedido, por orden de tiempo', () => {
    expect(read).toEqual(signals.map(withAttributes));
    expect(generated.map(({ id, h, t, units }) => ({ id, h, t, units }))).toEqual(
      [...generatedSignals(signals, until)].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)),
    );
    expect(data.records.map((r) => r.t)).toEqual([...data.records.map((r) => r.t)].sort((a, b) => a - b));
  });

  it('sin ningún día con actividad regular no genera', () => {
    const few = buildLegacy(signals.slice(0, 10), 12, until);
    expect(few.records).toHaveLength(10);
    expect(few.published).toBe(10n);
    expect(few.sealed).toBe(12n);
  });

  it('da lo mismo en cada arranque, y más tarde lo mismo y algo más', () => {
    expect(buildLegacy(chainSignals(), 190, until)).toEqual(data);
    const later = buildLegacy(chainSignals(), 190, until + 2 * HOUR_MS);
    expect(later.records.length).toBeGreaterThan(data.records.length);
    expect(later.records.slice(0, data.records.length).filter((r) => r.t < until)).toEqual(data.records);
    expect(later.totals.totalSignals).toBeGreaterThan(data.totals.totalSignals);
  });

  it('los contadores cuadran con las señales: unidades, categorías y tramos', () => {
    const units = data.records.reduce((total, r) => total + r.units.reduce((a, [, q]) => a + q, 0), 0);
    expect(data.totals.totalSignals).toBe(BigInt(units));
    expect(sumOf(data.totals, SUBCATEGORY_FIELDS)).toBe(BigInt(units));
    expect(sumOf(data.totals, CATEGORY_FIELDS)).toBe(BigInt(units));
    for (const family of ['amount', 'weekday', 'age', 'avg'] as const) {
      expect(sumOf(data.totals, BAND_FIELDS[family])).toBe(BigInt(data.records.filter((r) => r[family] >= 0).length));
    }
    expect(data.totals.isSeeded).toBe(0n);
    expect(data.totals.campaignCount).toBe(0n);
  });

  it('guarda una instantánea por hora con señales, acumulada y sin cargas de demo', () => {
    const hours = new Set(data.records.map((r) => Math.floor(r.t / HOUR_MS)));
    expect(data.snapshots).toHaveLength(hours.size);
    expect(data.snapshots.at(-1)!.state).toEqual(data.totals);
    expect(data.snapshots.at(-1)!.timestamp).toBe(data.records.at(-1)!.t);
    data.snapshots.forEach((s, i) => {
      expect(s.seeded).toBe(ZERO_COUNTERS);
      expect(s.exact).toBe(false);
      if (i > 0) {
        expect(s.timestamp).toBeGreaterThan(data.snapshots[i - 1]!.timestamp);
        expect(s.state.totalSignals).toBeGreaterThan(data.snapshots[i - 1]!.state.totalSignals);
      }
    });
  });

  it('las unidades por día de compra son las de quien compartió la fecha', () => {
    let units = 0n;
    data.days.forEach((row) => { units += row.reduce((a, b) => a + b, 0n); });
    const shared = data.records.filter((r) => r.day >= 0).reduce((total, r) => total + r.units.reduce((a, [, q]) => a + q, 0), 0);
    expect(units).toBe(BigInt(shared));
    expect(sumOf(data.totals, BAND_FIELDS.weekday)).toBe(BigInt(data.records.filter((r) => r.day >= 0).length));
  });

  it('cuenta las señales y los recibos sellados, también los generados', () => {
    expect(data.published).toBe(BigInt(data.records.length));
    expect(data.sealed).toBe(BigInt(190 + generated.length + Math.floor(generated.length * 3 / 100)));
    expect(data.sealed).toBeGreaterThan(data.published);
  });

  it('las últimas señales son de las leídas de la cadena, con lo que sumó cada una', () => {
    expect(data.recent).toHaveLength(20);
    expect(data.recent[0]!.height).toBe(read.at(-1)!.h);
    expect(data.recent[0]!.timestamp).toBe(read.at(-1)!.t);
    const last = legacyChanges([{ id: 'x', h: 7, t: 5, units: [[OTHER, 1], [COMPUTER, 2]], amount: 4, weekday: -1, age: 1, avg: -1, day: -1 }], 5);
    expect(last).toEqual([{
      height: 7,
      timestamp: 5,
      delta: { signalsOther: '1', signalsComputer: '2', signalsElectronics: '2', totalSignals: '3', ticketsOver300: '1', age25to34: '1' },
    }]);
  });

  it('al comparar periodos cambia poco, y no todas las categorías van en la misma dirección', () => {
    for (const range of ['7d', '30d'] as const) {
      const { totals } = buildHistory(data.snapshots, range, until);
      const change = (f: keyof AegisState) => Number(totals.current[f]) / Number(totals.previous![f]) - 1;
      expect(Math.abs(change('totalSignals'))).toBeLessThan(0.25);
      const changes = CATEGORY_FIELDS.slice(0, 5).map(change);
      expect(changes.some((c) => c > 0)).toBe(true);
      expect(changes.some((c) => c < 0)).toBe(true);
      for (const c of changes) expect(Math.abs(c)).toBeLessThan(0.5);
    }
  });

  it('con 7 días, los cruces habituales tienen la mayoría de las celdas por encima del umbral', () => {
    const from = purchaseDayStart(FIRST + 86);
    const visible = (a: 'cat' | 'sub' | 'amount' | 'age', b: 'age' | 'amount' | 'weekday' | null) => {
      const cells = crossTable(data.records, { a, b, category: null }, from, until).cells.flat();
      return cells.filter((c) => c !== null).length / cells.length;
    };
    expect(visible('cat', 'age')).toBeGreaterThan(0.5);
    expect(visible('cat', 'amount')).toBeGreaterThan(0.5);
    expect(visible('cat', 'weekday')).toBeGreaterThan(0.6);
    expect(visible('amount', 'age')).toBeGreaterThan(0.6);
    expect(visible('sub', null)).toBe(1);
  });
});

// --- Juntar la base con el contrato propio ---

const counters = (partial: Partial<AegisState>): AegisState => ({ ...ZERO_COUNTERS, ...partial });
const snap = (timestamp: number, state: Partial<AegisState>, more: Partial<Snapshot> = {}): Snapshot =>
  ({ height: 0, timestamp, state: counters(state), seeded: ZERO_COUNTERS, exact: false, ...more });

describe('overLegacy y mergeSnapshots', () => {
  const seed = counters({ totalSignals: 7253n, signalsFashion: 2578n, signalsShoes: 334n, age18to24: 900n });

  it('suma la base, quita las cargas de demo propias y deja lo que no son compras', () => {
    const totals = counters({ totalSignals: 100n, signalsFashion: 40n, signalsShoes: 10n, age18to24: 5n });
    const state = counters({ totalSignals: 7256n, signalsFashion: 2581n, signalsShoes: 337n, age18to24: 901n, isSeeded: 1n, campaignCount: 4n });
    expect(overLegacy(totals, state, seed)).toEqual(counters({
      totalSignals: 103n, signalsFashion: 43n, signalsShoes: 13n, age18to24: 6n, isSeeded: 1n, campaignCount: 4n,
    }));
  });

  it('pone las instantáneas en orden de tiempo, cada una con los contadores de las dos', () => {
    const legacy = [snap(1000, { totalSignals: 10n }), snap(3000, { totalSignals: 25n }), snap(5000, { totalSignals: 30n })];
    const own = [
      snap(2000, {}, { height: 50, exact: true }),
      snap(2500, { ...seed, isSeeded: 1n }, { height: 51, exact: true, seeded: seed }),
      snap(4000, { ...seed, isSeeded: 1n, totalSignals: 7255n, signalsShoes: 336n, signalsFashion: 2580n }, { height: 52, exact: true, seeded: seed }),
    ];
    const merged = mergeSnapshots(legacy, own);
    expect(merged.map((s) => [s.timestamp, s.height, s.state.totalSignals, s.exact])).toEqual([
      [1000, 0, 10n, false],
      [2000, 50, 10n, true],
      // La carga de demo no sube nada: solo queda apuntado que la hubo.
      [2500, 51, 10n, true],
      [3000, 51, 25n, false],
      [4000, 52, 27n, true],
      [5000, 52, 32n, false],
    ]);
    expect(merged[2]!.state.isSeeded).toBe(1n);
    expect(merged[4]!.state.signalsShoes).toBe(2n);
    for (const s of merged) expect(s.seeded).toBe(ZERO_COUNTERS);
  });

  it('con la misma hora va primero la de la base, y la propia sigue siendo exacta', () => {
    const merged = mergeSnapshots([snap(1000, { totalSignals: 10n })], [snap(1000, { totalSignals: 2n }, { height: 9, exact: true })]);
    expect(merged.map((s) => [s.state.totalSignals, s.exact])).toEqual([[10n, false], [12n, true]]);
  });

  it('las series de lo juntado no llevan cargas de demo y empiezan donde la base', () => {
    const now = Date.UTC(2026, 10, 28, 12);
    const legacy = [snap(now - 80 * DAY_MS, { totalSignals: 50n }), snap(now - 10 * DAY_MS, { totalSignals: 400n }), snap(now - 2 * DAY_MS, { totalSignals: 460n })];
    const own = [
      snap(now - DAY_MS, { ...seed, isSeeded: 1n }, { height: 51, exact: true, seeded: seed }),
      snap(now - HOUR_MS, { ...seed, isSeeded: 1n, totalSignals: 7258n }, { height: 52, exact: true, seeded: seed }),
    ];
    const history = buildHistory(mergeSnapshots(legacy, own), '7d', now);
    expect(history.since).toBe(now - 80 * DAY_MS);
    expect(history.demo).toEqual({ current: '0', previous: '0' });
    expect(history.totals.current.totalSignals).toBe('65');
    expect(history.totals.previous!.totalSignals).toBe('350');
    expect(history.current.at(-1)![1]).toBe(65);
  });

  it('sin instantáneas propias quedan las de la base, y al revés', () => {
    const legacy = [snap(1000, { totalSignals: 10n })];
    expect(mergeSnapshots(legacy, []).map((s) => s.state.totalSignals)).toEqual([10n]);
    expect(mergeSnapshots([], [snap(5, { totalSignals: 3n }, { exact: true })]).map((s) => [s.state.totalSignals, s.exact])).toEqual([[3n, true]]);
  });
});

describe('mergeRecent, addDayUnits y addLedgerCounts', () => {
  it('mezcla las últimas de las dos por hora y quita las cargas de demo', () => {
    const own = [
      { height: 52, timestamp: 4000, delta: { totalSignals: '2' } },
      { height: 51, timestamp: 2500, delta: { totalSignals: '7253', isSeeded: '1' } },
    ];
    const legacy = [{ height: 9, timestamp: 5000, delta: { totalSignals: '1' } }, { height: 8, timestamp: 3000, delta: { totalSignals: '1' } }];
    expect(mergeRecent(own, legacy, 10).map((c) => c.height)).toEqual([9, 52, 8]);
    expect(mergeRecent(own, legacy, 2).map((c) => c.height)).toEqual([9, 52]);
  });

  it('suma las unidades por día de compra de las dos', () => {
    const row = (sub: number, units: bigint) => SUBCATEGORY_FIELDS.map((_, i) => (i === sub ? units : 0n));
    const legacy = new Map([[100, row(SHOES, 5n)], [101, row(CAFES, 2n)]]);
    const own = new Map([[101, row(CAFES, 1n)], [102, row(SHOES, 4n)]]);
    const both = addDayUnits(own, legacy);
    expect(both.get(100)![SHOES]).toBe(5n);
    expect(both.get(101)![CAFES]).toBe(3n);
    expect(both.get(102)![SHOES]).toBe(4n);
    // Las de la base no se tocan, y sin propias quedan ellas.
    expect(legacy.get(101)![CAFES]).toBe(2n);
    expect(addDayUnits(null, legacy)).toBe(legacy);
    expect(addDayUnits(new Map(), legacy)).toBe(legacy);
  });

  it('suma señales y recibos sellados a los recuentos del ledger, y deja el resto', () => {
    const counts = { published: '3', sealed: '5', stores: '5', couponsIssued: '2', couponsRedeemed: '1' };
    expect(addLedgerCounts(counts, { published: 9000n, sealed: 9200n })).toEqual({
      published: '9003', sealed: '9205', stores: '5', couponsIssued: '2', couponsRedeemed: '1',
    });
  });
});

describe('serializeLegacyRead y parseLegacyRead', () => {
  const read = { coveredTo: 3612589, seenAtCovered: ['aa', 'bb'], sealed: 6573, signals: chainSignals().slice(0, 5) };

  it('lo guardado se lee igual', () => {
    expect(parseLegacyRead(serializeLegacyRead('2f11', read), '2f11')).toEqual(read);
  });

  it('lo de otro contrato o de otro formato no vale', () => {
    expect(parseLegacyRead(serializeLegacyRead('2f11', read), 'dd99')).toBeNull();
    expect(parseLegacyRead(JSON.stringify({ version: 99, contractAddress: '2f11', coveredTo: 1, seenAtCovered: [], sealed: 0, signals: [] }), '2f11')).toBeNull();
    expect(parseLegacyRead(JSON.stringify({ version: 1, contractAddress: '2f11', signals: [] }), '2f11')).toBeNull();
  });
});
