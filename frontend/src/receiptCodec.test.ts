import { describe, expect, it } from 'vitest';
import type { ReceiptJSON } from './lace.ts';
import { decodeReceiptFromQr, encodeReceiptForQr, isReceiptJSON } from './receiptCodec.ts';

const RECEIPT: ReceiptJSON = {
  store: 'ab'.repeat(32),
  timestamp: '1700000000000',
  nonce: 'cd'.repeat(32),
  lines: [
    { subcategory: 18, color: 4, sizeScale: 1, size: 42, qty: 1, amount: '9900' },
    { subcategory: 13, color: 0, sizeScale: 0, size: 0, qty: 2, amount: '1300' },
  ],
  items: [{ name: 'Zapatillas de running', qty: 1, unitCents: 9900 }, { name: 'Cafeterías', qty: 2, unitCents: 650 }],
};

describe('el recibo en el QR', () => {
  it('lo que se lee es lo que se escribió, con tienda, color y talla', async () => {
    const code = await encodeReceiptForQr(RECEIPT);
    expect(code.startsWith('AEG2:')).toBe(true);
    expect(await decodeReceiptFromQr(code)).toEqual(RECEIPT);
  });

  it('se lee también dentro del enlace que abre la cámara del móvil', async () => {
    const code = await encodeReceiptForQr(RECEIPT);
    expect(await decodeReceiptFromQr(`https://aegis.example/r#${code}`)).toEqual(RECEIPT);
  });

  it('sin desglose por producto, no inventa uno', async () => {
    const { items: _items, ...sealed } = RECEIPT;
    expect(await decodeReceiptFromQr(await encodeReceiptForQr(sealed))).toEqual(sealed);
  });
});

describe('reconocer un recibo de Aegis', () => {
  it('acepta el recibo sellado completo', () => {
    expect(isReceiptJSON(RECEIPT)).toBe(true);
  });

  it.each([
    ['sin tienda (formato del contrato anterior)', { ...RECEIPT, store: undefined }],
    ['sin líneas', { ...RECEIPT, lines: [] }],
    ['una línea sin color ni talla', { ...RECEIPT, lines: [{ subcategory: 1, qty: 1, amount: '100' }] }],
    ['otra cosa', 'hola'],
    ['nada', null],
  ])('rechaza %s', (_name, value) => {
    expect(isReceiptJSON(value)).toBe(false);
  });
});
