import { describe, expect, it } from 'vitest';
import { calendarLayout, monotoneSegments, pointDate, pointFormat, purchaseDayOf, smoothPath, tickDate, tickFormat, timeTicks } from './labCharts.ts';
import { mondayIndex } from './periodFigures.ts';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
// 22-11-2026, domingo; el 30-10-2026 fue viernes.
const SUNDAY = 20779;
const FRIDAY = 20756;
const series = (n: number) => Array.from({ length: n }, (_, i) => (i * 7) % 11);

describe('rejilla del calendario según el periodo (calendarLayout)', () => {
  it('una semana: una fila de siete días grandes, en orden, aunque empiece en domingo', () => {
    const layout = calendarLayout(SUNDAY, [24, 33, 19, 23, 17, 24, 10], 500);
    expect(layout.kind).toBe('strip');
    expect(layout.rows).toBe(1);
    expect(layout.cols).toBe(7);
    expect(layout.cells.map(c => c.col)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(layout.cells.every(c => c.row === 0)).toBe(true);
    expect(layout.cell).toBeGreaterThanOrEqual(40);
    expect(layout.max).toBe(33);
  });

  it('un mes: siete columnas de lunes a domingo y una fila por semana, solo con los días del periodo', () => {
    const layout = calendarLayout(FRIDAY, series(30), 500);
    expect(layout.kind).toBe('month');
    expect(layout.cols).toBe(7);
    expect(layout.rows).toBe(5);
    expect(layout.cells).toHaveLength(30);
    expect(layout.cells[0]).toMatchObject({ day: FRIDAY, col: 4, row: 0 });
    expect(layout.cells.at(-1)).toMatchObject({ day: FRIDAY + 29, col: 5, row: 4 });
    for (const c of layout.cells) expect(c.col).toBe(mondayIndex(c.day));
  });

  it('tres meses: una columna por semana del periodo, con celdas más grandes que las de un año', () => {
    const quarter = calendarLayout(FRIDAY - 60, series(90), 500);
    const year = calendarLayout(FRIDAY - 335, series(365), 800);
    expect(quarter.kind).toBe('weeks');
    expect(quarter.rows).toBe(7);
    expect(quarter.cols).toBeLessThanOrEqual(14);
    expect(quarter.cells).toHaveLength(90);
    expect(quarter.cell).toBeGreaterThan(year.cell);
    for (const c of quarter.cells) expect(c.row).toBe(mondayIndex(c.day));
  });

  it('un año que no cabe: se quedan las semanas más recientes, hasta hoy', () => {
    const first = FRIDAY - 335;
    const daily = series(365);
    const layout = calendarLayout(first, daily, 200);
    expect(layout.cols).toBeLessThan(53);
    expect(layout.cells.at(-1)!.day).toBe(first + 364);
    expect(layout.cells[0].day).toBeGreaterThan(first);
    expect(Math.max(...layout.cells.map(c => c.col))).toBe(layout.cols - 1);
    expect(layout.cells[0].col).toBe(0);
  });

  it('el color y el máximo de la escala salen de lo que se ve, no de todo el historial', () => {
    const daily = [0, 0, 0, 0, 0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 7];
    const layout = calendarLayout(SUNDAY - 14, daily, 500);
    expect(layout.max).toBe(7);
    expect(layout.cells.find(c => c.value === 7)!.level).toBe(5);
    expect(layout.cells.filter(c => c.value === 0).every(c => c.level === 0)).toBe(true);
  });

  it('sin días o sin ancho todavía, no falla', () => {
    expect(calendarLayout(SUNDAY, [], 500).cells).toEqual([]);
    expect(calendarLayout(SUNDAY, series(7), 0).cells).toHaveLength(7);
    expect(calendarLayout(SUNDAY, series(90), 0).cells.length).toBeGreaterThan(0);
  });
});

describe('marcas del eje de tiempo según el periodo (timeTicks)', () => {
  // Como /history: el periodo empieza a una hora cualquiera (aquí las 9:00 en UTC+1).
  const from = SUNDAY * DAY_MS + 8 * HOUR_MS;
  const points = (n: number, step: number) => Array.from({ length: n }, (_, i) => from + i * step);

  it('una semana por horas: una fecha por día que toca (siete días seguidos desde las 9:00 tocan ocho)', () => {
    const ticks = timeTicks(points(168, HOUR_MS), '7d', 20);
    const days = ticks.map(i => purchaseDayOf(points(168, HOUR_MS)[i]));
    expect(days).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map(k => SUNDAY + k));
  });

  it('una semana por días: una fecha en cada punto', () => {
    expect(timeTicks(points(7, DAY_MS), '7d', 20)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('un mes por días: solo los lunes', () => {
    const times = points(30, DAY_MS);
    const ticks = timeTicks(times, '30d', 20);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    for (const i of ticks) expect(mondayIndex(purchaseDayOf(times[i]))).toBe(0);
  });

  it('tres meses por semanas: una por quincena', () => {
    const times = points(13, 7 * DAY_MS);
    const ticks = timeTicks(times, '90d', 20);
    expect(ticks.length).toBeGreaterThanOrEqual(5);
    expect(ticks.length).toBeLessThanOrEqual(7);
    const halves = ticks.map(i => { const d = new Date(tickDate(times[i])); return `${d.getUTCMonth()}-${d.getUTCDate() >= 16}`; });
    expect(new Set(halves).size).toBe(halves.length);
  });

  it('un año por semanas: una por mes', () => {
    const times = points(53, 7 * DAY_MS);
    const ticks = timeTicks(times, '365d', 20);
    const months = ticks.map(i => new Date(tickDate(times[i])).getUTCMonth());
    expect(new Set(months).size).toBe(months.length);
    expect(ticks.length).toBeGreaterThanOrEqual(11);
  });

  it('si no caben, una de cada tantas', () => {
    expect(timeTicks(points(168, HOUR_MS), '7d', 3).length).toBeLessThanOrEqual(3);
    expect(timeTicks([], '30d', 5)).toEqual([]);
  });

  it('el formato: día de la semana con una semana, el mes con un año', () => {
    expect(tickFormat('7d')).toMatchObject({ weekday: 'short' });
    expect(tickFormat('365d')).toMatchObject({ month: 'short' });
    expect(tickFormat('365d')).not.toHaveProperty('day');
    expect(tickFormat('30d')).toMatchObject({ day: 'numeric', month: 'short' });
  });
});

describe('marcas del eje con los tramos nuevos (horas, seis horas, días)', () => {
  // Como /history ahora: tramos alineados a UTC+1 (las 0:00 en UTC+1 son las 23:00 UTC del día anterior).
  const midnight = SUNDAY * DAY_MS - HOUR_MS;
  const points = (n: number, step: number, from = midnight) => Array.from({ length: n }, (_, i) => from + i * step);

  it('un mes cada seis horas: solo los lunes a las 0:00, uno por semana', () => {
    const times = points(121, 6 * HOUR_MS);
    const ticks = timeTicks(times, '30d', 20);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    for (const i of ticks.slice(1)) {
      expect(mondayIndex(purchaseDayOf(times[i]))).toBe(0);
      expect((times[i] + HOUR_MS) % DAY_MS).toBe(0);
    }
  });

  it('tres meses por días: una por quincena; un año por días: una por mes', () => {
    const quarter = points(91, DAY_MS, midnight - 90 * DAY_MS);
    const halves = timeTicks(quarter, '90d', 20).map(i => { const d = new Date(tickDate(quarter[i])); return `${d.getUTCMonth()}-${d.getUTCDate() >= 16}`; });
    expect(new Set(halves).size).toBe(halves.length);
    expect(halves.length).toBeGreaterThanOrEqual(6);
    const year = points(366, DAY_MS, midnight - 365 * DAY_MS);
    const months = timeTicks(year, '365d', 20).map(i => new Date(tickDate(year[i])).getUTCMonth());
    expect(months.length).toBeGreaterThanOrEqual(12);
    expect(new Set(months.slice(1)).size).toBe(months.length - 1);
  });
});

describe('el momento de un punto en el cuadro de valores (pointFormat, pointDate)', () => {
  it('por horas, con la hora en UTC+1: «lun 23, 14:00»', () => {
    const monday14 = (SUNDAY + 1) * DAY_MS + 13 * HOUR_MS;
    const text = new Intl.DateTimeFormat('es-ES', pointFormat(HOUR_MS)).format(pointDate(monday14));
    expect(text).toMatch(/lun/);
    expect(text).toMatch(/23/);
    expect(text).toMatch(/14:00/);
    expect(pointFormat(HOUR_MS)).not.toHaveProperty('month');
  });

  it('cada seis horas lleva el mes; por días, sin hora', () => {
    expect(pointFormat(6 * HOUR_MS)).toMatchObject({ month: 'short', hour: '2-digit' });
    expect(pointFormat(DAY_MS)).not.toHaveProperty('hour');
    expect(pointFormat(DAY_MS)).toMatchObject({ weekday: 'short', day: 'numeric', month: 'short' });
  });
});

describe('curva suavizada que no se pasa (monotoneSegments, smoothPath)', () => {
  const noisy: [number, number][] = [[0, 0], [10, 40], [20, 5], [30, 5], [40, 60], [50, 58], [60, 0], [70, 90]];

  it('pasa por todos los puntos', () => {
    const segs = monotoneSegments(noisy);
    expect(segs).toHaveLength(noisy.length - 1);
    segs.forEach((s, i) => expect(s.to).toEqual(noisy[i + 1]));
  });

  it('entre dos puntos no sube por encima del mayor ni baja del menor (sin picos ni negativos inventados)', () => {
    monotoneSegments(noisy).forEach((s, i) => {
      const lo = Math.min(noisy[i][1], noisy[i + 1][1]);
      const hi = Math.max(noisy[i][1], noisy[i + 1][1]);
      for (const y of [s.c1[1], s.c2[1]]) {
        expect(y).toBeGreaterThanOrEqual(lo - 1e-9);
        expect(y).toBeLessThanOrEqual(hi + 1e-9);
      }
    });
  });

  it('en un tramo plano se queda plana, y una serie que solo sube no baja nunca', () => {
    const flat = monotoneSegments(noisy)[2];
    expect(flat.c1[1]).toBe(5);
    expect(flat.c2[1]).toBe(5);
    const rising: [number, number][] = [[0, 0], [1, 1], [2, 1], [3, 10], [4, 11], [5, 30]];
    for (const s of monotoneSegments(rising)) expect(s.c2[1]).toBeGreaterThanOrEqual(s.c1[1] - 1e-9);
  });

  it('el trazado empieza en el primer punto y lleva una curva por tramo', () => {
    expect(smoothPath([])).toBe('');
    expect(smoothPath([[1, 2]])).toBe('M1.0,2.0');
    const d = smoothPath(noisy);
    expect(d.startsWith('M0.0,0.0C')).toBe(true);
    expect(d.match(/C/g)).toHaveLength(noisy.length - 1);
    expect(d.endsWith('70.0,90.0')).toBe(true);
  });
});
