import { describe, expect, it } from 'vitest';
import { FORECAST_WEEKS, MOVING_WINDOW_MS, POINT_FORMAT, activityPoints, chartForecast, chartMode, monotoneSegments, movingAverage, movingAverageFits, nextDayForecast, nextWeekForecast, weeklyPoints, pointDate, purchaseDayOf, smoothPath, tickDate, tickFormat, timeTicks } from './labCharts.ts';
import { mondayIndex } from './periodFigures.ts';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;
// 22-11-2026, domingo.
const SUNDAY = 20779;

describe('marcas del eje de tiempo según el periodo (timeTicks)', () => {
  // Como /history: el periodo empieza a una hora cualquiera (aquí las 9:00 en UTC+1).
  const from = SUNDAY * DAY_MS + 8 * HOUR_MS;
  const points = (n: number, step: number) => Array.from({ length: n }, (_, i) => from + i * step);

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
    expect(timeTicks(points(30, DAY_MS), '7d', 3).length).toBeLessThanOrEqual(3);
    expect(timeTicks([], '30d', 5)).toEqual([]);
  });

  it('el formato: día de la semana con una semana, el mes con un año', () => {
    expect(tickFormat('7d')).toMatchObject({ weekday: 'short' });
    expect(tickFormat('365d')).toMatchObject({ month: 'short' });
    expect(tickFormat('365d')).not.toHaveProperty('day');
    expect(tickFormat('30d')).toMatchObject({ day: 'numeric', month: 'short' });
  });
});

