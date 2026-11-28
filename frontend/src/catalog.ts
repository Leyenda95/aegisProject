import { APPAREL_SIZES, MAX_LINE_QTY, MAX_RECEIPT_QTY } from '../../contract/receipt.ts';
import {
  CATEGORIES, SUBCATEGORIES, SUBCATEGORY_INDEX, type Category, type ColorName, type Lang, type SizeKind,
} from './api.ts';

/**
 * Catálogo de productos de la tienda de demo. Es solo del frontend: nada de
 * esto viaja on-chain. Cuando la tienda cobra una cesta, el recibo sellado
 * lleva unidades e importe por subcategoría, color y talla; el detalle de
 * artículos se queda en el ticket de papel (ver ReceiptTicket).
 *
 * Imágenes: deja las tuyas en `frontend/public/images/products/<id>.webp`
 * (también valen `.png` y `.jpg`). Mientras no exista la local, se usa una
 * foto de stock temporal por palabra clave; si tampoco carga, un emoji.
 */
export type Product = {
  id: string;
  /** Clave de SUBCATEGORIES / enum Subcategory del contrato. */
  subcategory: string;
  name: Record<Lang, string>;
  priceCents: number;
  /** Ruta local sin extensión, ProductImage prueba .webp/.png/.jpg. */
  image: string;
  /** Palabra(s) clave para la foto de stock temporal. */
  stockKeyword: string;
  /** Color del producto; sin él, el recibo lleva "sin color". */
  color?: ColorName;
  /** Escala de tallas del producto; sin ella, no tiene talla. */
  sizeKind?: SizeKind;
};

function mk(
  id: string, subcategory: string, es: string, en: string, priceCents: number, stockKeyword: string,
  color?: ColorName, sizeKind?: SizeKind,
): Product {
  return { id, subcategory, name: { es, en }, priceCents, image: `/images/products/${id}`, stockKeyword, color, sizeKind };
}

