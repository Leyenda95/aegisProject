import { describe, expect, it } from 'vitest';
import { Color, pureCircuits, SizeScale, StoreRule, Subcategory } from '../../contract/managed/aegis/contract/index.js';
import { buildCondition, buildReward } from '../../contract/offer.js';
import { buildReceipt, MAX_LINE_QTY, MAX_RECEIPT_QTY, receiptToJSON, type ReceiptJSON } from '../../contract/receipt.js';
import { NOTHING_SHARED } from '../../contract/signal.js';
import {
  RequestError, MAX_RECEIPT_TIMESTAMP, MAX_SETUP_OFFERS, MAX_STORE_PROFILE, MAX_TX_HEX_CHARS,
  parseApplyRequest, parseAttestRequest, parseCampaignRequest, parseCouponStatusQuery, parseCrossesQuery, parseInsightsQuery, parseRedeemRequest,
  parseOfferProposal, parseReceiptStatusQuery, parseRegisterStoreRequest, parseRegisterStoresRequest, parseReviewRequest, parseSeedRequest, parseSignalRequest,
  parseSetupDataRequest, parseSubmitTxRequest,
} from './requests.js';

const HEX_A = 'ab'.repeat(32);
const HEX_B = '0f'.repeat(32);
const bytes = (hex: string) => new Uint8Array(Buffer.from(hex, 'hex'));

/** Recibo de dos líneas tal y como lo devuelve /attest-receipt. */
const RECEIPT = buildReceipt(bytes(HEX_A), [
  { subcategory: Subcategory.footwear, qty: 1n, amount: 8999n, color: Color.blue, sizeScale: SizeScale.shoe, size: 42n },
  { subcategory: Subcategory.cafes, qty: 2n, amount: 650n },
], 1_700_000_000_000n, bytes(HEX_B));
const RECEIPT_JSON = receiptToJSON(RECEIPT);

/** El JSON del recibo con un cambio, para probar cada campo inválido. */
const receiptWith = (change: (r: any) => void): ReceiptJSON => {
  const copy = JSON.parse(JSON.stringify(RECEIPT_JSON));
  change(copy);
  return copy;
};

describe('parseRegisterStoreRequest', () => {
  it.each([undefined, null, {}, ''])('sin cuerpo o sin tienda (%j) es la tienda a', (body) => {
    expect(parseRegisterStoreRequest(body)).toEqual({ store: 'a' });
  });

  it.each(['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q'])('acepta la tienda %s', (store) => {
    expect(parseRegisterStoreRequest({ store })).toEqual({ store });
  });

  it.each(['r', 'A', 0, null, ['a']])('rechaza la tienda %j', (store) => {
    expect(() => parseRegisterStoreRequest({ store })).toThrow(RequestError);
  });
});

