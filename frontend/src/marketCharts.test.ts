import { describe, expect, it } from 'vitest';
import { CATEGORIES } from './api.ts';
import { SECTOR_ORDER, axisScale, betweenMarks, cumulative, dateMarks, dotOffset, labelled, logScale, logTicks, pairUp, percentile, resample, stackStops, wave } from './marketCharts.ts';

describe('ejes', () => {
  it('marcas enteras desde cero, ninguna por encima de los datos, y nunca demasiadas', () => {
    for (const max of [1, 2, 3, 4, 5, 7, 11, 24, 99, 130, 845, 999, 4849, 5001, 15187, 43996, 180000]) {
      const { top, ticks } = axisScale(max);
      expect(ticks[0]).toBe(0);
      expect(ticks.length).toBeGreaterThanOrEqual(2);
      expect(ticks.length).toBeLessThanOrEqual(5);
      expect(ticks.every(Number.isInteger)).toBe(true);
      expect(ticks.at(-1)!).toBeLessThanOrEqual(max);
      expect(top).toBeGreaterThanOrEqual(max);
      expect(top).toBeLessThan(max * 1.05);
    }
    expect(axisScale(845).ticks).toEqual([0, 200, 400, 600, 800]);
  });
  it('sin datos hay eje igualmente', () => expect(axisScale(0)).toEqual({ top: 1, ticks: [0, 1] }));
  it('la última fecha siempre lleva etiqueta', () => {
    expect(labelled(28, 480, 84)).toContain(27);
    expect(labelled(28, 480, 84).length).toBeLessThanOrEqual(6);
    expect(labelled(5, 10, 84)).toEqual([4]);
  });
  it('el logarítmico va de 1 en 1, 2 y 5', () => expect(logTicks(120)).toEqual([1, 2, 5, 10, 20, 50, 100]));
  it('y empieza en la marca de debajo del menor, sin sitio vacío', () => {
    expect(logScale([11, 300, 900]).ticks).toEqual([10, 20, 50, 100, 200, 500, 1000]);
    expect(logScale([1.2, 40]).low).toBe(1);
    expect(logScale([])).toMatchObject({ low: 1, ticks: [1, 2] });
  });
});

describe('series', () => {
  it('acumulado', () => expect(cumulative([3, 0, 4])).toEqual([3, 3, 7]));
  it('percentiles', () => {
    expect(percentile([4, 1, 3, 2], 0.5)).toBe(3);
    expect(percentile([], 0.5)).toBe(0);
  });
  it('un punto nunca sale del hueco de su fecha', () => {
    for (let i = 0; i < 32; i++) expect(Math.abs(dotOffset(i))).toBeLessThanOrEqual(0.36);
  });
  it('los cortes de una barra se tocan y llenan la barra, sin tramos vacíos', () => {
    expect(stackStops([{ value: 1, color: 'a' }, { value: 0, color: 'b' }, { value: 3, color: 'c' }]))
      .toEqual([{ color: 'a', from: 0, to: 0.25 }, { color: 'c', from: 0.25, to: 1 }]);
    expect(stackStops([])).toEqual([]);
  });
  it('están todos los sectores', () => expect([...SECTOR_ORDER].sort()).toEqual([...CATEGORIES].sort()));
});

describe('paso de un periodo a otro', () => {
  it('cada barra de los dos lados tiene pareja, y solo una cuenta como primera', () => {
    for (const [from, to] of [[28, 13], [7, 28], [13, 13], [1, 5]]) {
      const pairs = pairUp(from, to);
      expect(pairs.length).toBe(Math.max(from, to));
      expect(new Set(pairs.map(p => p.a)).size).toBe(from);
      expect(new Set(pairs.map(p => p.b)).size).toBe(to);
      expect(pairs.filter(p => p.firstFrom).length).toBe(from);
      expect(pairs.filter(p => p.firstTo).length).toBe(to);
    }
    expect(pairUp(0, 4)).toEqual([]);
  });
  it('la curva remuestreada conserva los extremos', () => {
    expect(resample([0, 10], 3)).toEqual([0, 5, 10]);
    expect(resample([4, 1, 9], 5).at(-1)).toBe(9);
    expect(resample([], 2)).toEqual([0, 0]);
  });
  it('todas las piezas salen de 0 y llegan a 1', () => {
    for (const i of [0, 5, 9]) { expect(wave(0, i, 10)).toBe(0); expect(wave(1, i, 10)).toBe(1); }
  });
  it('las etiquetas que se quedan viajan y las demás se cruzan; acaba en las nuevas', () => {
    const from = dateMarks([{ text: '1 dic', at: 0 }, { text: '8 dic', at: 50 }]);
    const to = dateMarks([{ text: '8 dic', at: 10 }, { text: '9 dic', at: 90 }]);
    expect(betweenMarks(from, to, 0).map(m => [m.text, m.at, m.alpha])).toEqual([['1 dic', 0, 1], ['8 dic', 50, 1], ['9 dic', 90, 0]]);
    expect(betweenMarks(from, to, 1)).toEqual(to);
  });
  it('dos fechas con el mismo texto no comparten id', () => {
    expect(new Set(dateMarks([{ text: '17 dic', at: 0 }, { text: '17 dic', at: 90 }]).map(m => m.id)).size).toBe(2);
  });
});
