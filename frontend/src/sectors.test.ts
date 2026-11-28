import { describe, expect, it } from 'vitest';
import { CATEGORIES, SUBCATEGORIES, type History } from './api.ts';
import {
  changeMark, comparable, counterChange, movers, sectorRows, sortSectors, subcategoryField,
  type CategoryRow, type SectorRow,
} from './sectors.ts';

type Period = Pick<History, 'totals' | 'demo'>;

function period(current: Record<string, string>, previous: Record<string, string> | null = null, demo = { current: '0', previous: '0' }): Period {
  return { totals: { current, previous }, demo } as Period;
}

// Moda sube (shoes +100%, tops -50%), comida baja.
const NOW = { totalSignals: '100', signalsFashion: '60', signalsShoes: '40', signalsTops: '10', signalsFood: '40', signalsGroceries: '20' };
const BEFORE = { totalSignals: '100', signalsFashion: '50', signalsShoes: '20', signalsTops: '20', signalsFood: '50', signalsGroceries: '0' };

const names = (r: { category: string; subcategory?: string }) => r.subcategory ?? r.category;

describe('subcategoryField', () => {
  it('pone el prefijo signals y la inicial en mayúscula', () => {
    expect(subcategoryField('shoes')).toBe('signalsShoes');
    expect(subcategoryField('other')).toBe('signalsOther');
  });
});

describe('comparable', () => {
  it('sin periodo anterior no se compara', () => {
    expect(comparable(period(NOW))).toBe(false);
  });
  it('con demo en el periodo actual o en el anterior no se compara', () => {
    expect(comparable(period(NOW, BEFORE, { current: '5', previous: '0' }))).toBe(false);
    expect(comparable(period(NOW, BEFORE, { current: '0', previous: '5' }))).toBe(false);
  });
  it('con anterior y sin demo, sí', () => {
    expect(comparable(period(NOW, BEFORE))).toBe(true);
  });
});

describe('counterChange', () => {
  it('es null si antes era cero, si no se compara o si no hay datos', () => {
    expect(counterChange(period(NOW, BEFORE), 'signalsGroceries')).toBeNull();
    expect(counterChange(period(NOW), 'signalsShoes')).toBeNull();
    expect(counterChange(undefined, 'signalsShoes')).toBeNull();
  });
  it('da la variación relativa', () => {
    expect(counterChange(period(NOW, BEFORE), 'signalsShoes')).toBe(1);
    expect(counterChange(period(NOW, BEFORE), 'signalsTops')).toBe(-0.5);
  });
});

describe('sectorRows', () => {
  it('con los totales vacíos da las 6 categorías a cero y sin variación', () => {
    const rows = sectorRows(period({}));
    expect(rows.map(r => r.category)).toEqual([...CATEGORIES]);
    for (const r of rows) {
      expect(r.units).toBe(0);
      expect(r.share).toBe(0);
      expect(r.change).toBeNull();
      expect(r.subcategories.map(s => s.subcategory)).toEqual([...SUBCATEGORIES[r.category]]);
    }
  });

  it('con periodo anterior da variaciones y cuotas sobre totalSignals', () => {
    const fashion = sectorRows(period(NOW, BEFORE)).find(r => r.category === 'fashion')!;
    expect(fashion.units).toBe(60);
    expect(fashion.share).toBe(0.6);
    expect(fashion.change).toBeCloseTo(0.2);
    const shoes = fashion.subcategories.find(s => s.subcategory === 'shoes')!;
    expect(shoes).toMatchObject({ field: 'signalsShoes', units: 40, share: 0.4, change: 1, category: 'fashion' });
  });

  it('con carga de demo ninguna variación se calcula', () => {
    const rows = sectorRows(period(NOW, BEFORE, { current: '100', previous: '0' }));
    for (const r of rows) {
      expect(r.change).toBeNull();
      for (const s of r.subcategories) expect(s.change).toBeNull();
    }
  });

  it('la categoría other tiene una sola subcategoría, other', () => {
    const other = sectorRows(period({ totalSignals: '10', signalsOther: '10' })).find(r => r.category === 'other')!;
    expect(other.subcategories).toHaveLength(1);
    expect(other.subcategories[0]).toMatchObject({ subcategory: 'other', field: 'signalsOther' });
  });

  it('byRange solo trae los periodos que se han pasado', () => {
    const rows = sectorRows(period(NOW, BEFORE), { '7d': period(NOW, BEFORE) });
    const shoes = rows.find(r => r.category === 'fashion')!.subcategories.find(s => s.subcategory === 'shoes')!;
    expect(shoes.byRange).toEqual({ '7d': 1 });
    expect(sectorRows(period(NOW, BEFORE))[0].byRange).toEqual({});
  });
});