describe('parseAttestRequest', () => {
  const shoes = { subcategory: 'footwear', qty: 1, amount: 8999, color: 'blue', size: { scale: 'shoe', value: 42 } };

  it('convierte los nombres de los enums y deja sin color ni talla lo que no los trae', () => {
    const { store, sponsor, lines } = parseAttestRequest({ lines: [shoes, { subcategory: 'cafes', qty: 2, amount: 650 }] });
    expect(store).toBe('a');
    expect(sponsor).toBe(false);
    expect(lines).toEqual([
      { subcategory: Subcategory.footwear, qty: 1n, amount: 8999n, color: Color.blue, sizeScale: SizeScale.shoe, size: 42n },
      { subcategory: Subcategory.cafes, qty: 2n, amount: 650n, color: Color.none, sizeScale: SizeScale.none, size: 0n },
    ]);
  });

  it('las líneas sirven tal cual para construir el recibo', () => {
    const { lines } = parseAttestRequest({ lines: [shoes, { subcategory: 'cafes', qty: 2, amount: 650 }] });
    const receipt = buildReceipt(bytes(HEX_A), lines, 1_700_000_000_000n, bytes(HEX_B));
    expect(pureCircuits.receiptCommitment(receipt)).toEqual(pureCircuits.receiptCommitment(RECEIPT));
  });

  it('lee la tienda y el patrocinio', () => {
    const parsed = parseAttestRequest({ store: 'b', sponsor: true, lines: [shoes] });
    expect(parsed.store).toBe('b');
    expect(parsed.sponsor).toBe(true);
  });

  it('solo patrocina con sponsor === true', () => {
    expect(parseAttestRequest({ sponsor: 'yes', lines: [shoes] }).sponsor).toBe(false);
  });

  it('ordena por importe de mayor a menor y se queda con 8', () => {
    const raw = Array.from({ length: 10 }, (_, i) => ({ subcategory: 'cafes', qty: 1, amount: (i + 1) * 100 }));
    const { lines } = parseAttestRequest({ lines: raw });
    expect(lines.map((l) => l.amount)).toEqual([1000n, 900n, 800n, 700n, 600n, 500n, 400n, 300n]);
  });

  it('a igual importe, ordena por subcategoría', () => {
    const { lines } = parseAttestRequest({ lines: [
      { subcategory: 'tools', qty: 1, amount: 500 },
      { subcategory: 'mobile', qty: 1, amount: 500 },
    ] });
    expect(lines.map((l) => l.subcategory)).toEqual([Subcategory.mobile, Subcategory.tools]);
  });

  it('redondea unidades e importe', () => {
    const { lines } = parseAttestRequest({ lines: [{ subcategory: 'cafes', qty: 2.4, amount: 649.6 }] });
    expect(lines[0]).toMatchObject({ qty: 2n, amount: 650n });
  });

  it('acepta hasta MAX_LINE_QTY unidades por línea', () => {
    expect(parseAttestRequest({ lines: [{ ...shoes, qty: MAX_LINE_QTY }] }).lines[0]!.qty).toBe(BigInt(MAX_LINE_QTY));
  });

  it('acepta hasta MAX_RECEIPT_QTY unidades en todo el recibo', () => {
    const lines = [{ ...shoes, qty: MAX_LINE_QTY }, { subcategory: 'cafes', qty: MAX_RECEIPT_QTY - MAX_LINE_QTY, amount: 650 }];
    expect(parseAttestRequest({ lines }).lines.reduce((sum, l) => sum + l.qty, 0n)).toBe(BigInt(MAX_RECEIPT_QTY));
  });

  it('rechaza un recibo con más de MAX_RECEIPT_QTY unidades, nombrando el campo y no el valor', () => {
    const lines = [
      { ...shoes, qty: MAX_LINE_QTY },
      { subcategory: 'cafes', qty: MAX_RECEIPT_QTY - MAX_LINE_QTY, amount: 650 },
      { subcategory: 'tools', qty: 1, amount: 500 },
    ];
    expect(() => parseAttestRequest({ lines })).toThrow(/^Invalid lines: too many units$/);
  });

  it('el tope del recibo cuenta solo las líneas que se sellan', () => {
    // Diez líneas de 5: se sellan las 8 de más importe (40 unidades), las otras dos no cuentan.
    const raw = Array.from({ length: 10 }, (_, i) => ({ subcategory: 'cafes', qty: 5, amount: (i + 1) * 100 }));
    expect(parseAttestRequest({ lines: raw }).lines).toHaveLength(8);
  });

  it('el error de unidades nombra el campo y no el valor', () => {
    expect(() => parseAttestRequest({ lines: [{ ...shoes, qty: 4321 }] })).toThrow(/^Invalid qty$/);
  });

  it('acepta talla de ropa y color "none"', () => {
    const { lines } = parseAttestRequest({ lines: [
      { subcategory: 'tops', qty: 1, amount: 100, color: 'none', size: { scale: 'apparel', value: 0 } },
    ] });
    expect(lines[0]).toMatchObject({ color: Color.none, sizeScale: SizeScale.apparel, size: 0n });
  });

  it.each<[string, unknown]>([
    ['sin cuerpo', undefined],
    ['sin líneas', {}],
    ['líneas vacías', { lines: [] }],
    ['líneas que no son una lista', { lines: 'x' }],
    ['línea que no es un objeto', { lines: [null] }],
    ['subcategoría desconocida', { lines: [{ ...shoes, subcategory: 'boats' }] }],
    // Un enum de TypeScript también se indexa por número ("0" -> "mobile").
    ['subcategoría por índice', { lines: [{ ...shoes, subcategory: '0' }] }],
    ['subcategoría numérica', { lines: [{ ...shoes, subcategory: 0 }] }],
    ['subcategoría heredada de Object', { lines: [{ ...shoes, subcategory: 'toString' }] }],
    ['unidades a cero', { lines: [{ ...shoes, qty: 0 }] }],
    ['unidades que redondean a cero', { lines: [{ ...shoes, qty: 0.2 }] }],
    ['unidades que no caben en 16 bits', { lines: [{ ...shoes, qty: 65536 }] }],
    ['más unidades de las que admite la caja', { lines: [{ ...shoes, qty: MAX_LINE_QTY + 1 }] }],
    ['unidades en texto', { lines: [{ ...shoes, qty: '1' }] }],
    ['importe negativo', { lines: [{ ...shoes, amount: -1 }] }],
    ['importe no finito', { lines: [{ ...shoes, amount: Infinity }] }],
    ['importe demasiado grande', { lines: [{ ...shoes, amount: 2 ** 60 }] }],
    ['color desconocido', { lines: [{ ...shoes, color: 'teal' }] }],
    ['color por índice', { lines: [{ ...shoes, color: '1' }] }],
    ['escala de talla desconocida', { lines: [{ ...shoes, size: { scale: 'none', value: 1 } }] }],
    ['talla fuera de rango', { lines: [{ ...shoes, size: { scale: 'shoe', value: 256 } }] }],
    ['talla con decimales', { lines: [{ ...shoes, size: { scale: 'shoe', value: 42.5 } }] }],
    ['talla que no es un objeto', { lines: [{ ...shoes, size: 42 }] }],
    ['tienda desconocida', { store: 'z', lines: [shoes] }],
  ])('rechaza %s', (_name, body) => {
    expect(() => parseAttestRequest(body)).toThrow(RequestError);
  });
});

