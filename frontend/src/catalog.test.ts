import { describe, expect, it } from 'vitest';
import {
  cartLinesFrom, DEFAULT_SIZE, fitsReceipt, MAX_LINE_QTY, MAX_RECEIPT_LINES, MAX_RECEIPT_QTY, PRODUCTS, PRODUCTS_BY_ID, receiptWithinLimits, rollupCart, sizeLabel,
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

describe('el tope de unidades por línea', () => {
  const units = (id: string, qty: number, extra: Partial<Product> = {}): CartLine => ({ product: product(id, extra), qty });

  it('se pueden sumar unidades hasta MAX_LINE_QTY, y ni una más', () => {
    expect(fitsReceipt(rollupCart([units('cafe', MAX_LINE_QTY - 1)]), lineOf('cafe'))).toBe(true);
    expect(fitsReceipt(rollupCart([units('cafe', MAX_LINE_QTY)]), lineOf('cafe'))).toBe(false);
  });

  it('cuenta la línea del recibo, no el producto: dos productos que se enrollan juntos comparten tope', () => {
    const rollup = rollupCart([units('a', MAX_LINE_QTY - 1, { subcategory: 'cafes' }), units('b', 1, { subcategory: 'cafes' })]);
    expect(fitsReceipt(rollup, lineOf('c', { subcategory: 'cafes' }))).toBe(false);
    expect(fitsReceipt(rollup, lineOf('d', { subcategory: 'tools' }))).toBe(true);
  });

  it('receiptWithinLimits rechaza una línea con demasiadas unidades o demasiadas líneas', () => {
    expect(receiptWithinLimits(rollupCart([units('cafe', MAX_LINE_QTY)]))).toBe(true);
    expect(receiptWithinLimits(rollupCart([units('cafe', MAX_LINE_QTY + 1)]))).toBe(false);
    expect(receiptWithinLimits(rollupCart(fullCart(MAX_RECEIPT_LINES)))).toBe(true);
    expect(receiptWithinLimits(rollupCart(fullCart(MAX_RECEIPT_LINES + 1)))).toBe(false);
  });
});

describe('el tope de unidades del recibo entero', () => {
  const units = (id: string, qty: number): CartLine => ({ product: product(id), qty });
  // Líneas distintas, cada una dentro de su tope, que suman `total` unidades.
  const spread = (total: number): CartLine[] => {
    const lines: CartLine[] = [];
    for (let left = total, i = 0; left > 0; left -= MAX_LINE_QTY, i++) lines.push(units(`l${i}`, Math.min(left, MAX_LINE_QTY)));
    return lines;
  };

  it('se pueden sumar unidades hasta MAX_RECEIPT_QTY, y ni una más, en una línea nueva o en una ya presente', () => {
    expect(fitsReceipt(rollupCart(spread(MAX_RECEIPT_QTY - 1)), lineOf('nueva'))).toBe(true);
    expect(fitsReceipt(rollupCart(spread(MAX_RECEIPT_QTY)), lineOf('nueva'))).toBe(false);
    const almost = [units('a', 1), ...spread(MAX_RECEIPT_QTY - 1)];
    expect(fitsReceipt(rollupCart(almost), lineOf('a'))).toBe(false);
  });

  it('receiptWithinLimits rechaza un recibo con más de MAX_RECEIPT_QTY unidades', () => {
    expect(receiptWithinLimits(rollupCart(spread(MAX_RECEIPT_QTY)))).toBe(true);
    expect(receiptWithinLimits(rollupCart(spread(MAX_RECEIPT_QTY + 1)))).toBe(false);
  });
});
