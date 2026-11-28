import { describe, expect, it } from 'vitest';
import { DEFAULT_LAB, DIMENSIONS, MAX_SERIES, addSeries, crossOptions, exactness, index100, isProduct, labFromParams, metricOf, sourceOf, trustOf, withLab } from './lab.ts';

const params = (query: string) => new URLSearchParams(query);

describe('lo elegido en el laboratorio, leído de la URL (labFromParams)', () => {
  it('sin parámetros, lo de por defecto', () => {
    expect(labFromParams(params(''))).toEqual(DEFAULT_LAB);
    expect(DEFAULT_LAB).toEqual({ tab: 'pulse', range: '30d', category: null, compare: true });
  });

  it('lee cada parámetro', () => {
    expect(labFromParams(params('tab=sectors')).tab).toBe('sectors');
    expect(labFromParams(params('tab=buyers')).tab).toBe('buyers');
    expect(labFromParams(params('range=7d')).range).toBe('7d');
    expect(labFromParams(params('range=365d')).range).toBe('365d');
    expect(labFromParams(params('cat=fashion')).category).toBe('fashion');
    expect(labFromParams(params('cmp=0')).compare).toBe(false);
  });

  it('un valor que no se entiende cae al de por defecto', () => {
    expect(labFromParams(params('tab=nada&range=2d&cat=nada&cmp=1'))).toEqual(DEFAULT_LAB);
  });
});

describe('los parámetros tras un cambio (withLab)', () => {
  it('escribe solo lo que no va por defecto', () => {
    expect(withLab(params(''), { tab: 'sectors', range: '90d' }).toString()).toBe('tab=sectors&range=90d');
    expect(withLab(params(''), { category: 'food', compare: false }).toString()).toBe('cat=food&cmp=0');
    expect(withLab(params(''), { tab: 'pulse', range: '30d', compare: true }).toString()).toBe('');
  });

  it('al volver a lo de por defecto quita el parámetro', () => {
    const chosen = params('tab=sectors&range=90d&cat=fashion&cmp=0');
    expect(withLab(chosen, { tab: 'pulse' }).toString()).toBe('range=90d&cat=fashion&cmp=0');
    expect(withLab(chosen, { range: '30d', category: null, compare: true }).toString()).toBe('tab=sectors');
  });

  it('conserva lo elegido antes y lo que no es suyo', () => {
    const next = withLab(params('view=offers&lang=en&range=7d'), { tab: 'buyers' });
    expect(next.get('view')).toBe('offers');
    expect(next.get('lang')).toBe('en');
    expect(next.get('range')).toBe('7d');
    expect(next.get('tab')).toBe('buyers');
  });

  it('no toca los parámetros que recibe', () => {
    const original = params('range=7d');
    withLab(original, { tab: 'sectors' });
    expect(original.toString()).toBe('range=7d');
  });
});

describe('el constructor: con qué se cruza (crossOptions)', () => {
  it('nunca consigo misma ni producto con producto', () => {
    for (const a of DIMENSIONS) {
      const opts = crossOptions(a);
      expect(opts).not.toContain(a);
      if (isProduct(a)) expect(opts.some(isProduct)).toBe(false);
    }
    expect(crossOptions('cat')).toEqual(['amount', 'weekday', 'age', 'avg']);
    expect(crossOptions('age')).toEqual(['cat', 'sub', 'amount', 'weekday', 'avg']);
  });
});

describe('el constructor: de dónde sale el dato (sourceOf)', () => {
  it('una dimensión sin categoría o producto, contadores', () => {
    for (const d of DIMENSIONS) expect(sourceOf(d, null, null)).toBe('counters');
    expect(sourceOf('sub', null, 'fashion')).toBe('counters');
    expect(sourceOf('cat', null, 'fashion')).toBe('counters');
  });

  it('con categoría, el día va a unitsByDay y el resto a señal a señal', () => {
    expect(sourceOf('weekday', null, 'fashion')).toBe('unitsByDay');
    expect(sourceOf('amount', null, 'fashion')).toBe('perSignal');
    expect(sourceOf('age', null, 'fashion')).toBe('perSignal');
    expect(sourceOf('avg', null, 'fashion')).toBe('perSignal');
  });

  it('cruces: producto con día en unitsByDay, los demás señal a señal', () => {
    expect(sourceOf('sub', 'weekday', null)).toBe('unitsByDay');
    expect(sourceOf('weekday', 'cat', null)).toBe('unitsByDay');
    expect(sourceOf('amount', 'age', null)).toBe('perSignal');
    expect(sourceOf('sub', 'amount', null)).toBe('perSignal');
    expect(sourceOf('age', 'cat', null)).toBe('perSignal');
  });
});

describe('el constructor: exactitud, confianza y métrica', () => {
  it('exactness', () => {
    expect(exactness('counters')).toBe('exact');
    expect(exactness('unitsByDay')).toBe('exact');
    expect(exactness('perSignal')).toBe('perSignal');
  });

  it('trustOf: probado, declarado o las dos', () => {
    expect(trustOf('sub', null)).toEqual(['proven']);
    expect(trustOf('weekday', 'amount')).toEqual(['proven']);
    expect(trustOf('age', null)).toEqual(['declared']);
    expect(trustOf('age', 'avg')).toEqual(['declared']);
    expect(trustOf('age', 'cat')).toEqual(['proven', 'declared']);
  });

  it('metricOf: unidades o señales', () => {
    expect(metricOf('cat', null, null)).toBe('units');
    expect(metricOf('amount', 'sub', null)).toBe('units');
    expect(metricOf('amount', null, null)).toBe('signals');
    expect(metricOf('age', 'avg', null)).toBe('signals');
    expect(metricOf('weekday', null, null)).toBe('signals');
    expect(metricOf('weekday', null, 'food')).toBe('units');
    expect(metricOf('weekday', 'cat', null)).toBe('units');
    expect(metricOf('weekday', 'age', null)).toBe('signals');
  });
});

describe('el constructor: índice 100 y series', () => {
  it('index100 pone el máximo en 100', () => {
    expect(index100([50, 100, 25])).toEqual([50, 100, 25]);
    expect(index100([2, 4])).toEqual([50, 100]);
    expect(index100([1, 3])).toEqual([33, 100]);
  });

  it('index100 con ceros o vacío', () => {
    expect(index100([0, 0])).toEqual([0, 0]);
    expect(index100([])).toEqual([]);
  });

  it('addSeries no repite y llega a tres', () => {
    expect(addSeries([], 'a')).toEqual(['a']);
    expect(addSeries(['a'], 'a')).toEqual(['a']);
    const full = ['a', 'b', 'c'];
    expect(addSeries(full, 'd')).toEqual(full);
    expect(addSeries(full, 'd')).not.toBe(full);
    expect(MAX_SERIES).toBe(3);
  });
});