describe('parseSignalRequest', () => {
  const body = { receipt: RECEIPT_JSON, customerKey: HEX_A, creditRand: HEX_B };

  it('reconstruye el recibo con el mismo compromiso y lee las claves', () => {
    const parsed = parseSignalRequest(body);
    expect(pureCircuits.receiptCommitment(parsed.receipt)).toEqual(pureCircuits.receiptCommitment(RECEIPT));
    expect(parsed.customerKey).toEqual(bytes(HEX_A));
    expect(parsed.creditRand).toEqual(bytes(HEX_B));
    expect(parsed.sponsor).toBe(false);
  });

  it('acepta hex en mayúsculas', () => {
    expect(parseSignalRequest({ ...body, customerKey: HEX_A.toUpperCase() }).customerKey).toEqual(bytes(HEX_A));
  });

  it.each<[string, unknown]>([
    ['sin cuerpo', undefined],
    ['sin recibo', { ...body, receipt: undefined }],
    ['sin clave del cliente', { ...body, customerKey: undefined }],
    ['clave corta', { ...body, customerKey: 'abcd' }],
    ['clave con 0x', { ...body, customerKey: `0x${HEX_A.slice(2)}` }],
    ['clave que no es hex', { ...body, customerKey: 'zz'.repeat(32) }],
    ['sin aleatoriedad del crédito', { ...body, creditRand: undefined }],
    ['aleatoriedad que no es texto', { ...body, creditRand: 7 }],
  ])('rechaza %s', (_name, bad) => {
    expect(() => parseSignalRequest(bad)).toThrow(RequestError);
  });

  it.each<[string, (r: any) => void]>([
    ['tienda que no es hex de 32 bytes', (r) => { r.store = 'ab'; }],
    ['nonce que no es hex de 32 bytes', (r) => { r.nonce = 'xyz'; }],
    ['timestamp numérico', (r) => { r.timestamp = 1; }],
    ['timestamp negativo', (r) => { r.timestamp = '-1'; }],
    ['timestamp que no cabe en 64 bits', (r) => { r.timestamp = (2n ** 64n).toString(); }],
    ['sin líneas', (r) => { r.lines = []; }],
    ['más de 8 líneas', (r) => { r.lines = Array.from({ length: 9 }, () => r.lines[0]); }],
    ['líneas que no son una lista', (r) => { r.lines = {}; }],
    ['subcategoría fuera del enum', (r) => { r.lines[0].subcategory = 25; }],
    ['subcategoría por nombre', (r) => { r.lines[0].subcategory = 'footwear'; }],
    ['color fuera del enum', (r) => { r.lines[0].color = 14; }],
    ['escala de talla fuera del enum', (r) => { r.lines[0].sizeScale = 3; }],
    ['talla fuera de rango', (r) => { r.lines[0].size = 256; }],
    ['unidades fuera de rango', (r) => { r.lines[0].qty = 65536; }],
    ['unidades con decimales', (r) => { r.lines[0].qty = 1.5; }],
    ['importe numérico', (r) => { r.lines[0].amount = 8999; }],
    ['importe que no es un entero', (r) => { r.lines[0].amount = '89.99'; }],
    ['importe que no cabe en 64 bits', (r) => { r.lines[0].amount = (2n ** 64n).toString(); }],
  ])('rechaza un recibo con %s', (_name, change) => {
    expect(() => parseSignalRequest({ ...body, receipt: receiptWith(change) })).toThrow(RequestError);
  });

  it('el error de un recibo inválido no repite sus valores', () => {
    const receipt = receiptWith((r) => { r.lines[0].amount = 'secreto-123'; });
    expect(() => parseSignalRequest({ ...body, receipt })).toThrow(/^(?!.*secreto-123)/);
  });

  it('sin share no comparte nada más que los productos', () => {
    expect(parseSignalRequest(body).share).toEqual(NOTHING_SHARED);
  });

  it('lee lo que el cliente elige compartir', () => {
    const share = { shareAmount: true, shareDate: false, ageBand: 6, avgBand: 5 };
    expect(parseSignalRequest({ ...body, share }).share).toEqual({ shareAmount: true, shareDate: false, ageBand: 6n, avgBand: 5n });
  });

  it.each<[string, unknown, string]>([
    ['share que no es un objeto', true, 'Invalid share'],
    ['share null', null, 'Invalid share'],
    ['shareAmount que no es booleano', { shareAmount: 1, shareDate: false, ageBand: 0, avgBand: 0 }, 'shareAmount'],
    ['shareDate que falta', { shareAmount: false, ageBand: 0, avgBand: 0 }, 'shareDate'],
    ['tramo de edad 7', { shareAmount: false, shareDate: false, ageBand: 7, avgBand: 0 }, 'ageBand'],
    ['tramo de edad negativo', { shareAmount: false, shareDate: false, ageBand: -1, avgBand: 0 }, 'ageBand'],
    ['tramo de ticket medio 6', { shareAmount: false, shareDate: false, ageBand: 0, avgBand: 6 }, 'avgBand'],
    ['tramo de ticket medio con decimales', { shareAmount: false, shareDate: false, ageBand: 0, avgBand: 2.5 }, 'avgBand'],
  ])('rechaza %s con un 400 que nombra el campo', (_name, share, field) => {
    expect(() => parseSignalRequest({ ...body, share })).toThrow(RequestError);
    expect(() => parseSignalRequest({ ...body, share })).toThrow(field);
  });

  it('el error de share no repite el valor', () => {
    const share = { shareAmount: false, shareDate: false, ageBand: 4321, avgBand: 0 };
    expect(() => parseSignalRequest({ ...body, share })).toThrow(/^(?!.*4321)/);
  });

  it('acepta un recibo fechado hasta el 1-1-2100 y rechaza uno posterior sin repetir la fecha', () => {
    const max = MAX_RECEIPT_TIMESTAMP.toString();
    expect(parseSignalRequest({ ...body, receipt: receiptWith((r) => { r.timestamp = max; }) }).receipt.timestamp)
      .toBe(MAX_RECEIPT_TIMESTAMP);
    // Un día que no cabe en 32 bits haría fallar al runtime con la fecha en el mensaje.
    const far = (2n ** 32n * 86_400_000n).toString();
    for (const timestamp of [(MAX_RECEIPT_TIMESTAMP + 1n).toString(), far]) {
      const receipt = receiptWith((r) => { r.timestamp = timestamp; });
      expect(() => parseSignalRequest({ ...body, receipt })).toThrow('Invalid receipt: timestamp');
      expect(() => parseSignalRequest({ ...body, receipt })).toThrow(new RegExp(`^(?!.*${timestamp})`));
    }
  });
});

