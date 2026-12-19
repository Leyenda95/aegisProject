import { describe, expect, it } from 'vitest';
import { columnLayout, squarify, type Rect } from './treemap.ts';

const EPS = 1e-9;

function overlap(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

const items = [
  { id: 'a', value: 40 }, { id: 'b', value: 25 }, { id: 'c', value: 15 },
  { id: 'd', value: 10 }, { id: 'e', value: 6 }, { id: 'f', value: 4 },
];

describe('reparto del treemap (squarify)', () => {
  for (const [name, box] of [
    ['ancha', { x: 0, y: 0, w: 800, h: 200 }],
    ['alta', { x: 10, y: 20, w: 150, h: 600 }],
  ] as [string, Rect][]) {
    describe(`caja ${name}`, () => {
      const cells = squarify(items, box);
      const total = items.reduce((s, i) => s + i.value, 0);

      it('cada área es proporcional a su valor', () => {
        cells.forEach((c, i) => {
          const expected = (items[i].value / total) * box.w * box.h;
          expect(Math.abs(c.w * c.h - expected) / expected).toBeLessThan(1e-6);
        });
      });

      it('todas las celdas caen dentro de la caja', () => {
        for (const c of cells) {
          expect(c.x).toBeGreaterThanOrEqual(box.x - EPS);
          expect(c.y).toBeGreaterThanOrEqual(box.y - EPS);
          expect(c.x + c.w).toBeLessThanOrEqual(box.x + box.w + 1e-6);
          expect(c.y + c.h).toBeLessThanOrEqual(box.y + box.h + 1e-6);
        }
      });

      it('no se solapan y suman el área de la caja', () => {
        for (let i = 0; i < cells.length; i++) {
          for (let j = i + 1; j < cells.length; j++) expect(overlap(cells[i], cells[j])).toBeLessThan(1e-6);
        }
        const sum = cells.reduce((s, c) => s + c.w * c.h, 0);
        expect(Math.abs(sum - box.w * box.h) / (box.w * box.h)).toBeLessThan(1e-6);
      });

      it('salen en el orden en que entraron y conservan sus datos', () => {
        expect(cells.map(c => c.id)).toEqual(items.map(i => i.id));
      });
    });
  }

  it('los valores cero o negativos no ocupan sitio', () => {
    const cells = squarify([{ id: 'a', value: 10 }, { id: 'z', value: 0 }, { id: 'n', value: -5 }, { id: 'b', value: 10 }], { x: 0, y: 0, w: 100, h: 100 });
    expect(cells.map(c => c.id)).toEqual(['a', 'z', 'n', 'b']);
    expect(cells[1].w * cells[1].h).toBe(0);
    expect(cells[2].w * cells[2].h).toBe(0);
    expect(cells[0].w * cells[0].h).toBeCloseTo(5000, 6);
    expect(cells[3].w * cells[3].h).toBeCloseTo(5000, 6);
  });

  it('sin elementos, nada; con todo a cero o la caja vacía, todo a área cero', () => {
    expect(squarify([], { x: 0, y: 0, w: 10, h: 10 })).toEqual([]);
    for (const cells of [
      squarify([{ value: 0 }, { value: -1 }], { x: 0, y: 0, w: 10, h: 10 }),
      squarify([{ value: 3 }, { value: 2 }], { x: 5, y: 5, w: 0, h: 10 }),
      squarify([{ value: 3 }], { x: 5, y: 5, w: 10, h: 0 }),
    ]) {
      expect(cells.length).toBeGreaterThan(0);
      for (const c of cells) expect(c.w * c.h).toBe(0);
    }
  });

  it('un solo elemento llena la caja', () => {
    expect(squarify([{ value: 7 }], { x: 1, y: 2, w: 30, h: 40 })).toEqual([{ value: 7, x: 1, y: 2, w: 30, h: 40 }]);
  });
});

describe('reparto en columnas (columnLayout)', () => {
  const box = { x: 10, y: 20, w: 1000, h: 400 };
  const columns = [[{ id: 'a', value: 50 }], [{ id: 'b', value: 15 }, { id: 'c', value: 5 }], [{ id: 'd', value: 29 }, { id: 'e', value: 1 }]];

  it('columnas de izquierda a derecha y elementos de arriba abajo, con áreas proporcionales', () => {
    const cells = columnLayout(columns, box);
    expect(cells.map(c => c.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    for (const c of cells) expect(c.w * c.h).toBeCloseTo((c.value / 100) * box.w * box.h, 6);
    expect(cells.map(c => Math.round(c.x))).toEqual([10, 510, 510, 710, 710]);
    expect(cells.map(c => Math.round(c.y))).toEqual([20, 20, 320, 20, 407]);
  });

  it('una columna vacía no ocupa sitio y un solo elemento llena la caja', () => {
    expect(columnLayout([[], [{ value: 7 }], []], box)).toEqual([{ value: 7, ...box }]);
    expect(columnLayout([], box)).toEqual([]);
  });
});
