import { describe, expect, it } from 'vitest';
import { AMOUNT_FIELDS, SUBCATEGORY_LABELS, type DatePeriod, type History, type PurchaseDates } from './api.ts';
import { trendChip, bucketDays, calendarMax, calendarSeries, chartStep, dateFigures, datesForCategory, mondayIndex, perBucket, quantileLevels, sharedFigures, weekdayUnits } from './periodFigures.ts';

const DAY = 86_400_000;

function history(over: Partial<History> = {}): History {
  return {
    range: '7d', from: 0, to: 7 * DAY, span: 7 * DAY, since: null, current: [], previous: null,
    totals: {
      current: { ticketsUnder20: '30', tickets20to50: '10' },
      previous: { ticketsUnder20: '20', tickets20to50: '0' },
    },
    demo: { current: '0', previous: '0' },
    ...over,
  };
}

describe('contadores de lo compartido en el periodo', () => {
  it('en el orden de sus tramos, con la variación frente al periodo anterior', () => {
    const figures = sharedFigures(history(), AMOUNT_FIELDS);
    expect(figures.map(f => f.field)).toEqual([...AMOUNT_FIELDS]);
    expect(figures[0]).toEqual({ field: 'ticketsUnder20', count: 30, change: 0.5 });
    // Sin nada antes no hay variación que dar.
    expect(figures[1].change).toBeNull();
    expect(figures[4]).toEqual({ field: 'ticketsOver300', count: 0, change: null });
  });

  it('con una carga de datos de demo en el periodo no se compara', () => {
    const figures = sharedFigures(history({ demo: { current: '500', previous: '0' } }), AMOUNT_FIELDS);
    expect(figures[0].change).toBeNull();
  });
});

describe('unidades por fecha de compra', () => {
  const period = (firstDay: number, daily: number[]) => ({
    firstDay, lastDay: firstDay + daily.length - 1, units: {}, total: String(daily.reduce((a, b) => a + b, 0)), daily,
  });

  it('suma el periodo, lo compara con los mismos días de antes y da cada día con su fecha', () => {
    const data = history({ dates: { today: 102, current: period(100, [4, 0, 6]), previous: period(97, [2, 2, 1]) } });
    expect(dateFigures(data)).toEqual({
      total: 10,
      change: 1,
      daily: [[100 * DAY, 4], [101 * DAY, 0], [102 * DAY, 6]],
    });
  });

  it('sin nada en el periodo anterior no hay variación; sin fechas, nada', () => {
    const data = history({ dates: { today: 102, current: period(100, [1, 1, 1]), previous: period(97, [0, 0, 0]) } });
    expect(dateFigures(data)?.change).toBeNull();
    expect(dateFigures(history({ dates: null }))).toBeNull();
    expect(dateFigures(history())).toBeNull();
  });
});

describe('tramo de las gráficas por día (bucketDays)', () => {
  it('de día en día hasta un mes y de semana en semana desde 3 meses', () => {
    expect(bucketDays('7d')).toBe(1);
    expect(bucketDays('30d')).toBe(1);
    expect(bucketDays('90d')).toBe(7);
    expect(bucketDays('365d')).toBe(7);
  });
});

describe('lo que sube una serie acumulada en cada tramo (perBucket)', () => {
  const HOUR = 3_600_000;

  it('sin puntos, nada', () => {
    expect(perBucket([], DAY)).toEqual([]);
  });

  it('con un solo punto, un tramo a cero', () => {
    expect(perBucket([[1000, 5]], DAY)).toEqual([[1000, 0]]);
  });

  it('suma los puntos de cada hora en su día', () => {
    const points: [number, number][] = [];
    for (let h = 0; h <= 47; h++) points.push([h * HOUR, h * 2]);
    // La hora 24 está justo en el límite: cuenta en el primer día.
    expect(perBucket(points, DAY)).toEqual([[0, 48], [DAY, 46]]);
  });

  it('un punto justo en el límite de un tramo cuenta en el anterior', () => {
    expect(perBucket([[0, 0], [DAY, 10], [DAY + 1, 13]], DAY)).toEqual([[0, 10], [DAY, 3]]);
  });

  it('el último tramo puede quedar a medias', () => {
    expect(perBucket([[0, 0], [HOUR, 4], [DAY + 2 * HOUR, 9]], DAY)).toEqual([[0, 4], [DAY, 5]]);
  });

  it('en el tramo de la propia serie, uno por punto: lo de cada hora, y la hora en curso al final', () => {
    const points: [number, number][] = [[0, 0], [HOUR, 30], [2 * HOUR, 32], [2 * HOUR + 600_000, 35]];
    expect(perBucket(points, HOUR)).toEqual([[0, 30], [HOUR, 2], [2 * HOUR, 3]]);
  });
});