describe('parseReceiptStatusQuery', () => {
  const q = (query: string) => parseReceiptStatusQuery(new URLSearchParams(query));

  it('por el sello o por el anulador, nunca los dos', () => {
    expect(q(`commitment=${HEX_A}`)).toEqual({ commitment: bytes(HEX_A) });
    expect(q(`nullifier=${HEX_B}`)).toEqual({ nullifier: bytes(HEX_B) });
    expect(() => q(`commitment=${HEX_A}&nullifier=${HEX_B}`)).toThrow(RequestError);
  });

  it.each(['', 'commitment=', 'nullifier=abcd', `commitment=${HEX_A}00`, `nullifier=${'zz'.repeat(32)}`, 'other=1'])(
    'rechaza %j', (query) => {
      expect(() => q(query)).toThrow(RequestError);
    },
  );
});

describe('parseCampaignRequest', () => {
  it('sin requisitos: condición vacía, tienda a y sin caducidad', () => {
    expect(parseCampaignRequest({ condition: {}, discount: 15 })).toEqual({
      store: 'a', condition: buildCondition(), reward: buildReward(), discount: 15n, expiry: 0n, sponsor: false,
    });
  });

  it('lee todos los requisitos', () => {
    const parsed = parseCampaignRequest({
      store: 'b',
      condition: {
        subcategory: Subcategory.footwear, color: Color.blue, size: { scale: SizeScale.shoe, min: 41, max: 43 },
        minAmount: '5000', purchasedAfter: '1700000000000', store: StoreRule.other,
      },
      reward: { subcategory: Subcategory.outerwear, color: Color.black },
      discount: 100,
      expiry: '1800000000000',
      sponsor: true,
    });
    expect(parsed).toEqual({
      store: 'b',
      condition: buildCondition({
        subcategory: Subcategory.footwear, color: Color.blue, size: { scale: SizeScale.shoe, min: 41n, max: 43n },
        minAmount: 5000n, purchasedAfter: 1_700_000_000_000n, store: StoreRule.other,
      }),
      reward: buildReward({ subcategory: Subcategory.outerwear, color: Color.black }),
      discount: 100n,
      expiry: 1_800_000_000_000n,
      sponsor: true,
    });
  });

  it('la subcategoría 0 cuenta como requisito', () => {
    expect(parseCampaignRequest({ condition: { subcategory: 0 }, discount: 1 }).condition.subcategory)
      .toEqual({ is_some: true, value: Subcategory.mobile });
  });

  it.each<[string, unknown]>([
    ['sin cuerpo', undefined],
    ['sin condición', { discount: 10 }],
    ['condición que no es un objeto', { condition: 'x', discount: 10 }],
    ['sin descuento', { condition: {} }],
    ['descuento 0', { condition: {}, discount: 0 }],
    ['descuento 101', { condition: {}, discount: 101 }],
    ['descuento con decimales', { condition: {}, discount: 10.5 }],
    ['descuento en texto', { condition: {}, discount: '10' }],
    ['caducidad numérica', { condition: {}, discount: 10, expiry: 5 }],
    ['caducidad que no es un entero', { condition: {}, discount: 10, expiry: 'mañana' }],
    ['tienda desconocida', { store: 'z', condition: {}, discount: 10 }],
    ['subcategoría fuera del enum', { condition: { subcategory: 25 }, discount: 10 }],
    ['subcategoría por nombre', { condition: { subcategory: 'footwear' }, discount: 10 }],
    ['color fuera del enum', { condition: { color: -1 }, discount: 10 }],
    ['talla sin escala', { condition: { size: { scale: 0, min: 1, max: 2 } }, discount: 10 }],
    ['talla con escala desconocida', { condition: { size: { scale: 3, min: 1, max: 2 } }, discount: 10 }],
    ['rango de tallas vacío', { condition: { size: { scale: 1, min: 43, max: 41 } }, discount: 10 }],
    ['talla fuera de rango', { condition: { size: { scale: 1, min: 0, max: 256 } }, discount: 10 }],
    ['importe mínimo numérico', { condition: { minAmount: 5000 }, discount: 10 }],
    ['fecha mínima negativa', { condition: { purchasedAfter: '-5' }, discount: 10 }],
    ['regla de tienda fuera del enum', { condition: { store: 3 }, discount: 10 }],
  ])('rechaza %s', (_name, body) => {
    expect(() => parseCampaignRequest(body)).toThrow(RequestError);
  });
});

