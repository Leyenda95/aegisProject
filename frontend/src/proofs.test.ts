import { describe, expect, it } from 'vitest';
import { Color, pureCircuits, SizeScale, StoreRule, Subcategory } from '../../contract/managed/aegis/contract/index.js';
import type { CampaignJSON } from '../../contract/offer.ts';
import { fromHex, toHex, type ReceiptJSON } from '../../contract/receipt.ts';
import { COLORS, SIZE_SCALES, STORE_RULES, SUBCATEGORY_INDEX } from './api.ts';
import { clauseParts } from './offers.ts';
import { buyerKeys, clauseChecks, couponKey, firstMeeting } from './proofs.ts';

const STORE_A = 'aa'.repeat(32);
const STORE_B = 'bb'.repeat(32);
const SECRET = '11'.repeat(32);

const receipt = (store: string, nonce: string, line: Partial<ReceiptJSON['lines'][number]>): ReceiptJSON => ({
  store, timestamp: '1700000000000', nonce: nonce.repeat(32),
  lines: [{ subcategory: SUBCATEGORY_INDEX.indexOf('footwear'), color: 0, sizeScale: 0, size: 0, qty: 1, amount: '9900', ...line }],
});

const campaign = (store: string, condition: CampaignJSON['condition']): CampaignJSON =>
  ({ id: '0', store, condition, reward: {}, discount: 15, expiry: '0', applications: 0 });

describe('las listas de la web van en el mismo orden que los enums del contrato', () => {
  it.each([
    ['Subcategory', SUBCATEGORY_INDEX, Subcategory],
    ['Color', COLORS, Color],
    ['SizeScale', SIZE_SCALES, SizeScale],
    ['StoreRule', STORE_RULES, StoreRule],
  ] as const)('%s', (_name, names, contractEnum) => {
    const fromContract = Object.entries(contractEnum).filter(([, v]) => typeof v === 'number').sort((a, b) => Number(a[1]) - Number(b[1]));
    expect(fromContract.map(([name]) => name)).toEqual([...names]);
  });
});

describe('qué compra cumple una oferta', () => {
  const size42 = receipt(STORE_A, '01', { sizeScale: 1, size: 42 });
  const size38 = receipt(STORE_A, '02', { sizeScale: 1, size: 38 });
  const shoes41to43 = { subcategory: SUBCATEGORY_INDEX.indexOf('footwear'), size: { scale: 1, min: 41, max: 43 } };

  it('devuelve la primera compra que cumple', () => {
    expect(firstMeeting([size38, size42], campaign(STORE_B, shoes41to43))).toBe(size42);
  });

  it('null si ninguna cumple', () => {
    expect(firstMeeting([size38], campaign(STORE_B, shoes41to43))).toBeNull();
    expect(firstMeeting([], campaign(STORE_B, {}))).toBeNull();
  });

  it('"en otra tienda" distingue dónde se compró', () => {
    const elsewhere = campaign(STORE_B, { store: STORE_RULES.indexOf('other') });
    expect(firstMeeting([size42], elsewhere)).toBe(size42);
    expect(firstMeeting([size42], { ...elsewhere, store: STORE_A })).toBeNull();
  });
});

