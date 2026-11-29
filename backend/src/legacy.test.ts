// La base histórica del Mercado (legacy.ts): lo que se lee del programa de una
// transacción del contrato anterior, lo que se genera de cada señal y cómo se
// junta con el contrato propio.
import { describe, expect, it } from 'vitest';
import type { AegisState } from './contract.js';
import { BAND_FIELDS, crossTable } from './crosses.js';
import {
  BACKFILL_FIRST_DAY, addLedgerCounts, baseVolume, blackFridayDay, buildLegacy, dayFactor, dayTarget, daySignals, denseStartDay, generatedPerDay, generatedSignals, isHoliday,
  calendarFactor, legacyChanges, marketRandom, recordContribution, mergeRecent, mergeSnapshots, overLegacy, parseLegacyRead, programIncrements, sectorOf, serializeLegacyRead, shockFactor, signalUnits,
  subcategoryFactor, weekdayOfDay, withAttributes,
  type LegacyRecord, type LegacySignal,
} from './legacy.js';
import {
  BAND_COUNTERS, DAY_MS, HOUR_MS, SUBCATEGORY_FIELDS, ZERO_COUNTERS, buildHistory, laterThan, mergeTables, ownDayTables, purchaseDayOf, purchaseDayStart,
  type DayTable, type HistorySource, type Snapshot,
} from './series.js';

const SHOES = SUBCATEGORY_FIELDS.indexOf('signalsShoes');
const CAFES = SUBCATEGORY_FIELDS.indexOf('signalsCafes');
const COMPUTER = SUBCATEGORY_FIELDS.indexOf('signalsComputer');
const GAMING = SUBCATEGORY_FIELDS.indexOf('signalsGaming');
const TOOLS = SUBCATEGORY_FIELDS.indexOf('signalsTools');
const TOPS = SUBCATEGORY_FIELDS.indexOf('signalsTops');
const OTHER = SUBCATEGORY_FIELDS.indexOf('signalsOther');
const MOBILE = SUBCATEGORY_FIELDS.indexOf('signalsMobile');
const GROCERIES = SUBCATEGORY_FIELDS.indexOf('signalsGroceries');
const RESTAURANT = SUBCATEGORY_FIELDS.indexOf('signalsRestaurant');
const OUTERWEAR = SUBCATEGORY_FIELDS.indexOf('signalsOuterwear');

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

  it('la fecha de compra es el día en que se publica la señal, y el día de la semana es el suyo', () => {
    const records = many([[CAFES, 1]], 400);
    for (const r of records) {
      if (r.day === -1) {
        expect(r.weekday).toBe(-1);
        continue;
      }
      expect(r.day).toBe(purchaseDayOf(r.t));
      expect(r.weekday).toBe(weekdayOfDay(r.day));
    }
    // El 15-10-2026 es jueves (4), en hora UTC+1.
    expect(weekdayOfDay(purchaseDayOf(T0))).toBe(4);
  });

  it('en las señales generadas la compra es del mismo día que su publicación', () => {
    const day = BACKFILL_FIRST_DAY + 60;
    const generated = daySignals(day, 300).map(withAttributes);
    expect(generated.some((r) => r.day >= 0)).toBe(true);
    for (const r of generated) {
      expect(purchaseDayOf(r.t)).toBe(day);
      if (r.day >= 0) expect(r.day).toBe(day);
    }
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

  it('hay semana: las señales generadas llevan más moda en sábado que en martes, y más restaurante en domingo', () => {
    const dayOfWeek = (weekday: number) => BACKFILL_FIRST_DAY + 90 + ((weekday - weekdayOfDay(BACKFILL_FIRST_DAY + 90) + 7) % 7);
    const count = (weekday: number, sub: number) => {
      let n = 0;
      for (let w = 0; w < 12; w++) {
        for (const s of daySignals(dayOfWeek(weekday) + 7 * w, 1500)) if (s.units.some(([u]) => u === sub)) n++;
      }
      return n;
    };
    expect(count(6, TOPS)).toBeGreaterThan(1.15 * count(2, TOPS));
    expect(count(0, RESTAURANT)).toBeGreaterThan(1.5 * count(2, RESTAURANT));
    expect(count(0, TOPS)).toBeLessThan(0.8 * count(2, TOPS));
  });

  it('un restaurante cobra más de viernes a domingo que entre semana', () => {
    const friday = BACKFILL_FIRST_DAY + 120 + ((5 - weekdayOfDay(BACKFILL_FIRST_DAY + 120) + 7) % 7);
    const mean = (day: number) => {
      const records = Array.from({ length: 800 }, (_, i) => withAttributes(signal(`r${day}:${i}`, [[RESTAURANT, 1]], purchaseDayStart(day) + 13 * HOUR_MS)))
        .filter((r) => r.amount >= 0);
      return records.reduce((a, r) => a + r.amount, 0) / records.length;
    };
    expect(mean(friday)).toBeGreaterThan(mean(friday - 3) + 0.15);
  });

  it('con el tiempo se comparte más', () => {
    const early = Array.from({ length: 1500 }, (_, i) => withAttributes(signal(`e${i}`, [[SHOES, 1]], purchaseDayStart(BACKFILL_FIRST_DAY) + i * 1000)));
    const late = Array.from({ length: 1500 }, (_, i) => withAttributes(signal(`l${i}`, [[SHOES, 1]], purchaseDayStart(BACKFILL_FIRST_DAY + 150) + i * 1000)));
    expect(share(late, (r) => r.age >= 0)).toBeGreaterThan(share(early, (r) => r.age >= 0) + 0.05);
  });
});