describe('parseApplyRequest', () => {
  const body = { campaignId: '3', receipt: RECEIPT_JSON, customerSecret: HEX_B };

  it('lee la campaña, el recibo y el secreto', () => {
    const parsed = parseApplyRequest({ ...body, sponsor: true });
    expect(parsed.campaignId).toBe(3n);
    expect(pureCircuits.receiptCommitment(parsed.receipt)).toEqual(pureCircuits.receiptCommitment(RECEIPT));
    expect(parsed.customerSecret).toEqual(bytes(HEX_B));
    expect(parsed.sponsor).toBe(true);
  });

  it.each<[string, unknown]>([
    ['sin cuerpo', undefined],
    ['campaña numérica', { ...body, campaignId: 3 }],
    ['campaña que no es un entero', { ...body, campaignId: '3.5' }],
    ['campaña vacía', { ...body, campaignId: '' }],
    ['campaña que no cabe en 64 bits', { ...body, campaignId: (2n ** 64n).toString() }],
    ['sin recibo', { ...body, receipt: null }],
    ['sin secreto', { ...body, customerSecret: undefined }],
    ['secreto corto', { ...body, customerSecret: '00' }],
  ])('rechaza %s', (_name, bad) => {
    expect(() => parseApplyRequest(bad)).toThrow(RequestError);
  });

  it('el error de un secreto inválido no lo repite', () => {
    expect(() => parseApplyRequest({ ...body, customerSecret: 'mi-secreto' })).toThrow(/^(?!.*mi-secreto)/);
  });
});

describe('parseRedeemRequest', () => {
  it('lee la campaña y la llave del cupón', () => {
    expect(parseRedeemRequest({ campaignId: '0', key: HEX_A })).toEqual({ campaignId: 0n, key: bytes(HEX_A), sponsor: false });
  });

  it.each<[string, unknown]>([
    ['sin cuerpo', undefined],
    ['sin campaña', { key: HEX_A }],
    ['sin llave', { campaignId: '0' }],
    ['llave corta', { campaignId: '0', key: 'ab' }],
  ])('rechaza %s', (_name, bad) => {
    expect(() => parseRedeemRequest(bad)).toThrow(RequestError);
  });
});

describe('parseCouponStatusQuery', () => {
  it('lee la campaña y la llave de la URL', () => {
    expect(parseCouponStatusQuery(new URLSearchParams(`campaign=12&key=${HEX_A}`))).toEqual({ campaignId: 12n, key: bytes(HEX_A) });
  });

  it.each(['', 'campaign=1', `key=${HEX_A}`, `campaign=x&key=${HEX_A}`, 'campaign=1&key=abc'])('rechaza "%s"', (query) => {
    expect(() => parseCouponStatusQuery(new URLSearchParams(query))).toThrow(RequestError);
  });
});

describe('parseSubmitTxRequest', () => {
  it('lee la transacción en hexadecimal, en mayúsculas o minúsculas', () => {
    expect(parseSubmitTxRequest({ tx: '00ff10' }).tx).toEqual(new Uint8Array([0, 255, 16]));
    expect(parseSubmitTxRequest({ tx: 'AbCd' }).tx).toEqual(new Uint8Array([0xab, 0xcd]));
  });

  it('admite 0x delante', () => {
    expect(parseSubmitTxRequest({ tx: '0x00ff' }).tx).toEqual(new Uint8Array([0, 255]));
    expect(parseSubmitTxRequest({ tx: '0X00ff' }).tx).toEqual(new Uint8Array([0, 255]));
  });

  it('admite justo el tamaño máximo y rechaza un byte más', () => {
    expect(parseSubmitTxRequest({ tx: 'ab'.repeat(MAX_TX_HEX_CHARS / 2) }).tx).toHaveLength(MAX_TX_HEX_CHARS / 2);
    expect(() => parseSubmitTxRequest({ tx: 'ab'.repeat(MAX_TX_HEX_CHARS / 2 + 1) })).toThrow(RequestError);
  });

  it.each<[string, unknown]>([
    ['sin cuerpo', undefined],
    ['una lista', ['00ff']],
    ['sin tx', {}],
    ['tx que no es texto', { tx: 255 }],
    ['tx vacía', { tx: '' }],
    ['solo 0x', { tx: '0x' }],
    ['un número impar de caracteres', { tx: 'abc' }],
    ['caracteres que no son hexadecimales', { tx: 'zz00' }],
    ['espacios', { tx: '00 ff' }],
    ['un salto de línea al final', { tx: '00f\n' }],
  ])('rechaza %s', (_, body) => {
    expect(() => parseSubmitTxRequest(body)).toThrow(RequestError);
  });

  it('el error no repite lo recibido', () => {
    const tx = 'secreto-que-no-es-hex';
    expect(() => parseSubmitTxRequest({ tx })).toThrow(new RequestError('Invalid tx'));
  });
});

