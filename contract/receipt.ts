/**
 * Construcción de recibos con la forma exacta que espera el contrato, y su
 * versión en JSON (la que viaja en el QR y entre navegador y backend).
 *
 * Un solo sitio para el relleno de líneas: tienda (sella) y cliente
 * (publica) deben producir el mismo recibo o el compromiso no coincide.
 *
 * Solo importa TIPOS del contrato compilado: se puede usar en el navegador
 * sin cargar el runtime de Compact (~11 MB de WebAssembly).
 */
import type { Color, Receipt, ReceiptLine, SizeScale, Subcategory } from './managed/aegis/contract/index.js';

/** Un circuito ZK tiene tamaño fijo: el recibo lleva siempre 8 líneas y lineCount dice cuántas cuentan. */
export const MAX_RECEIPT_LINES = 8;

/**
 * Unidades que puede llevar una línea al sellar un recibo en la caja de la
 * demo (POST /attest-receipt). No es un límite del contrato (qty es un
 * Uint<16>): es para que una sola venta no dispare los contadores públicos.
 */
export const MAX_LINE_QTY = 20;

/**
 * Unidades que puede llevar un recibo entero, sumando sus líneas, al sellarlo
 * en la caja de la demo. Como MAX_LINE_QTY, no es un límite del contrato:
 * sin él, ocho líneas de 20 unidades moverían los contadores igual de mucho.
 */
export const MAX_RECEIPT_QTY = 40;

// Valores de los enums del contrato (Color.none, SizeScale.*), escritos a
// mano para no importar el módulo compilado. El test de receipt los compara
// con los del contrato.
export const NO_COLOR = 0 as Color;
export const NO_SIZE = 0 as SizeScale;
export const SHOE_SIZE = 1 as SizeScale;
export const APPAREL_SIZE = 2 as SizeScale;

/** Tallas de ropa en orden; la talla se guarda como posición en esta lista. */
export const APPAREL_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL'] as const;

export type ReceiptLineInput = {
  subcategory: Subcategory;
  qty: bigint;
  amount: bigint;
  color?: Color;
  sizeScale?: SizeScale;
  size?: bigint;
};

const EMPTY_LINE: ReceiptLine = {
  subcategory: 0 as Subcategory, color: NO_COLOR, sizeScale: NO_SIZE, size: 0n, qty: 0n, amount: 0n,
};

/** Recibo con hasta 8 líneas activas; las demás van a cero. */
export function buildReceipt(
  store: Uint8Array,
  lines: readonly ReceiptLineInput[],
  timestamp: bigint,
  nonce: Uint8Array,
): Receipt {
  const active = lines.slice(0, MAX_RECEIPT_LINES).map((l): ReceiptLine => ({
    subcategory: l.subcategory,
    color: l.color ?? NO_COLOR,
    sizeScale: l.sizeScale ?? NO_SIZE,
    size: l.size ?? 0n,
    qty: l.qty,
    amount: l.amount,
  }));
  const padding = Array.from({ length: MAX_RECEIPT_LINES - active.length }, () => EMPTY_LINE);
  return { store, lines: [...active, ...padding], lineCount: BigInt(active.length), timestamp, nonce };
}

/** Las líneas que cuentan de un recibo. */
export function activeLines(receipt: Receipt): ReceiptLine[] {
  return receipt.lines.slice(0, Number(receipt.lineCount));
}

/** Línea de un recibo apta para JSON. Los enums van como número (su posición en el contrato). */
export type ReceiptLineJSON = {
  subcategory: number;
  color: number;
  sizeScale: number;
  size: number;
  qty: number;
  amount: string;
};

/** Recibo apto para JSON: solo las líneas activas; bytes en hex y enteros grandes como texto. */
export type ReceiptJSON = {
  store: string;
  lines: ReceiptLineJSON[];
  timestamp: string;
  nonce: string;
};

export const toHex = (bytes: Uint8Array): string => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
export const fromHex = (hex: string): Uint8Array => Uint8Array.from(hex.match(/.{2}/g) ?? [], b => parseInt(b, 16));

export function receiptToJSON(r: Receipt): ReceiptJSON {
  return {
    store: toHex(r.store),
    lines: activeLines(r).map(l => ({
      subcategory: Number(l.subcategory),
      color: Number(l.color),
      sizeScale: Number(l.sizeScale),
      size: Number(l.size),
      qty: Number(l.qty),
      amount: l.amount.toString(),
    })),
    timestamp: r.timestamp.toString(),
    nonce: toHex(r.nonce),
  };
}

export function receiptFromJSON(j: ReceiptJSON): Receipt {
  return buildReceipt(
    fromHex(j.store),
    j.lines.map(l => ({
      subcategory: l.subcategory as Subcategory,
      color: l.color as Color,
      sizeScale: l.sizeScale as SizeScale,
      size: BigInt(l.size),
      qty: BigInt(l.qty),
      amount: BigInt(l.amount),
    })),
    BigInt(j.timestamp),
    fromHex(j.nonce),
  );
}