// --- Las señales generadas ---

const FIRST = BACKFILL_FIRST_DAY;
/** Unos seis meses después del primer día generado: cuando se monta la base. */
const TODAY = FIRST + 184;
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

describe('BACKFILL_FIRST_DAY', () => {
  it('cae seis meses antes de montar la base: tres meses tienen un periodo anterior entero', () => {
    const built = purchaseDayOf(Date.UTC(2026, 10, 28, 12));
    expect(built - FIRST).toBeGreaterThanOrEqual(2 * 90);
    expect(built - FIRST).toBeLessThan(200);
  });
});

describe('generatedPerDay', () => {
  // Seis meses y algo sin nada leído: todo generado.
  const days = 200;
  const plain = generatedPerDay([], FIRST, FIRST + days - 1);
  const counts = Array.from({ length: days }, (_, i) => plain.get(FIRST + i)!);
  const mean = (list: readonly number[]) => sum(list) / list.length;

  it('cada día tiene un volumen creíble: unas 200 al principio, unas 230 a los tres meses y unas 270 a los seis', () => {
    // Los domingos, con las tiendas cerradas, bastante menos.
    for (const n of counts.slice(0, 14)) {
      expect(n).toBeGreaterThan(90);
      expect(n).toBeLessThan(330);
    }
    expect(mean(counts.slice(85, 99))).toBeGreaterThan(190);
    expect(mean(counts.slice(85, 99))).toBeLessThan(270);
    // El día 183 es Black Friday: ese día pasa de 400.
    for (const n of counts.slice(170, 185)) {
      expect(n).toBeGreaterThan(150);
      expect(n).toBeLessThan(600);
    }
    // No exactamente 270: el nivel se mueve con el mes, la semana y el Black Friday (día 183).
    expect(mean(counts.slice(171, 185))).toBeGreaterThan(220);
    expect(mean(counts.slice(171, 185))).toBeLessThan(330);
  });

  it('crece despacio, como un mercado ya hecho, con más en sábado que en martes y sin dos días seguidos iguales', () => {
    // Seis meses después, algo más (con el Black Friday dentro), pero no el triple.
    expect(sum(counts.slice(171, 185))).toBeGreaterThan(1.2 * sum(counts.slice(0, 14)));
    expect(sum(counts.slice(171, 185))).toBeLessThan(2 * sum(counts.slice(0, 14)));
    // Tres meses suman algo más que los tres anteriores, sin escalón: del 10 al 35 % más.
    expect(sum(counts.slice(95, 185))).toBeGreaterThan(1.1 * sum(counts.slice(5, 95)));
    expect(sum(counts.slice(95, 185))).toBeLessThan(1.35 * sum(counts.slice(5, 95)));
    // Al final ya crece despacio: el último mes antes de la semana del Black Friday, poco más que el anterior.
    expect(mean(counts.slice(148, 176))).toBeLessThan(1.25 * mean(counts.slice(120, 148)));
    // De una semana a la siguiente cambia poco, sin saltos (tampoco donde empezaba antes la base, 92 días después).
    for (let w = 4; w + 14 <= days; w += 7) {
      const ratio = sum(counts.slice(w + 7, w + 14)) / sum(counts.slice(w, w + 7));
      expect(ratio).toBeGreaterThan(0.85);
      expect(ratio).toBeLessThan(1.3);
    }
    const byWeekday = (weekday: number) => sum(counts.filter((_, i) => weekdayOfDay(FIRST + i) === weekday));
    expect(byWeekday(6)).toBeGreaterThan(1.3 * byWeekday(2));
    expect(new Set(counts).size).toBeGreaterThan(days / 2);
  });

  it('el ruido de cada día es pequeño: el mismo día de la semana apenas se aparta de su volumen', () => {
    for (let weekday = 0; weekday < 7; weekday++) {
      const ratios = Array.from({ length: 50 }, (_, i) => FIRST + 150 + i)
        .filter((d) => weekdayOfDay(d) === weekday)
        .map((d) => dayTarget(d) / (baseVolume(d) * dayFactor(d)));
      expect(Math.max(...ratios) / Math.min(...ratios)).toBeLessThan(1.1);
    }
  });

  it('las leídas de un día cuentan: entre las dos llegan a lo mismo', () => {
    const day = FIRST + 130;
    const read = Array.from({ length: 60 }, (_, n) => ({ id: `r${n}`, h: 1, t: purchaseDayStart(day) + n * 60_000, units: [[SHOES, 1]] as [number, number][] }));
    expect(generatedPerDay(read, day, day).get(day)! + 60).toBe(plain.get(day)!);
    expect(generatedPerDay(read, day + 1, day + 1).get(day + 1)).toBe(plain.get(day + 1));
  });

  it('un pico de las leídas no domina: suben un poco los días de antes y bajan los de después, sin hundirse', () => {
    const peak = FIRST + 140;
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

// --- El calendario del mercado (ver docs/investigacion-mercado.md) ---

/** Día de compra de una fecha (mes 1..12). */
const dayOf = (year: number, month: number, date: number) => purchaseDayOf(Date.UTC(year, month - 1, date, 12));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const avg = (list: readonly number[]) => list.reduce((a, b) => a + b, 0) / list.length;
/** Media de subcategoryFactor en esos días. */
const subMean = (sub: number, days: readonly number[]) => avg(days.map((d) => subcategoryFactor(sub, d)));
/** Media de calendarFactor (sin lo que sale distinto cada mes y semana) en esos días. */
const calMean = (sub: number, days: readonly number[]) => avg(days.map((d) => calendarFactor(sub, d)));
const onWeekday = (days: readonly number[], weekday: number) => days.filter((d) => weekdayOfDay(d) === weekday && !isHoliday(d));

describe('el calendario del mercado', () => {
  const autumn = range(dayOf(2026, 9, 1), dayOf(2026, 11, 15));

  it('el sábado es el día fuerte y el domingo el flojo: las tiendas cierran, los restaurantes no', () => {
    const byWeekday = (w: number) => avg(onWeekday(autumn, w).map(dayFactor));
    expect(byWeekday(6)).toBeGreaterThan(1.3 * byWeekday(1));
    for (let w = 1; w <= 6; w++) expect(byWeekday(0)).toBeLessThan(byWeekday(w));
    for (const sub of [TOPS, MOBILE]) expect(calMean(sub, onWeekday(autumn, 0))).toBeLessThan(0.5 * calMean(sub, onWeekday(autumn, 2)));
    expect(calMean(RESTAURANT, onWeekday(autumn, 0))).toBeGreaterThan(1.3 * calMean(RESTAURANT, onWeekday(autumn, 2)));
    expect(calMean(GROCERIES, onWeekday(autumn, 0))).toBeLessThan(0.5 * calMean(GROCERIES, onWeekday(autumn, 5)));
  });

  it('un festivo es como un domingo: el 12 de octubre de 2026 (lunes) cae mucho la moda', () => {
    const holiday = dayOf(2026, 10, 12);
    expect(isHoliday(holiday)).toBe(true);
    expect(isHoliday(holiday + 1)).toBe(false);
    expect(calendarFactor(TOPS, holiday)).toBeLessThan(0.6 * calendarFactor(TOPS, holiday + 7));
  });

  it('Black Friday cae el viernes después del cuarto jueves de noviembre, también los años que vienen', () => {
    expect(blackFridayDay(2026)).toBe(dayOf(2026, 11, 27));
    expect(blackFridayDay(2027)).toBe(dayOf(2027, 11, 26));
    expect(blackFridayDay(2028)).toBe(dayOf(2028, 11, 24));
    expect(weekdayOfDay(blackFridayDay(2029))).toBe(5);
  });

  it('Black Friday: la electrónica y la moda se disparan ese día, el súper no', () => {
    const bf = blackFridayDay(2026);
    const before = bf - 14;
    expect(calendarFactor(MOBILE, bf)).toBeGreaterThan(1.8 * calendarFactor(MOBILE, before));
    expect(calendarFactor(TOPS, bf)).toBeGreaterThan(1.6 * calendarFactor(TOPS, before));
    expect(calendarFactor(GROCERIES, bf)).toBeLessThan(1.2 * calendarFactor(GROCERIES, before));
    expect(dayFactor(bf)).toBeGreaterThan(1.25 * dayFactor(before));
    // En las señales generadas: más electrónica ese día que dos viernes antes.
    const plain = generatedPerDay([], before, bf);
    const electronics = (day: number) => daySignals(day, plain.get(day)!).filter((s) => s.units.some(([sub]) => sectorOf(sub) === 'electronics')).length;
    expect(electronics(bf)).toBeGreaterThan(1.8 * electronics(before));
  });

  it('rebajas de verano: la moda sube la última semana de junio; en agosto baja y la restauración sube', () => {
    expect(calMean(TOPS, range(dayOf(2026, 6, 25), dayOf(2026, 7, 1)))).toBeGreaterThan(1.3 * calMean(TOPS, range(dayOf(2026, 6, 4), dayOf(2026, 6, 10))));
    const august = range(dayOf(2026, 8, 3), dayOf(2026, 8, 30)).filter((d) => !isHoliday(d));
    const october = range(dayOf(2026, 10, 1), dayOf(2026, 10, 28)).filter((d) => !isHoliday(d));
    expect(calMean(TOPS, august)).toBeLessThan(0.95 * calMean(TOPS, october));
    expect(calMean(MOBILE, august)).toBeLessThan(0.95 * calMean(MOBILE, october));
    expect(calMean(RESTAURANT, august)).toBeGreaterThan(1.1 * calMean(RESTAURANT, october));
    // Los abrigos casi no se venden en verano.
    expect(calMean(OUTERWEAR, august)).toBeLessThan(0.5 * calMean(OUTERWEAR, october));
  });

  it('lo que aún no ha llegado ya tiene su forma: Navidad, el día de Navidad cerrado, Reyes y rebajas de enero', () => {
    // Mismo día de la semana: martes 1 y 22 de diciembre, viernes 18 y 25.
    expect(calendarFactor(MOBILE, dayOf(2026, 12, 22))).toBeGreaterThan(1.5 * calendarFactor(MOBILE, dayOf(2026, 12, 1)));
    expect(dayFactor(dayOf(2026, 12, 25))).toBeLessThan(0.5 * dayFactor(dayOf(2026, 12, 18)));
    // Sábado 9 de enero de 2027 (rebajas) contra sábado 20 de febrero.
    expect(calendarFactor(TOPS, dayOf(2027, 1, 9))).toBeGreaterThan(1.3 * calendarFactor(TOPS, dayOf(2027, 2, 20)));
    // Martes 5 de enero (víspera de Reyes) contra martes 19.
    expect(calendarFactor(MOBILE, dayOf(2027, 1, 5))).toBeGreaterThan(1.3 * calendarFactor(MOBILE, dayOf(2027, 1, 19)));
  });

  it('no todas las semanas ni todos los meses son iguales: los hay mejores y peores', () => {
    const start = dayOf(2026, 6, 1);
    const weeks = range(0, 25).map((w) => avg(range(start + 7 * w, start + 7 * w + 6).map(marketRandom)));
    const weekChanges = weeks.slice(1).map((w, i) => Math.abs(w / weeks[i]! - 1));
    expect(avg(weekChanges)).toBeGreaterThan(0.02);
    expect(Math.max(...weekChanges)).toBeLessThan(0.25);
    const months = range(6, 11).map((m) => avg(range(dayOf(2026, m, 1), dayOf(2026, m, 28)).map(marketRandom)));
    expect(Math.max(...months) / Math.min(...months)).toBeGreaterThan(1.03);
  });

  it('las categorías no van a la par: de un mes al siguiente, unas suben mientras otras bajan', () => {
    const subs = [MOBILE, TOPS, GROCERIES, RESTAURANT, SUBCATEGORY_FIELDS.indexOf('signalsEquipment'), SUBCATEGORY_FIELDS.indexOf('signalsDecor')];
    // Cada mes, el peso de cada una sobre la media del mercado (así se quita lo común).
    const share = (sub: number, m: number) => {
      const days = range(dayOf(2026, m, 1), dayOf(2026, m, 28)).filter((d) => !isHoliday(d));
      return subMean(sub, days) / avg(days.map(dayFactor));
    };
    let mixed = 0;
    for (let m = 7; m <= 11; m++) {
      const changes = subs.map((sub) => share(sub, m) / share(sub, m - 1) - 1);
      if (Math.max(...changes) > 0.02 && Math.min(...changes) < -0.02) mixed++;
    }
    expect(mixed).toBeGreaterThanOrEqual(3);
    // Semana a semana, la moda y el súper no se mueven siempre en la misma dirección.
    const start = dayOf(2026, 9, 7);
    const weekly = (sub: number) => range(0, 9).map((w) => subMean(sub, range(start + 7 * w, start + 7 * w + 6)));
    const [fashion, food] = [weekly(TOPS), weekly(GROCERIES)];
    const opposite = fashion.slice(1).filter((f, i) => Math.sign(f - fashion[i]!) !== Math.sign(food[i + 1]! - food[i]!)).length;
    expect(opposite).toBeGreaterThanOrEqual(2);
  });

  it('a veces pasa algo de unos días (lluvia, calor, fiestas), de tamaño modesto', () => {
    const days = range(BACKFILL_FIRST_DAY, BACKFILL_FIRST_DAY + 200);
    const hit = days.filter((d) => shockFactor('hospitality', d) !== 1 || shockFactor('fashion', d) !== 1);
    expect(hit.length).toBeGreaterThan(8);
    expect(hit.length).toBeLessThan(60);
    for (const d of hit) {
      for (const sector of ['hospitality', 'fashion', 'grocery'] as const) {
        expect(shockFactor(sector, d)).toBeGreaterThan(0.7);
        expect(shockFactor(sector, d)).toBeLessThan(1.35);
      }
    }
  });

  it('en noviembre de 2026, fuera del Black Friday, el mercado va por unas 270 señales al día (entre 220 y 330)', () => {
    const mean = avg([...generatedPerDay([], dayOf(2026, 11, 2), dayOf(2026, 11, 20)).values()]);
    expect(mean).toBeGreaterThan(220);
    expect(mean).toBeLessThan(330);
  });
});

/** Señales leídas de la cadena: 60 al día durante 3 días, a partir de 130 días después del primer día generado. */
function chainSignals(): LegacySignal[] {
  const start = purchaseDayStart(FIRST + 130);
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
  // A las 10:30 (UTC+1) del día 184, unos seis meses después del primero.
  const until = purchaseDayStart(TODAY) + 10.5 * HOUR_MS;
  const generated = generatedSignals(read, until);

  it('van del primer día hasta el instante pedido, sin incluirlo, y siguen después de lo leído', () => {
    expect(purchaseDayOf(generated[0]!.t)).toBe(FIRST);
    expect(generated.every((s) => s.t < until)).toBe(true);
    expect(Math.max(...generated.map((s) => purchaseDayOf(s.t)))).toBe(TODAY);
    const lastRead = Math.max(...read.map((s) => purchaseDayOf(s.t)));
    expect(generated.filter((s) => purchaseDayOf(s.t) > lastRead).length).toBeGreaterThan(40 * 150);
  });

  it('del día en curso solo las que ya tocaba publicar, y con el tiempo se suman sin cambiar las de antes', () => {
    const today = generated.filter((s) => purchaseDayOf(s.t) === TODAY);
    const whole = generatedPerDay(read, TODAY, TODAY).get(TODAY)!;
    expect(today.length).toBeGreaterThan(0.1 * whole);
    expect(today.length).toBeLessThan(0.6 * whole);

    const later = generatedSignals(read, until + 3 * HOUR_MS);
    expect(later.length).toBeGreaterThan(generated.length);
    const byId = new Map(later.map((s) => [s.id, s]));
    for (const s of generated) expect(byId.get(s.id)).toEqual(s);
    expect(generatedSignals(read, until)).toEqual(generated);

    // Días después, el día de hoy ya está entero.
    const days = generatedSignals(read, until + 5 * DAY_MS);
    expect(days.filter((s) => purchaseDayOf(s.t) === TODAY)).toHaveLength(whole);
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
  const until = purchaseDayStart(TODAY) + 10.5 * HOUR_MS;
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

  it('por día de compra están todas las unidades y señales: las fechadas en su día y el resto repartido', () => {
    let units = 0;
    let signals = 0;
    let weekdays = 0;
    const weekday = BAND_COUNTERS.indexOf('buysSunday');
    data.table.forEach((row) => {
      units += row.units.reduce((a, b) => a + b, 0);
      signals += row.signals;
      weekdays += row.bands.slice(weekday, weekday + 7).reduce((a, b) => a + b, 0);
    });
    const all = data.records.reduce((total, r) => total + r.units.reduce((a, [, q]) => a + q, 0), 0);
    expect(units).toBeCloseTo(all, 2);
    expect(signals).toBeCloseTo(data.records.length, 2);
    // Cuándo se compra: todas las señales, las que no compartieron la fecha repartidas en séptimos.
    expect(weekdays).toBeCloseTo(data.records.length, 2);
    // El contador del contrato sigue contando solo las que compartieron la fecha.
    expect(sumOf(data.totals, BAND_FIELDS.weekday)).toBe(BigInt(data.records.filter((r) => r.day >= 0).length));
    // Nada después del último día publicado.
    expect(Math.max(...data.table.keys())).toBeLessThanOrEqual(purchaseDayOf(until));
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

  const source: HistorySource = {
    table: data.table, demo: null, since: data.snapshots[0]!.timestamp,
    publishedAfter: (time) => laterThan(data.records, time).map(recordContribution),
  };

  it('al comparar periodos cambia poco, y no todas las categorías van en la misma dirección', () => {
    for (const range of ['7d', '30d'] as const) {
      const { totals } = buildHistory(source, range, until);
      const change = (f: keyof AegisState) => Number(totals.current[f]) / Number(totals.previous![f]) - 1;
      // El anterior va a igual madurez (ver sumDaysAsOf): sin eso saldría siempre a la baja.
      expect(Math.abs(change('totalSignals'))).toBeLessThan(0.3);
      const changes = CATEGORY_FIELDS.slice(0, 5).map(change);
      // La semana en curso tiene el Black Friday: con 7 días todas pueden subir.
      if (range === '30d') {
        expect(changes.some((c) => c > 0)).toBe(true);
        expect(changes.some((c) => c < 0)).toBe(true);
      }
      // La moda sube más de un 50 % con el Black Friday dentro del periodo.
      for (const c of changes) expect(Math.abs(c)).toBeLessThan(0.7);
    }
  });

  it('tres meses tienen periodo anterior con el que comparar, y un año enseña los seis meses', () => {
    const quarter = buildHistory(source, '90d', until);
    expect(quarter.previous).not.toBeNull();
    const previous = Number(quarter.totals.previous!.totalSignals);
    expect(previous).toBeGreaterThan(0);
    // Un mercado ya hecho que crece despacio: el trimestre anterior tenía algo menos.
    expect(Number(quarter.totals.current.totalSignals)).toBeGreaterThan(1.05 * previous);
    expect(Number(quarter.totals.current.totalSignals)).toBeLessThan(1.45 * previous);
    const year = buildHistory(source, '365d', until);
    expect(purchaseDayOf(year.from)).toBeLessThanOrEqual(FIRST);
    expect(year.totals.current.totalSignals).toBe(data.totals.totalSignals.toString());
  });

  it('con 7 días, los cruces habituales tienen la mayoría de las celdas por encima del umbral', () => {
    const from = purchaseDayStart(TODAY - 6);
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

  it('las cifras de lo juntado no llevan cargas de demo y empiezan donde la base', () => {
    const now = Date.UTC(2026, 10, 28, 12);
    const today = purchaseDayOf(now);
    // La base: 14 zapatos sin fecha publicados hoy y 6 cafés con fecha de hace 9 días.
    const base: DayTable = new Map();
    const shoes = SUBCATEGORY_FIELDS.map((_, i) => (i === SHOES ? 1 : 0));
    for (let d = today - 6; d <= today; d++) {
      const row = { units: shoes.map((q) => 2 * q), bands: BAND_COUNTERS.map(() => 0), signals: 1 / 7 };
      base.set(d, row);
    }
    base.set(today - 9, { units: SUBCATEGORY_FIELDS.map((_, i) => (i === CAFES ? 6 : 0)), bands: BAND_COUNTERS.map(() => 0), signals: 1 });
    // Lo propio: una carga de demo y luego 7 zapatos sin fecha.
    const own = ownDayTables([
      snap(now - DAY_MS, { ...seed, isSeeded: 1n }, { height: 51, exact: true, seeded: seed, receipts: 0n }),
      snap(now - HOUR_MS, { ...seed, isSeeded: 1n, signalsShoes: 341n, signalsFashion: 2585n, totalSignals: 7260n }, { height: 52, exact: true, seeded: seed, receipts: 1n }),
    ]);
    const history = buildHistory({
      table: mergeTables(base, own.table), demo: null, since: now - 80 * DAY_MS,
      // Lo de la base se publicó hace tiempo; lo propio, sin sus cargas de demo.
      publishedAfter: (time) => laterThan(own.log, time).filter((p) => !p.contribution.seed).map((p) => p.contribution),
    }, '7d', now);
    expect(history.since).toBe(now - 80 * DAY_MS);
    expect(history.demo).toEqual({ current: '0', previous: '0' });
    expect(history.totals.current.totalSignals).toBe('21');
    expect(history.totals.previous!.totalSignals).toBe('6');
    expect(history.current.at(-1)![1]).toBeCloseTo(21);
  });

  it('sin instantáneas propias quedan las de la base, y al revés', () => {
    const legacy = [snap(1000, { totalSignals: 10n })];
    expect(mergeSnapshots(legacy, []).map((s) => s.state.totalSignals)).toEqual([10n]);
    expect(mergeSnapshots([], [snap(5, { totalSignals: 3n }, { exact: true })]).map((s) => [s.state.totalSignals, s.exact])).toEqual([[3n, true]]);
  });
});

describe('mergeRecent y addLedgerCounts', () => {
  it('mezcla las últimas de las dos por hora y quita las cargas de demo', () => {
    const own = [
      { height: 52, timestamp: 4000, delta: { totalSignals: '2' } },
      { height: 51, timestamp: 2500, delta: { totalSignals: '7253', isSeeded: '1' } },
    ];
    const legacy = [{ height: 9, timestamp: 5000, delta: { totalSignals: '1' } }, { height: 8, timestamp: 3000, delta: { totalSignals: '1' } }];
    expect(mergeRecent(own, legacy, 10).map((c) => c.height)).toEqual([9, 52, 8]);
    expect(mergeRecent(own, legacy, 2).map((c) => c.height)).toEqual([9, 52]);
  });

  it('suma lo de las dos por día de compra, sin tocar ninguna', () => {
    const row = (sub: number, units: number) => ({ units: SUBCATEGORY_FIELDS.map((_, i) => (i === sub ? units : 0)), bands: BAND_COUNTERS.map(() => 0), signals: 1 });
    const legacy = new Map([[100, row(SHOES, 5)], [101, row(CAFES, 2)]]);
    const own = new Map([[101, row(CAFES, 1)], [102, row(SHOES, 4)]]);
    const both = mergeTables(legacy, own);
    expect(both.get(100)!.units[SHOES]).toBe(5);
    expect(both.get(101)!.units[CAFES]).toBe(3);
    expect(both.get(101)!.signals).toBe(2);
    expect(both.get(102)!.units[SHOES]).toBe(4);
    expect(legacy.get(101)!.units[CAFES]).toBe(2);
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