describe('parseReviewRequest', () => {
  const body = { store: HEX_A, stars: 4, receipt: RECEIPT_JSON, customerSecret: HEX_B };

  it('lee la tienda, las estrellas, el recibo y el secreto', () => {
    const parsed = parseReviewRequest(body);
    expect(parsed.store).toEqual(bytes(HEX_A));
    expect(parsed.stars).toBe(4n);
    expect(pureCircuits.receiptCommitment(parsed.receipt)).toEqual(pureCircuits.receiptCommitment(RECEIPT));
    expect(parsed.customerSecret).toEqual(bytes(HEX_B));
    expect(parsed.sponsor).toBe(false);
  });

  it.each<[string, unknown]>([
    ['sin cuerpo', undefined],
    ['tienda por id en vez de clave pública', { ...body, store: 'a' }],
    ['0 estrellas', { ...body, stars: 0 }],
    ['6 estrellas', { ...body, stars: 6 }],
    ['estrellas con decimales', { ...body, stars: 4.5 }],
    ['estrellas en texto', { ...body, stars: '4' }],
    ['sin recibo', { ...body, receipt: undefined }],
    ['sin secreto', { ...body, customerSecret: undefined }],
  ])('rechaza %s', (_name, bad) => {
    expect(() => parseReviewRequest(bad)).toThrow(RequestError);
  });
});

describe('parseOfferProposal', () => {
  const VALID = { boughtSubcategory: 'shoes', where: 'other', offerSubcategory: 'accessories', discount: 15 };
  const withField = (field: string, value: unknown) => ({ ...VALID, [field]: value });

  it('devuelve la condición, lo ofrecido y el descuento con la forma de CampaignJSON', () => {
    expect(parseOfferProposal(VALID)).toEqual({
      condition: { subcategory: Subcategory.shoes, store: StoreRule.other },
      reward: { subcategory: Subcategory.accessories },
      discount: 15,
    });
  });

  it('null es "cualquier compra" y "toda la tienda"; "any" no exige tienda', () => {
    expect(parseOfferProposal({ boughtSubcategory: null, where: 'any', offerSubcategory: null, discount: 5 }))
      .toEqual({ condition: {}, reward: {}, discount: 5 });
  });

  it.each([
    ['boughtSubcategory', 'other'], ['boughtSubcategory', 'zapatos'], ['boughtSubcategory', 6],
    ['offerSubcategory', 'other'], ['offerSubcategory', 'toString'],
    ['where', 'elsewhere'], ['where', 2], ['where', undefined],
    ['discount', 4], ['discount', 51], ['discount', 12.5], ['discount', '15'], ['discount', undefined],
  ])('rechaza %s = %j', (field, value) => {
    expect(() => parseOfferProposal(withField(field, value))).toThrow(RequestError);
  });

  it('el error nombra el campo, nunca el valor', () => {
    expect(() => parseOfferProposal(withField('boughtSubcategory', 'secreto'))).toThrow('Invalid offer: boughtSubcategory');
  });

  it.each([null, 'shoes', [VALID]])('rechaza una oferta que no es un objeto (%j)', (raw) => {
    expect(() => parseOfferProposal(raw)).toThrow(RequestError);
  });
});

describe('parseSeedRequest', () => {
  const PRODUCT_FIELDS = [
    'mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming',
    'shoes', 'tops', 'bottoms', 'accessories', 'outerwear',
    'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops',
    'equipment', 'clothing', 'footwear', 'supplements',
    'furniture', 'appliances', 'decor', 'tools', 'other',
  ];
  const SHARED_FIELDS = [
    'ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300',
    'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
    'age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus',
    'avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300',
  ];
  const SEED_FIELDS = [...PRODUCT_FIELDS, ...SHARED_FIELDS];
  const SEED = Object.fromEntries(SEED_FIELDS.map((k) => [k, 2]));
  const message = (body: unknown) => {
    try { parseSeedRequest(body); } catch (err) { return err instanceof RequestError ? err.message : 'otro error'; }
    return 'sin error';
  };

  it('devuelve los 48 campos, sin los que sobran', () => {
    expect(SEED_FIELDS).toHaveLength(48);
    expect(parseSeedRequest({ ...SEED, extra: 7 })).toEqual(SEED);
  });

  it('lo compartido acepta hasta 65535 en cada campo y no suma al total de productos', () => {
    const shared = Object.fromEntries(SHARED_FIELDS.map((k) => [k, 65_535]));
    expect(parseSeedRequest({ ...SEED, ...shared, mobile: 65_535 - 2 * 24 }).avgOver300).toBe(65_535);
  });

  it.each(['ticketsOver300', 'buysSunday', 'buysSaturday', 'age65plus', 'avgUnder20'])('rechaza %s fuera de rango o que falta', (field) => {
    expect(message({ ...SEED, [field]: 65_536 })).toBe(`Invalid ${field}`);
    expect(message({ ...SEED, [field]: -1 })).toBe(`Invalid ${field}`);
    expect(message({ ...SEED, [field]: undefined })).toBe(`Invalid ${field}`);
  });

  it('acepta 0 y 65535 si las sumas caben', () => {
    const zeros = Object.fromEntries(SEED_FIELDS.map((k) => [k, 0]));
    expect(parseSeedRequest({ ...zeros, tools: 65_535 }).tools).toBe(65_535);
  });

  it.each([1.5, -1, 65_536, '3', null, Number.NaN])('rechaza %j nombrando el campo y no el valor', (value) => {
    const m = message({ ...SEED, cafes: value });
    expect(m).toBe('Invalid cafes');
  });

  it('rechaza un campo que falta', () => {
    const { decor: _, ...rest } = SEED;
    expect(message(rest)).toBe('Invalid decor');
  });

  it('rechaza una categoría que suma más de 65535', () => {
    expect(message({ ...SEED, shoes: 40_000, tops: 30_000 })).toBe('Invalid fashion: total over 65535');
  });

  it('rechaza un total general de más de 65535 aunque cada categoría quepa', () => {
    expect(message({ ...SEED, mobile: 40_000, shoes: 30_000 })).toBe('Invalid total: over 65535');
  });

  it.each([null, [], 'seed'])('rechaza un cuerpo que no es un objeto (%j)', (body) => {
    expect(() => parseSeedRequest(body)).toThrow(RequestError);
  });
});