describe('qué requisitos cumple la mejor línea (clauseChecks)', () => {
  const FOOTWEAR = SUBCATEGORY_INDEX.indexOf('footwear');
  const TOPS = SUBCATEGORY_INDEX.indexOf('tops');
  const BLUE = COLORS.indexOf('blue');
  const size41to43 = { scale: 1, min: 41, max: 43 };
  const parts = (condition: CampaignJSON['condition']) => clauseParts(condition).map(p => p.condition);
  const line = (extra: Partial<ReceiptJSON['lines'][number]>): ReceiptJSON['lines'][number] =>
    ({ subcategory: FOOTWEAR, color: 0, sizeScale: 1, size: 42, qty: 1, amount: '9900', ...extra });
  const withLines = (nonce: string, lines: ReceiptJSON['lines']): ReceiptJSON =>
    ({ store: STORE_A, timestamp: '1700000000000', nonce: nonce.repeat(32), lines });

  // Sin regla de tienda, el último requisito es «en cualquier tienda»: lo cumple cualquier compra.
  const condition = { subcategory: FOOTWEAR, size: size41to43 };
  const wide = { subcategory: FOOTWEAR, color: BLUE, size: size41to43 };

  it('una compra que lo cumple todo marca todos los requisitos', () => {
    expect(clauseChecks([withLines('01', [line({})])], campaign(STORE_B, condition), parts(condition))).toEqual([true, true, true]);
  });

  it('si falla un requisito, solo ese sale sin marcar', () => {
    const offer = campaign(STORE_B, condition);
    expect(clauseChecks([withLines('01', [line({ size: 38 })])], offer, parts(condition))).toEqual([true, false, true]);
    expect(clauseChecks([withLines('01', [line({ subcategory: TOPS })])], offer, parts(condition))).toEqual([false, true, true]);
  });

  it('las marcas van en el orden de los requisitos', () => {
    expect(clauseChecks([withLines('01', [line({ color: BLUE, size: 38 })])], campaign(STORE_B, wide), parts(wide)))
      .toEqual([true, true, false, true]);
  });

  it('dos líneas que cumplen cosas distintas no se mezclan: gana la que más cumple', () => {
    const offer = campaign(STORE_B, wide);
    // A cumple calzado y azul (2 de 3), B solo la talla (1 de 3): sumadas serían las tres
    const a = line({ color: BLUE, size: 38 });
    const b = line({ subcategory: TOPS, color: 0, size: 42 });
    expect(clauseChecks([withLines('01', [b, a])], offer, parts(wide))).toEqual([true, true, false, true]);
    expect(clauseChecks([withLines('01', [a, b])], offer, parts(wide))).toEqual([true, true, false, true]);
  });

  it('las líneas de compras distintas tampoco se mezclan', () => {
    const first = withLines('01', [line({ color: BLUE, size: 38 })]);
    const second = withLines('02', [line({ subcategory: TOPS, size: 42 })]);
    expect(clauseChecks([first, second], campaign(STORE_B, wide), parts(wide))).toEqual([true, true, false, true]);
  });

  it('con una línea que lo cumple todo, gana aunque venga después', () => {
    const partial = withLines('01', [line({ size: 38 })]);
    const perfect = withLines('02', [line({})]);
    expect(clauseChecks([partial, perfect], campaign(STORE_B, condition), parts(condition))).toEqual([true, true, true]);
  });

  it('sin compras, ningún requisito se cumple (con la longitud de los requisitos)', () => {
    expect(clauseChecks([], campaign(STORE_B, condition), parts(condition))).toEqual([false, false, false]);
    expect(clauseChecks([], campaign(STORE_B, {}), parts({}))).toEqual([false]);
  });

  it('sin requisitos (condición vacía), un único "se cumple" si hay alguna compra', () => {
    expect(clauseChecks([withLines('01', [line({})])], campaign(STORE_B, {}), parts({}))).toEqual([true]);
  });

  it('"en otra tienda" depende de dónde se compró', () => {
    const elsewhere = { store: STORE_RULES.indexOf('other') };
    const bought = [withLines('01', [line({})])];
    expect(clauseChecks(bought, campaign(STORE_B, elsewhere), parts(elsewhere))).toEqual([true]);
    expect(clauseChecks(bought, campaign(STORE_A, elsewhere), parts(elsewhere))).toEqual([false]);
  });
});

describe('lo que el dispositivo deriva del secreto', () => {
  it('al publicar la señal van la clave pública y la aleatoriedad, nunca el secreto', async () => {
    const keys = await buyerKeys(receipt(STORE_A, '01', {}), SECRET);
    expect(keys.customerKey).toBe(toHex(pureCircuits.customerPublicKey(fromHex(SECRET))));
    expect(Object.values(keys)).not.toContain(SECRET);
    expect(keys.creditRand).toMatch(/^[0-9a-f]{64}$/);
  });

  it('la aleatoriedad del crédito es distinta en cada compra y la misma si se recalcula', async () => {
    const first = await buyerKeys(receipt(STORE_A, '01', {}), SECRET);
    const second = await buyerKeys(receipt(STORE_A, '02', {}), SECRET);
    expect(first.creditRand).not.toBe(second.creditRand);
    expect(await buyerKeys(receipt(STORE_A, '01', {}), SECRET)).toEqual(first);
  });

  it('la llave del cupón cambia con la campaña y con el secreto', () => {
    expect(couponKey(SECRET, '0')).not.toBe(couponKey(SECRET, '1'));
    expect(couponKey(SECRET, '0')).not.toBe(couponKey('22'.repeat(32), '0'));
  });
});