export const PRODUCTS: Product[] = [
  // Electrónica
  mk('smartphone-61', 'mobile', 'Smartphone 6,1"', 'Smartphone 6.1"', 69900, 'smartphone'),
  mk('smartphone-plus', 'mobile', 'Smartphone Plus 6,7"', 'Smartphone Plus 6.7"', 99900, 'smartphone'),
  mk('tablet-10', 'tablet', 'Tablet 10"', 'Tablet 10"', 34900, 'tablet'),
  mk('tablet-pro-12', 'tablet', 'Tablet Pro 12"', 'Tablet Pro 12"', 79900, 'tablet computer'),
  mk('laptop-ultraligero', 'computer', 'Portátil ultraligero', 'Ultralight laptop', 109900, 'laptop'),
  mk('sobremesa-compacto', 'computer', 'Sobremesa compacto', 'Compact desktop', 84900, 'desktop computer'),
  mk('camara-sin-espejo', 'camera', 'Cámara sin espejo', 'Mirrorless camera', 74900, 'camera'),
  mk('camara-accion', 'camera', 'Cámara de acción', 'Action camera', 29900, 'action camera'),
  mk('auriculares-inalambricos', 'audio', 'Auriculares inalámbricos', 'Wireless earbuds', 12900, 'earbuds'),
  mk('altavoz-bluetooth', 'audio', 'Altavoz Bluetooth', 'Bluetooth speaker', 5900, 'speaker'),
  mk('consola-portatil', 'gaming', 'Consola portátil', 'Handheld console', 39900, 'game console'),
  mk('mando-inalambrico', 'gaming', 'Mando inalámbrico', 'Wireless controller', 6900, 'gamepad'),

  // Moda
  mk('zapatillas-urbanas', 'shoes', 'Zapatillas urbanas', 'Urban sneakers', 8900, 'sneakers', 'white', 'shoe'),
  mk('botas-cuero', 'shoes', 'Botas de cuero', 'Leather boots', 12900, 'leather boots', 'brown', 'shoe'),
  mk('camiseta-algodon', 'tops', 'Camiseta de algodón', 'Cotton t-shirt', 1900, 't-shirt', 'white', 'apparel'),
  mk('camisa-lino', 'tops', 'Camisa de lino', 'Linen shirt', 3900, 'shirt', 'beige', 'apparel'),
  mk('vaqueros-slim', 'bottoms', 'Vaqueros slim', 'Slim jeans', 5900, 'jeans', 'blue', 'apparel'),
  mk('pantalon-chino', 'bottoms', 'Pantalón chino', 'Chino trousers', 4500, 'chino trousers', 'beige', 'apparel'),
  mk('cinturon-piel', 'accessories', 'Cinturón de piel', 'Leather belt', 2900, 'belt', 'brown'),
  mk('gorra-bordada', 'accessories', 'Gorra bordada', 'Embroidered cap', 1900, 'cap', 'black'),
  mk('chaqueta-vaquera', 'outerwear', 'Chaqueta vaquera', 'Denim jacket', 7900, 'denim jacket', 'blue', 'apparel'),
  mk('abrigo-lana', 'outerwear', 'Abrigo de lana', 'Wool coat', 14900, 'wool coat', 'grey', 'apparel'),

  // Alimentación
  mk('supermercado', 'groceries', 'Supermercado', 'Groceries', 3450, 'supermarket groceries'),
  mk('restaurante', 'restaurant', 'Restaurantes', 'Restaurants', 2800, 'restaurant meal'),
  mk('cafeteria', 'cafes', 'Cafeterías', 'Cafés', 650, 'coffee shop'),
  mk('comida-rapida', 'fastfood', 'Comida rápida', 'Fast food', 950, 'fast food'),
  mk('tienda-local', 'localshops', 'Tiendas locales', 'Local shops', 1290, 'local shop storefront'),

  // Deportes
  mk('esterilla-yoga', 'equipment', 'Esterilla de yoga', 'Yoga mat', 2490, 'yoga mat'),
  mk('mancuernas-set', 'equipment', 'Juego de mancuernas', 'Dumbbell set', 5990, 'dumbbell'),
  mk('camiseta-tecnica', 'clothing', 'Camiseta técnica', 'Technical tee', 2490, 'sportswear', 'red', 'apparel'),
  mk('mallas-running', 'clothing', 'Mallas de running', 'Running tights', 3490, 'running tights', 'black', 'apparel'),
  mk('zapatillas-running', 'footwear', 'Zapatillas de running', 'Running shoes', 9900, 'running shoes', 'blue', 'shoe'),
  mk('botas-trekking', 'footwear', 'Botas de trekking', 'Trekking boots', 11900, 'hiking boots', 'brown', 'shoe'),
  mk('proteina-1kg', 'supplements', 'Proteína en polvo 1 kg', 'Protein powder 1kg', 2990, 'protein powder'),
  mk('barritas-x12', 'supplements', 'Barritas energéticas x12', 'Energy bars x12', 1590, 'energy bar'),

  // Hogar
  mk('silla-escritorio', 'furniture', 'Silla de escritorio', 'Desk chair', 8900, 'office chair'),
  mk('estanteria-modular', 'furniture', 'Estantería modular', 'Modular shelf', 5900, 'shelf'),
  mk('cafetera-espresso', 'appliances', 'Cafetera espresso', 'Espresso machine', 12900, 'espresso machine'),
  mk('aspirador-sin-cable', 'appliances', 'Aspirador sin cable', 'Cordless vacuum', 17900, 'vacuum cleaner'),
  mk('lampara-mesa', 'decor', 'Lámpara de mesa', 'Table lamp', 3900, 'table lamp'),
  mk('cojines-x2', 'decor', 'Juego de cojines x2', 'Cushion set x2', 2490, 'cushion'),
  mk('taladro-inalambrico', 'tools', 'Taladro inalámbrico', 'Cordless drill', 6900, 'power drill'),
  mk('destornilladores-set', 'tools', 'Set de destornilladores', 'Screwdriver set', 1990, 'screwdriver'),

  // Otros
  mk('tarjeta-regalo', 'other', 'Tarjeta regalo', 'Gift card', 2500, 'gift card'),
  mk('articulo-vario', 'other', 'Artículo variado', 'Misc item', 999, 'cardboard box'),
];

export const PRODUCTS_BY_ID: Record<string, Product> = Object.fromEntries(PRODUCTS.map(p => [p.id, p]));

/** Para cada subcategoría, la categoría a la que pertenece (para agrupar el catálogo y etiquetar el sello). */
export const SUBCAT_TO_CATEGORY: Record<string, Category> = Object.fromEntries(
  CATEGORIES.flatMap(c => (SUBCATEGORIES[c] as readonly string[]).map(s => [s, c] as const)),
) as Record<string, Category>;

/** Un número estable a partir de un texto (para elegir siempre lo mismo para lo mismo). */
export function hashId(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Foto de stock temporal, determinista por producto, hasta que exista la imagen local. */
export function stockImageUrl(p: Product): string {
  return `https://loremflickr.com/320/240/${encodeURIComponent(p.stockKeyword)}?lock=${hashId(p.id)}`;
}

/** Tallas que ofrece la caja en cada escala: número de calzado, o posición en APPAREL_SIZES. */
export const SIZE_OPTIONS: Record<SizeKind, readonly number[]> = {
  shoe: [36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47],
  apparel: [1, 2, 3, 4, 5, 6],
};

/** La talla que lleva un producto si en la caja no se elige otra. */
export const DEFAULT_SIZE: Record<SizeKind, number> = { shoe: 42, apparel: 3 };

/** Cómo se escribe una talla: el número en calzado, la letra en ropa. */
export function sizeLabel(kind: SizeKind, value: number): string {
  return kind === 'shoe' ? String(value) : APPAREL_SIZES[value] ?? String(value);
}

export type CartLine = { product: Product; qty: number; /** Talla elegida, si el producto tiene. */ size?: number };

/** La cesta (unidades por producto) con la talla elegida de cada uno; sin elegir, la talla por defecto. */
export function cartLinesFrom(cart: Record<string, number>, sizes: Record<string, number> = {}): CartLine[] {
  return Object.entries(cart)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ product: PRODUCTS_BY_ID[id], qty, id }))
    .filter(l => Boolean(l.product))
    .map(({ product, qty, id }): CartLine => (
      product.sizeKind ? { product, qty, size: sizes[id] ?? DEFAULT_SIZE[product.sizeKind] } : { product, qty }
    ));
}