describe('parseSetupDataRequest', () => {
  const SEED = Object.fromEntries([
    'mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming',
    'shoes', 'tops', 'bottoms', 'accessories', 'outerwear',
    'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops',
    'equipment', 'clothing', 'footwear', 'supplements',
    'furniture', 'appliances', 'decor', 'tools', 'other',
    'ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300',
    'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
    'age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus',
    'avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300',
  ].map((k) => [k, 3]));
  const OFFER = { store: 'c', condition: { subcategory: Subcategory.footwear, store: StoreRule.other }, reward: {}, discount: 10 };
  const message = (body: unknown) => {
    try { parseSetupDataRequest(body); } catch (err) { return err instanceof RequestError ? err.message : 'otro error'; }
    return 'sin error';
  };

  describe('parseRegisterStoresRequest', () => {
    it.each([undefined, null, '', {}])('sin cuerpo o sin seed (%j), solo las altas', (body) => {
      expect(parseRegisterStoresRequest(body)).toEqual({ seed: null, offers: [] });
    });

    it('con seed, los contadores validados como en POST /build-tx/seed', () => {
      expect(parseRegisterStoresRequest({ seed: SEED })).toEqual({ seed: parseSeedRequest(SEED), offers: [] });
    });

    it('con ofertas, leídas como en POST /build-tx/setup-data y con el mismo máximo', () => {
      const { offers } = parseRegisterStoresRequest({ offers: [OFFER] });
      expect(offers).toEqual(parseSetupDataRequest({ seed: SEED, offers: [OFFER] }).offers);
      expect(() => parseRegisterStoresRequest({ offers: new Array(MAX_SETUP_OFFERS + 1).fill(OFFER) })).toThrow(new RequestError('Invalid offers'));
      expect(() => parseRegisterStoresRequest({ offers: [{ ...OFFER, store: 'z' }] })).toThrow(RequestError);
    });

    it('un seed mal formado es un error que nombra el campo y no el valor', () => {
      expect(() => parseRegisterStoresRequest({ seed: { ...SEED, cafes: 70_000 } })).toThrow(new RequestError('Invalid cafes'));
      expect(() => parseRegisterStoresRequest({ seed: 'contadores' })).toThrow(new RequestError('Invalid seed'));
      expect(() => parseRegisterStoresRequest({ seed: null })).toThrow(new RequestError('Invalid seed'));
    });

    it.each([[], 'altas', 5])('rechaza un cuerpo que no es un objeto (%j)', (body) => {
      expect(() => parseRegisterStoresRequest(body)).toThrow(RequestError);
    });
  });

  it('lee los contadores y las ofertas, en su orden y con la forma del contrato', () => {
    const parsed = parseSetupDataRequest({
      seed: SEED,
      offers: [OFFER, { store: 'b', condition: {}, reward: { subcategory: Subcategory.decor }, discount: 15, expiry: '1800000000000' }],
    });
    expect(parsed.seed).toEqual(parseSeedRequest(SEED));
    expect(parsed.offers).toEqual([
      {
        store: 'c', condition: buildCondition({ subcategory: Subcategory.footwear, store: StoreRule.other }),
        reward: buildReward(), discount: 10n, expiry: 0n,
      },
      { store: 'b', condition: buildCondition(), reward: buildReward({ subcategory: Subcategory.decor }), discount: 15n, expiry: 1_800_000_000_000n },
    ]);
  });

  it('sin ofertas, o con la lista vacía, solo van los contadores', () => {
    expect(parseSetupDataRequest({ seed: SEED }).offers).toEqual([]);
    expect(parseSetupDataRequest({ seed: SEED, offers: [] }).offers).toEqual([]);
  });

  it('el sponsor de una oferta no sale: esta transacción la paga la wallet', () => {
    const [offer] = parseSetupDataRequest({ seed: SEED, offers: [{ ...OFFER, sponsor: true }] }).offers;
    expect(offer).not.toHaveProperty('sponsor');
  });

  it('admite justo el máximo de ofertas y rechaza una más', () => {
    expect(parseSetupDataRequest({ seed: SEED, offers: new Array(MAX_SETUP_OFFERS).fill(OFFER) }).offers).toHaveLength(MAX_SETUP_OFFERS);
    expect(message({ seed: SEED, offers: new Array(MAX_SETUP_OFFERS + 1).fill(OFFER) })).toBe('Invalid offers');
  });

  it('valida los contadores como POST /build-tx/seed', () => {
    expect(message({ offers: [OFFER] })).toBe('Invalid seed');
    expect(message({ seed: [], offers: [OFFER] })).toBe('Invalid seed');
    expect(message({ seed: { ...SEED, cafes: 1.5 } })).toBe('Invalid cafes');
    expect(message({ seed: { ...SEED, shoes: 40_000, tops: 30_000 } })).toBe('Invalid fashion: total over 65535');
  });

  it('los contadores sueltos en el cuerpo, como en POST /build-tx/seed, no valen', () => {
    expect(message({ ...SEED, offers: [OFFER] })).toBe('Invalid seed');
  });

  it.each<[string, unknown]>([
    ['un objeto', { 0: OFFER }],
    ['un texto', 'ofertas'],
    ['un número', 6],
  ])('rechaza unas ofertas que son %s y no una lista', (_name, offers) => {
    expect(message({ seed: SEED, offers })).toBe('Invalid offers');
  });

  it('el error de una oferta dice cuál es y qué campo falla, nunca el valor', () => {
    expect(message({ seed: SEED, offers: [OFFER, { ...OFFER, discount: 101 }] })).toBe('offers[1]: Invalid discount');
    expect(message({ seed: SEED, offers: [{ ...OFFER, store: 'tienda-secreta' }] })).toBe('offers[0]: Invalid store');
    expect(message({ seed: SEED, offers: [OFFER, OFFER, { ...OFFER, condition: { subcategory: 99 } }] }))
      .toBe('offers[2]: Invalid condition: subcategory');
    expect(message({ seed: SEED, offers: [OFFER, 7] })).toBe('offers[1]: Invalid offer');
  });

  it.each([null, [], 'datos', undefined])('rechaza un cuerpo que no es un objeto (%j)', (body) => {
    expect(() => parseSetupDataRequest(body)).toThrow(RequestError);
  });
});

