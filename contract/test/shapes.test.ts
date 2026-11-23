import { describe, expect, it } from 'vitest';
import { Color, pureCircuits, SizeScale, StoreRule, Subcategory } from '../managed/aegis/contract/index.js';
import {
  ANY_STORE, OTHER_STORE, SAME_STORE,
  buildCondition, buildReward, campaignFromJSON, campaignToJSON, rewardToJSON, conditionFromJSON, conditionToJSON, readCondition,
  type ConditionInput,
} from '../offer.js';
import {
  activeLines, APPAREL_SIZE, buildReceipt, MAX_RECEIPT_LINES, NO_COLOR, NO_SIZE, receiptFromJSON, receiptToJSON, SHOE_SIZE,
} from '../receipt.js';

const STORE = new Uint8Array(32).fill(7);
const NONCE = new Uint8Array(32).fill(9);

describe('constantes escritas a mano', () => {
  it('coinciden con los enums del contrato', () => {
    expect([NO_COLOR, NO_SIZE, SHOE_SIZE, APPAREL_SIZE]).toEqual([Color.none, SizeScale.none, SizeScale.shoe, SizeScale.apparel]);
    expect([ANY_STORE, SAME_STORE, OTHER_STORE]).toEqual([StoreRule.any, StoreRule.same, StoreRule.other]);
  });
});

describe('recibo', () => {
  const receipt = buildReceipt(STORE, [
    { subcategory: Subcategory.footwear, qty: 1n, amount: 8999n, color: Color.blue, sizeScale: SizeScale.shoe, size: 42n },
    { subcategory: Subcategory.cafes, qty: 2n, amount: 650n },
  ], 1_700_000_000_000n, NONCE);

  it('lleva siempre 8 líneas y cuenta solo las activas', () => {
    expect(receipt.lines).toHaveLength(MAX_RECEIPT_LINES);
    expect(receipt.lineCount).toBe(2n);
    expect(activeLines(receipt)).toHaveLength(2);
    expect(receipt.lines[1]).toMatchObject({ color: Color.none, sizeScale: SizeScale.none, size: 0n });
  });

  it('descarta lo que pasa de 8 líneas', () => {
    const many = Array.from({ length: 10 }, () => ({ subcategory: Subcategory.cafes, qty: 1n, amount: 100n }));
    expect(buildReceipt(STORE, many, 1n, NONCE).lineCount).toBe(8n);
  });

  it('ida y vuelta por JSON da el mismo compromiso (el sello de la tienda sigue valiendo)', () => {
    const json = receiptToJSON(receipt);
    expect(json.lines).toHaveLength(2);
    const back = receiptFromJSON(JSON.parse(JSON.stringify(json)));
    expect(pureCircuits.receiptCommitment(back)).toEqual(pureCircuits.receiptCommitment(receipt));
  });
});

describe('condición', () => {
  const full: ConditionInput = {
    subcategory: Subcategory.footwear, color: Color.blue,
    size: { scale: SizeScale.shoe, min: 41n, max: 43n },
    minAmount: 5000n, purchasedAfter: 1_700_000_000_000n, store: StoreRule.other,
  };

  it.each<[string, ConditionInput]>([
    ['sin requisitos', {}],
    ['todos los requisitos', full],
    ['solo subcategoría (la de índice 0)', { subcategory: Subcategory.mobile }],
    ['solo talla de ropa desde XXS', { size: { scale: SizeScale.apparel, min: 0n, max: 2n } }],
  ])('%s: lo que se lee es lo que se pidió', (_name, input) => {
    expect(readCondition(buildCondition(input))).toEqual(input);
  });

  it('ida y vuelta por JSON da la misma condición', () => {
    const condition = buildCondition(full);
    expect(conditionFromJSON(JSON.parse(JSON.stringify(conditionToJSON(condition))))).toEqual(condition);
    expect(conditionToJSON(buildCondition())).toEqual({});
  });
});

describe('campaña', () => {
  it('sin nada que ofrecer en concreto, es toda la tienda', () => {
    expect(rewardToJSON(buildReward())).toEqual({});
  });

  it('ida y vuelta por JSON', () => {
    const campaign = {
      store: STORE,
      condition: buildCondition({ subcategory: Subcategory.tops }),
      reward: buildReward({ subcategory: Subcategory.outerwear, color: 1 as Color }),
      discount: 15n,
      expiry: 0n,
    };
    const json = campaignToJSON(3n, campaign, 12n);
    expect(json).toMatchObject({ id: '3', discount: 15, applications: 12, expiry: '0', reward: { subcategory: Subcategory.outerwear, color: 1 } });
    expect(campaignFromJSON(JSON.parse(JSON.stringify(json)))).toEqual({ id: 3n, campaign });
  });
});