describe('marcas del eje con los días de compra de /history', () => {
  // Como /history ahora: un punto al principio de cada día de compra (las 0:00 en UTC+1 son las 23:00 UTC del día anterior).
  const midnight = SUNDAY * DAY_MS - HOUR_MS;
  const points = (n: number, step: number, from = midnight) => Array.from({ length: n }, (_, i) => from + i * step);

  it('una semana: una fecha por día, la de su día de compra', () => {
    const times = points(8, DAY_MS);
    const ticks = timeTicks(times, '7d', 20);
    expect(ticks.map(i => purchaseDayOf(times[i]))).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map(k => SUNDAY + k));
    expect(ticks.map(i => tickDate(times[i]) / DAY_MS)).toEqual([0, 1, 2, 3, 4, 5, 6, 7].map(k => SUNDAY + k));
  });

  it('un mes: solo los lunes a las 0:00, uno por semana', () => {
    const times = points(31, DAY_MS);
    const ticks = timeTicks(times, '30d', 20);
    expect(ticks.length).toBeGreaterThanOrEqual(4);
    for (const i of ticks) {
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

describe('el día de un punto en el cuadro de valores (POINT_FORMAT, pointDate)', () => {
  it('el día de compra, sin hora: el punto de las 0:00 en UTC+1 del lunes 23 es «lun 23 nov»', () => {
    const monday = (SUNDAY + 1) * DAY_MS - HOUR_MS;
    const text = new Intl.DateTimeFormat('es-ES', POINT_FORMAT).format(pointDate(monday));
    expect(text).toMatch(/lun/);
    expect(text).toMatch(/23/);
    expect(text).toMatch(/nov/);
    expect(POINT_FORMAT).not.toHaveProperty('hour');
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

describe('media móvil hacia atrás (movingAverage)', () => {
  it('cada punto es la media de su ventana, que acaba en él', () => {
    const pts: [number, number][] = [0, 4, 8, 0, 4].map((v, i) => [i * HOUR_MS, v]);
    // Ventana de 3 horas: 3 puntos cuando se llena.
    expect(movingAverage(pts, 3 * HOUR_MS)).toEqual([
      [0, 0], [HOUR_MS, 2], [2 * HOUR_MS, 4], [3 * HOUR_MS, 4], [4 * HOUR_MS, 4],
    ]);
  });

  it('al principio promedia los puntos que hay, sin quitarlos ni ponerlos a cero', () => {
    const pts: [number, number][] = [[0, 6], [HOUR_MS, 2]];
    const out = movingAverage(pts, DAY_MS);
    expect(out).toHaveLength(2);
    expect(out).toEqual([[0, 6], [HOUR_MS, 4]]);
  });

  it('conserva los instantes y sigue siendo un valor por tramo', () => {
    // Un ciclo de día y noche por horas: la media de 24 h lo aplana al valor medio por hora.
    const pts: [number, number][] = Array.from({ length: 72 }, (_, i) => [i * HOUR_MS, i % 24 < 12 ? 10 : 0]);
    const out = movingAverage(pts, DAY_MS);
    expect(out.map(([t]) => t)).toEqual(pts.map(([t]) => t));
    for (const [, v] of out.slice(23)) expect(v).toBeCloseTo(5);
  });

  it('una serie vacía o constante no cambia', () => {
    expect(movingAverage([], DAY_MS)).toEqual([]);
    const flat: [number, number][] = [0, 1, 2, 3].map(i => [i * DAY_MS, 7]);
    expect(movingAverage(flat, 7 * DAY_MS)).toEqual(flat);
  });

  it('ventana de 7 días, y solo se ofrece con cuatro semanas por días', () => {
    expect(MOVING_WINDOW_MS).toBe(7 * DAY_MS);
    expect(movingAverageFits('7d')).toBe(false);
    expect(movingAverageFits('30d')).toBe(true);
    expect(movingAverageFits('90d')).toBe(false);
    expect(movingAverageFits('365d')).toBe(false);
  });

  it('sobre los días de compra, cada día es la media de los 7 que acaban en él', () => {
    const days: [number, number][] = Array.from({ length: 10 }, (_, i) => [i * DAY_MS, i < 7 ? 7 : 14]);
    const smooth = movingAverage(days, MOVING_WINDOW_MS);
    expect(smooth[6]![1]).toBe(7);
    expect(smooth[7]![1]).toBe(8);
    expect(smooth[9]![1]).toBe(10);
  });
});

describe('puntos por semana (chartMode, weeklyPoints, activityPoints)', () => {
  const days = (values: number[]): [number, number][] => values.map((v, i) => [i * DAY_MS, v]);

  it('por semanas con tres meses o un año; la media móvil solo con cuatro semanas', () => {
    expect(chartMode('7d', true)).toBe('day');
    expect(chartMode('30d', false)).toBe('day');
    expect(chartMode('30d', true)).toBe('average');
    expect(chartMode('90d', false)).toBe('week');
    expect(chartMode('365d', true)).toBe('week');
  });

  it('suma de 7 en 7 desde el final: la última semana acaba hoy, cada punto en su primer día', () => {
    const series = days(Array.from({ length: 14 }, (_, i) => i + 1));
    expect(weeklyPoints(series)).toEqual([[0, 28], [7 * DAY_MS, 77]]);
  });

  it('si no son semanas enteras, la que se queda corta es la primera', () => {
    expect(weeklyPoints(days([5, 1, 1, 1, 1, 1, 1, 1, 1]))).toEqual([[0, 6], [2 * DAY_MS, 7]]);
    expect(weeklyPoints([])).toEqual([]);
  });

  it('por días, tal cual; en media móvil, la de 7 días', () => {
    const series = days([7, 0, 0, 0, 0, 0, 0, 7]);
    expect(activityPoints(series, 'day')).toEqual(series);
    expect(activityPoints(series, 'average').at(-1)![1]).toBe(1);
    expect(activityPoints(series, 'week')).toEqual(weeklyPoints(series));
  });
});

describe('previsión del siguiente paso (nextDayForecast, nextWeekForecast, chartForecast)', () => {
  // Semanas con el mismo reparto: lunes 10, el resto 2 (empezando en el índice 0).
  const week = [10, 2, 2, 2, 2, 2, 2];
  const weeks = (n: number) => Array.from({ length: n }, () => week).flat();
  const open = [0, 0, 0, 0, 0, 0, 0];

  it('sin una semana cerrada antes de los días abiertos, no hay previsión', () => {
    expect(nextDayForecast([])).toBeNull();
    expect(nextDayForecast(weeks(1))).toBeNull();
    expect(nextDayForecast([...weeks(1), 1, 1, 1, 1, 1, 1])).toBeNull();
    expect(nextWeekForecast(weeks(1))).toBeNull();
    expect(chartForecast([], 'day')).toBeNull();
  });

  it('mañana es la media del mismo día de la semana en las semanas cerradas', () => {
    // Mañana es lunes (índice múltiplo de 7).
    expect(nextDayForecast([...weeks(4), ...open])).toBe(10);
    expect(nextDayForecast([...weeks(1), ...open])).toBe(10);
    // Con un día abierto menos, mañana es domingo.
    expect(nextDayForecast([...weeks(4), 0, 0, 0, 0, 0, 0])).toBe(2);
  });

  it('los días abiertos no cuentan, ni las semanas cerradas más allá de las cuatro últimas', () => {
    expect(nextDayForecast([...weeks(4), 100, 100, 100, 100, 100, 100, 100])).toBe(10);
    const old = week.map(v => v * 100);
    expect(nextDayForecast([...old, ...weeks(FORECAST_WEEKS), ...open])).toBe(10);
  });

  it('ajusta por tendencia: si las dos últimas semanas van al doble que las cuatro, sube', () => {
    const half = week.map(v => v / 2);
    // Semanas cerradas: 5/2/2/... dos veces y luego 10/2/2/... dos veces. Media del lunes 7,5;
    // tendencia = 22 / 16,5 = 4/3: el lunes previsto es 10, y la semana, 22.
    const values = [...half, ...half, ...week, ...week, ...open];
    expect(nextDayForecast(values)).toBeCloseTo(10);
    expect(nextWeekForecast(values)).toBeCloseTo(22);
  });

  it('la tendencia no baja de la mitad, y sin nada contado la previsión es cero', () => {
    const tiny = week.map(v => v / 100);
    expect(nextDayForecast([...week, ...week, ...tiny, ...tiny, ...open])).toBeCloseTo(((10 + 10 + 0.1 + 0.1) / 4) * 0.5);
    expect(nextDayForecast([...weeks(2).map(() => 0), 3, 0, 0, 0, 0, 0, 0])).toBe(0);
  });

  it('la semana siguiente es la media semanal de las cerradas', () => {
    expect(nextWeekForecast([...weeks(4), ...open])).toBe(22);
  });

  it('en la gráfica: un punto un paso a la derecha del último, por días, por semanas y en media móvil', () => {
    const values = [...weeks(4), 1, 1, 1, 1, 1, 1, 1];
    const series: [number, number][] = values.map((v, i) => [i * DAY_MS, v]);
    const tomorrow = values.length * DAY_MS;
    expect(chartForecast(series, 'day')).toEqual([tomorrow, 10]);
    // La semana siguiente empieza mañana: 7 días después de la última.
    expect(chartForecast(series, 'week')).toEqual([tomorrow, 22]);
    expect(weeklyPoints(series).at(-1)![0] + 7 * DAY_MS).toBe(tomorrow);
    // En media móvil, la de los 7 días que acaban mañana: los 6 abiertos (1) y mañana (10).
    const average = chartForecast(series, 'average')!;
    expect(average[0]).toBe(tomorrow);
    expect(average[1]).toBeCloseTo(16 / 7);
  });

  it('con una serie corta, prevé con otra más larga que acaba el mismo día', () => {
    const series: [number, number][] = [...weeks(4), ...open].map((v, i) => [i * DAY_MS, v]);
    const shown = series.slice(-7);
    expect(chartForecast(shown, 'day')).toBeNull();
    expect(chartForecast(shown, 'day', series)).toEqual([series.length * DAY_MS, 10]);
  });
});