export function cartTotalCents(lines: CartLine[]): number {
  return lines.reduce((sum, l) => sum + l.product.priceCents * l.qty, 0);
}

/** Cuántas líneas caben en el recibo sellado. Debe coincidir con MAX_RECEIPT_LINES del contrato. */
export const MAX_RECEIPT_LINES = 8;

export { MAX_LINE_QTY, MAX_RECEIPT_QTY };

/** Lo que distingue una línea del recibo de otra: subcategoría, color y talla. */
export type LineVariant = { subcategory: string; color: ColorName; size: { scale: SizeKind; value: number } | null };

export type RollupLine = LineVariant & { qty: number; amountCents: number };

function variantOf(l: CartLine): LineVariant {
  const { product } = l;
  return {
    subcategory: product.subcategory,
    color: product.color ?? 'none',
    size: product.sizeKind ? { scale: product.sizeKind, value: l.size ?? DEFAULT_SIZE[product.sizeKind] } : null,
  };
}

function variantKey(v: LineVariant): string {
  return [v.subcategory, v.color, v.size?.scale ?? '', v.size?.value ?? ''].join('|');
}

/**
 * "Enrolla" la cesta: una línea por cada combinación distinta de
 * subcategoría, color y talla, con unidades e importe sumados. Ordenada por
 * importe descendente (empates por orden del enum del contrato).
 */
export function rollupCart(lines: CartLine[]): RollupLine[] {
  const byVariant = new Map<string, RollupLine>();
  for (const l of lines) {
    const variant = variantOf(l);
    const cur = byVariant.get(variantKey(variant)) ?? { ...variant, qty: 0, amountCents: 0 };
    cur.qty += l.qty;
    cur.amountCents += l.product.priceCents * l.qty;
    byVariant.set(variantKey(variant), cur);
  }
  return [...byVariant.values()].sort((a, b) =>
    (b.amountCents - a.amountCents)
    || (SUBCATEGORY_INDEX.indexOf(a.subcategory) - SUBCATEGORY_INDEX.indexOf(b.subcategory)),
  );
}

/** Unidades por subcategoría: lo que la señal hará público de esta cesta. */
export function unitsBySubcategory(rollup: RollupLine[]): { subcategory: string; qty: number }[] {
  const units = new Map<string, number>();
  for (const r of rollup) units.set(r.subcategory, (units.get(r.subcategory) ?? 0) + r.qty);
  return [...units].map(([subcategory, qty]) => ({ subcategory, qty }));
}

function unitsOf(rollup: RollupLine[]): number {
  return rollup.reduce((sum, r) => sum + r.qty, 0);
}

/**
 * Si la cesta cabe en el recibo al añadir `line`: en una línea ya presente
 * caben unidades hasta MAX_LINE_QTY y en todo el recibo hasta MAX_RECEIPT_QTY
 * (lo que acepta el backend al sellar); una línea nueva, solo si queda sitio
 * en el recibo.
 */
export function fitsReceipt(rollup: RollupLine[], line: CartLine): boolean {
  if (unitsOf(rollup) + line.qty > MAX_RECEIPT_QTY) return false;
  const key = variantKey(variantOf(line));
  const same = rollup.find(r => variantKey(r) === key);
  if (same) return same.qty + line.qty <= MAX_LINE_QTY;
  return rollup.length < MAX_RECEIPT_LINES && line.qty <= MAX_LINE_QTY;
}

/**
 * Si un recibo ya enrollado se puede sellar: cabe en sus líneas, ninguna pasa
 * de MAX_LINE_QTY unidades y entre todas no pasan de MAX_RECEIPT_QTY.
 */
export function receiptWithinLimits(rollup: RollupLine[]): boolean {
  return rollup.length <= MAX_RECEIPT_LINES && rollup.every(r => r.qty <= MAX_LINE_QTY) && unitsOf(rollup) <= MAX_RECEIPT_QTY;
}

export function formatEUR(cents: number, lang: Lang): string {
  return new Intl.NumberFormat(lang === 'es' ? 'es-ES' : 'en-IE', {
    style: 'currency',
    currency: 'EUR',
  }).format(cents / 100);
}

/** La escala de tallas de los productos de una subcategoría, si tienen talla. */
export function sizeKindOf(subcategory: string): SizeKind | undefined {
  return PRODUCTS.find(p => p.subcategory === subcategory && p.sizeKind)?.sizeKind;
}
