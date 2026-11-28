import { describe, expect, it } from 'vitest';
import { dimensionName, keyLabel } from './labels.ts';

describe('nombre de una dimensión (dimensionName)', () => {
  it('sale en el idioma elegido', () => {
    expect(dimensionName('cat', 'es')).toBe('Categoría');
    expect(dimensionName('cat', 'en')).toBe('Category');
    expect(dimensionName('weekday', 'es')).toBe('Día de la compra');
    expect(dimensionName('age', 'en')).toBe('Age of buyers');
  });
});

describe('nombre de una clave (keyLabel)', () => {
  it('categoría y subcategoría desde su contador', () => {
    expect(keyLabel('cat', 'signalsFashion', 'es')).toBe('Moda');
    expect(keyLabel('sub', 'signalsFastfood', 'es')).toBe('Comida rápida');
    expect(keyLabel('sub', 'signalsFastfood', 'en')).toBe('Fast food');
  });

  it('tramos y días por posición, el 0 es domingo', () => {
    expect(keyLabel('weekday', '0', 'es')).toBe('Domingo');
    expect(keyLabel('weekday', '0', 'en')).toBe('Sunday');
    expect(keyLabel('age', '1', 'es')).toBe('25 a 34');
    expect(keyLabel('amount', '0', 'es')).toBe('Menos de 20 €');
    expect(keyLabel('avg', '4', 'en')).toBe('€300 or more');
  });

  it('una clave desconocida devuelve la clave', () => {
    expect(keyLabel('cat', 'signalsNada', 'es')).toBe('signalsNada');
    expect(keyLabel('sub', 'signalsNada', 'es')).toBe('signalsNada');
    expect(keyLabel('age', '99', 'es')).toBe('99');
  });
});
