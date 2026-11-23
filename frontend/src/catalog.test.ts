import { describe, expect, it } from 'vitest';
import {
  cartLinesFrom, DEFAULT_SIZE, fitsReceipt, MAX_RECEIPT_LINES, PRODUCTS, PRODUCTS_BY_ID, rollupCart, sizeLabel,
  unitsBySubcategory, type CartLine, type Product,
} from './catalog.ts';

const product = (id: string, extra: Partial<Product> = {}): Product => ({
  id, subcategory: id, name: { es: id, en: id }, priceCents: 100, image: '', stockKeyword: '', ...extra,
});
const lineOf = (id: string, extra: Partial<Product> = {}, size?: number): CartLine => ({ product: product(id, extra), qty: 1, size });
const fullCart = (n: number): CartLine[] => Array.from({ length: n }, (_, i) => lineOf(`s${i}`));

describe('el límite de líneas del recibo', () => {
  it('con línea libre cabe cualquier producto', () => {
    expect(fitsReceipt(rollupCart(fullCart(MAX_RECEIPT_LINES - 1)), lineOf('nueva'))).toBe(true);
  });

  it('con el recibo lleno no cabe un producto que abre línea nueva', () => {
    expect(fitsReceipt(rollupCart(fullCart(MAX_RECEIPT_LINES)), lineOf('nueva'))).toBe(false);
  });

  it('con el recibo lleno sí caben más unidades de una línea ya presente', () => {
    expect(fitsReceipt(rollupCart(fullCart(MAX_RECEIPT_LINES)), lineOf('s0'))).toBe(true);
  });

  it('con el recibo lleno, la misma subcategoría en otra talla abre línea y no cabe', () => {
    const shoes = { subcategory: 'footwear', sizeKind: 'shoe' as const };
    const rollup = rollupCart([...fullCart(MAX_RECEIPT_LINES - 1), lineOf('a', shoes, 42)]);
    expect(fitsReceipt(rollup, lineOf('b', shoes, 42))).toBe(true);
    expect(fitsReceipt(rollup, lineOf('b', shoes, 38))).toBe(false);
  });
});

describe('el rollup de la cesta', () => {
  const running = PRODUCTS_BY_ID['zapatillas-running'];
  const trekking = PRODUCTS_BY_ID['botas-trekking'];

  it('junta lo que comparte subcategoría, color y talla', () => {
    const blueShoes = { subcategory: 'footwear', color: 'blue' as const, sizeKind: 'shoe' as const, priceCents: 5000 };
    const rollup = rollupCart([
      { product: product('a', blueShoes), qty: 2, size: 42 },
      { product: product('b', blueShoes), qty: 1, size: 42 },
    ]);
    expect(rollup).toEqual([
      { subcategory: 'footwear', color: 'blue', size: { scale: 'shoe', value: 42 }, qty: 3, amountCents: 15000 },
    ]);
  });

  it('separa por talla y por color aunque la subcategoría sea la misma', () => {
    const rollup = rollupCart([
      { product: running, qty: 1, size: 42 },
      { product: running, qty: 1, size: 38 },
      { product: trekking, qty: 1, size: 42 },
    ]);
    expect(rollup).toHaveLength(3);
    expect(unitsBySubcategory(rollup)).toEqual([{ subcategory: 'footwear', qty: 3 }]);
  });

  it('ordena por importe, de mayor a menor', () => {
    const rollup = rollupCart([lineOf('barato', { priceCents: 100 }), lineOf('caro', { priceCents: 900 })]);
    expect(rollup.map(r => r.subcategory)).toEqual(['caro', 'barato']);
  });

  it('un producto sin color ni talla lleva "sin color" y ninguna talla', () => {
    expect(rollupCart([lineOf('cafe')])[0]).toMatchObject({ color: 'none', size: null });
  });
});

describe('la cesta', () => {
  it('pone la talla por defecto si no se ha elegido otra, y ninguna si el producto no tiene', () => {
    const lines = cartLinesFrom({ 'zapatillas-running': 1, 'camiseta-algodon': 2, cafeteria: 1 }, { 'camiseta-algodon': 5 });
    expect(lines.map(l => [l.product.id, l.size])).toEqual([
      ['zapatillas-running', DEFAULT_SIZE.shoe], ['camiseta-algodon', 5], ['cafeteria', undefined],
    ]);
  });

  it('ignora productos que ya no están en el catálogo y cantidades a cero', () => {
    expect(cartLinesFrom({ 'no-existe': 2, cafeteria: 0 })).toEqual([]);
  });
});

describe('las tallas', () => {
  it('el calzado se escribe con su número y la ropa con su letra', () => {
    expect(sizeLabel('shoe', 42)).toBe('42');
    expect(sizeLabel('apparel', 0)).toBe('XXS');
    expect(sizeLabel('apparel', 3)).toBe('M');
  });

  it('todo producto con talla es de moda o deporte, y lleva color', () => {
    const sized = PRODUCTS.filter(p => p.sizeKind);
    expect(sized.length).toBeGreaterThan(8);
    expect(sized.every(p => p.color)).toBe(true);
  });
});