describe('tramo de las gráficas grandes (chartStep)', () => {
  const HOUR = 3_600_000;

  it('el que dice el backend', () => {
    expect(chartStep({ current: [[0, 0], [DAY, 1]], step: HOUR })).toBe(HOUR);
  });

  it('con un backend que no lo dice, la separación de sus dos primeros puntos, o un día', () => {
    expect(chartStep({ current: [[0, 0], [6 * HOUR, 1], [12 * HOUR, 2]] })).toBe(6 * HOUR);
    expect(chartStep({ current: [[0, 0]] })).toBe(DAY);
  });
});

describe('día de la semana de un día desde 1970 (mondayIndex)', () => {
  it('el día 0 fue jueves y el 4 lunes', () => {
    expect(mondayIndex(0)).toBe(3);
    expect(mondayIndex(4)).toBe(0);
    expect(mondayIndex(10)).toBe(6);
    expect(mondayIndex(11)).toBe(0);
  });

  it('con días negativos también sale de 0 a 6', () => {
    expect(mondayIndex(-1)).toBe(2);
    expect(mondayIndex(-3)).toBe(0);
    expect(mondayIndex(-7)).toBe(3);
  });
});

describe('nivel de cada valor del calendario (quantileLevels)', () => {
  it('sin valores, nada; con ceros, todo 0', () => {
    expect(quantileLevels([])).toEqual([]);
    expect(quantileLevels([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it('con todos los positivos iguales, el último nivel (son el máximo)', () => {
    expect(quantileLevels([4, 4, 4, 4])).toEqual([5, 5, 5, 5]);
    expect(quantileLevels([0, 1, 0, 1], 3)).toEqual([0, 3, 0, 3]);
  });

  it('los ceros siguen en 0 y el resto queda entre 1 y 5', () => {
    const values = [0, 1, 2, 3, 5, 8, 13, 21, 0, 100, 1000];
    const out = quantileLevels(values);
    values.forEach((v, i) => {
      if (v === 0) expect(out[i]).toBe(0);
      else {
        expect(out[i]).toBeGreaterThanOrEqual(1);
        expect(out[i]).toBeLessThanOrEqual(5);
      }
    });
    expect(Math.max(...out)).toBe(5);
  });

  it('crece con el valor', () => {
    const values = [9, 1, 50, 3, 700, 20, 2, 400];
    const out = quantileLevels(values);
    for (let i = 0; i < values.length; i++) {
      for (let j = 0; j < values.length; j++) if (values[i] <= values[j]) expect(out[i]).toBeLessThanOrEqual(out[j]);
    }
  });

  it('respeta el número de niveles pedido', () => {
    const out = quantileLevels([1, 2, 3, 4, 5, 6, 7, 8], 3);
    expect(Math.max(...out)).toBe(3);
    expect(Math.min(...out)).toBe(1);
  });
});

describe('fechas de compra de una categoría', () => {
  const period = (extra: Partial<DatePeriod> = {}): DatePeriod => ({
    firstDay: 0, lastDay: 2, units: {}, total: '0', daily: [0, 0, 0],
    dailyBySub: { signalsShoes: [1, 2, 3], signalsTops: [4, 0, 1], signalsGroceries: [9, 9, 9] },
    ...extra,
  });
  const dates = (current = period(), previous = period()): PurchaseDates => ({ today: 2, current, previous });

  it('suma por día solo las subcategorías de esa categoría', () => {
    const out = datesForCategory(dates(), 'fashion');
    expect(out?.current.daily).toEqual([5, 2, 4]);
    expect(out?.current.units).toEqual({ signalsShoes: '6', signalsTops: '5' });
    expect(out?.current.total).toBe('11');
    expect(out?.today).toBe(2);
  });

  it('sin el reparto por subcategoría no hay nada que dar', () => {
    expect(datesForCategory(dates(period({ dailyBySub: undefined })), 'fashion')).toBeNull();
    expect(datesForCategory(dates(period(), period({ dailyBySub: undefined })), 'fashion')).toBeNull();
  });
});

describe('unidades por día de la semana', () => {
  it('el día 0 (1-1-1970) fue jueves y la semana empieza en lunes', () => {
    // Jueves 0, viernes 1, sábado 2, domingo 3, lunes 4, martes 5, miércoles 6, jueves 7.
    expect(weekdayUnits(0, [1, 2, 3, 4, 5, 6, 7, 8])).toEqual([5, 6, 7, 1 + 8, 2, 3, 4]);
  });
});

describe('calendarSeries', () => {
  const period = (firstDay: number, daily: number[]): DatePeriod => ({ firstDay, lastDay: firstDay + daily.length - 1, units: {}, total: '0', daily });
  const dates = (previous: DatePeriod, current: DatePeriod): PurchaseDates => ({ today: current.lastDay, previous, current });

  it('sin serie larga cubre solo los dos periodos', () => {
    const s = calendarSeries(dates(period(10, [1, 2]), period(12, [3, 4])), null);
    expect(s).toEqual({ first: 10, values: [1, 2, 3, 4] });
  });

  it('los días anteriores salen del periodo previo y, si no, de la serie larga', () => {
    const long = dates(period(0, [9, 9, 9, 9, 9, 9]), period(6, [8, 8, 8, 8, 8, 8]));
    const s = calendarSeries(dates(period(10, [1, 2]), period(12, [3, 4])), long);
    expect(s.first).toBe(0);
    expect(s.values).toEqual([9, 9, 9, 9, 9, 9, 8, 8, 8, 8, 1, 2, 3, 4]);
  });

  it('el periodo actual manda sobre la serie larga y lo que falta es null', () => {
    const long = dates(period(10, [7]), period(11, [7, 7]));
    const s = calendarSeries(dates(period(12, [1]), period(13, [2])), long);
    expect(s.values).toEqual([7, 7, 1, 2]);
    const gap = calendarSeries(dates(period(1, [1]), period(3, [2])), dates(period(0, [5]), period(5, [5])));
    expect(gap.values.slice(0, 4)).toEqual([5, 1, null, 2]);
    expect(calendarMax({ first: 0, values: [null, 3, 1] })).toBe(3);
  });
});

describe('píldoras de tendencias del informe', () => {
  const data = history({ totals: { current: { signalsTops: '245' }, previous: { signalsTops: '196' } } });

  it('pone a cada subcategoría su variación frente al periodo anterior', () => {
    expect(trendChip('Camisetas: 245', data, SUBCATEGORY_LABELS.es)).toEqual({ name: 'Camisetas', count: '245', change: 0.25 });
  });

  it('sin variación si el nombre no es de una subcategoría o no hay datos del periodo', () => {
    expect(trendChip('Zapatos raros: 3', data, SUBCATEGORY_LABELS.es)?.change).toBeNull();
    expect(trendChip('Camisetas: 245', null, SUBCATEGORY_LABELS.es)?.change).toBeNull();
  });

  it('lo que no tiene la forma «Nombre: N» se deja tal cual', () => {
    expect(trendChip('Camisetas al alza', data, SUBCATEGORY_LABELS.es)).toBeNull();
  });
});