describe('sortSectors', () => {
  const rows = sectorRows(period(NOW, BEFORE));
  const order = (rs: CategoryRow[]) => rs.map(r => r.category).filter(c => c === 'fashion' || c === 'food');

  it('por unidades de mayor a menor, categorías y subcategorías', () => {
    const sorted = sortSectors(rows, 'units', 'desc', names);
    expect(order(sorted)).toEqual(['fashion', 'food']);
    const subs = sorted.find(r => r.category === 'fashion')!.subcategories;
    expect(subs[0].subcategory).toBe('shoes');
  });

  it('por nombre ascendente con la función de etiquetas', () => {
    const sorted = sortSectors(rows, 'name', 'asc', r => (r.category === 'fashion' ? 'zzz' : r.category));
    expect(sorted[sorted.length - 1].category).toBe('fashion');
  });

  it('por variación deja los null al final en los dos sentidos', () => {
    for (const dir of ['asc', 'desc'] as const) {
      const sorted = sortSectors(rows, 'change', dir, names);
      expect(sorted.slice(-4).every(r => r.change === null)).toBe(true);
      const subs = sorted.find(r => r.category === 'fashion')!.subcategories;
      expect(subs.slice(-3).every(s => s.change === null)).toBe(true);
    }
    expect(sortSectors(rows, 'change', 'desc', names)[0].category).toBe('fashion');
  });

  it('por ofertas usa la función dada', () => {
    const offers = (r: SectorRow & { category: string }) => (r.category === 'food' ? 5 : 1);
    const sorted = sortSectors(rows, 'offers', 'desc', names, offers);
    expect(sorted[0].category).toBe('food');
  });
});

describe('movers', () => {
  const rows = sectorRows(period(NOW, BEFORE));

  it('up solo trae variaciones positivas', () => {
    expect(movers(rows, 'up').map(s => s.subcategory)).toEqual(['shoes']);
  });

  it('down solo trae variaciones negativas', () => {
    expect(movers(rows, 'down').map(s => s.subcategory)).toEqual(['tops']);
  });

  it('ordena, respeta el límite y el filtro de categoría', () => {
    const many = sectorRows(period(
      { totalSignals: '90', signalsMobile: '30', signalsTablet: '20', signalsComputer: '10' },
      { totalSignals: '90', signalsMobile: '10', signalsTablet: '10', signalsComputer: '5' },
    ));
    expect(movers(many, 'up').map(s => s.subcategory)).toEqual(['mobile', 'tablet', 'computer']);
    expect(movers(many, 'up', 2).map(s => s.subcategory)).toEqual(['mobile', 'tablet']);
    expect(movers(many, 'up', 5, 'fashion')).toEqual([]);
    expect(movers(many, 'up', 5, 'electronics')).toHaveLength(3);
  });

  it('sin periodo comparable queda vacío', () => {
    expect(movers(sectorRows(period(NOW)), 'up')).toEqual([]);
    expect(movers(sectorRows(period(NOW)), 'down')).toEqual([]);
  });
});

describe('marca de variación (changeMark)', () => {
  it('sin marca si es desconocida, no finita o casi nula', () => {
    expect(changeMark(null)).toBeNull();
    expect(changeMark(NaN)).toBeNull();
    expect(changeMark(0)).toBeNull();
    expect(changeMark(0.019)).toBeNull();
    expect(changeMark(-0.019)).toBeNull();
  });
  it('dirección en los dos sentidos, desde el umbral', () => {
    expect(changeMark(0.02)).toBe('up');
    expect(changeMark(0.099)).toBe('up');
    expect(changeMark(0.1)).toBe('up');
    expect(changeMark(0.249)).toBe('up');
    expect(changeMark(0.25)).toBe('up');
    expect(changeMark(-0.02)).toBe('down');
    expect(changeMark(-0.3)).toBe('down');
  });
});
