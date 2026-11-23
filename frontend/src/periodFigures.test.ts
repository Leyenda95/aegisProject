import { describe, expect, it } from 'vitest';
import { AMOUNT_FIELDS, type History } from './api.ts';
import { dateFigures, sharedFigures } from './periodFigures.ts';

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