describe('parseInsightsQuery', () => {
  const q = (query: string) => parseInsightsQuery(new URLSearchParams(query));

  it('sin idioma es inglés, y sin perfil no hay perfil', () => {
    expect(q('')).toEqual({ lang: 'en', store: undefined });
  });

  it('acepta en y es', () => {
    expect(q('lang=es').lang).toBe('es');
    expect(q('lang=en').lang).toBe('en');
  });

  it.each(['fr', 'ES', '', 'es-ES', 'en,es'])('rechaza el idioma %j sin repetirlo', (lang) => {
    expect(() => q(`lang=${encodeURIComponent(lang)}`)).toThrow(/^Invalid lang$/);
  });

  it('quita los espacios de los bordes, y un perfil vacío es como no mandarlo', () => {
    expect(q('store=%20%20moda%20urbana%20').store).toBe('moda urbana');
    expect(q('store=%20%20').store).toBeUndefined();
  });

  it('recorta el perfil a MAX_STORE_PROFILE caracteres sin partir un emoji', () => {
    expect(q(`store=${'a'.repeat(1000)}`).store).toHaveLength(MAX_STORE_PROFILE);
    const shoe = '\u{1F45F}';
    const store = q(`store=${encodeURIComponent(shoe.repeat(MAX_STORE_PROFILE + 5))}`).store!;
    expect(store).toBe(shoe.repeat(MAX_STORE_PROFILE));
  });
});

describe('parseCrossesQuery', () => {
  const q = (query: string) => parseCrossesQuery(new URLSearchParams(query));

  it('el periodo por defecto es 7d y b y cat son opcionales', () => {
    expect(q('a=age')).toEqual({ range: '7d', a: 'age', b: null, category: null });
  });

  it('acepta un cruce, un periodo y una categoría', () => {
    expect(q('range=90d&a=sub&b=age&cat=signalsFashion')).toEqual({ range: '90d', a: 'sub', b: 'age', category: 'signalsFashion' });
    expect(q('a=cat&b=amount&cat=signalsFashion').category).toBe('signalsFashion');
  });

  it('rechaza a ausente o inválida, nombrando el campo sin repetir el valor', () => {
    expect(() => q('')).toThrow(/^Invalid a$/);
    expect(() => q('a=secreto')).toThrow(/^Invalid a$/);
  });

  it('rechaza un periodo inválido sin repetirlo', () => {
    expect(() => q('a=age&range=1y')).toThrow(/^Invalid range$/);
  });

  it('rechaza b igual a a, b inválida y producto por producto', () => {
    expect(() => q('a=age&b=age')).toThrow(/^Invalid b$/);
    expect(() => q('a=age&b=secreto')).toThrow(/^Invalid b$/);
    expect(() => q('a=cat&b=sub')).toThrow(/^Invalid b$/);
    expect(() => q('a=sub&b=cat')).toThrow(/^Invalid b$/);
  });

  it('rechaza una categoría inválida sin repetirla', () => {
    expect(() => q('a=age&cat=signalsMobile')).toThrow(/^Invalid cat$/);
  });
});
