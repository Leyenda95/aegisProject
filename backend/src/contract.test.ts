// Lo que el backend lee del contrato y los recibos que emite, contra el
// simulador en memoria del contrato (sin red ni proof server).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { Color, pureCircuits, SizeScale, Subcategory } from '../../contract/managed/aegis/contract/index.js';
import { buildCondition, buildReward } from '../../contract/offer.js';
import { toHex } from '../../contract/receipt.js';
import { ageBand, dayKey, purchaseDay } from '../../contract/signal.js';
import { AegisSimulator } from '../../contract/simulator.js';
import {
  campaignsOf, couponStatusOf, getAdminKey, ledgerCounts, getStoreKey, getStorePublicKey, newReceipt, publicSetsOf, receiptStatusOf, STORE_IDS, storesOf,
  unitsByDayEntries,
  type StoreId,
} from './contract.js';
import { COUNTER_FIELDS, SUBCATEGORY_FIELDS } from './series.js';

const ANA = new Uint8Array(32).fill(10);

const SHOES = { subcategory: Subcategory.footwear, qty: 1n, amount: 8999n, color: Color.blue, sizeScale: SizeScale.shoe, size: 42n };

// Las claves del backend se crean en el directorio de trabajo: uno temporal,
// para no dejar ficheros de claves en el repo ni usar las de verdad.
beforeAll(() => {
  process.chdir(mkdtempSync(path.join(tmpdir(), 'aegis-backend-test-')));
});

/** Contrato desplegado por el admin del backend, con las tiendas a y b dadas de alta. */
async function withStores(): Promise<AegisSimulator> {
  const sim = await AegisSimulator.deploy(getAdminKey());
  await sim.asAdmin(getAdminKey()).registerStore(getStorePublicKey('a'));
  await sim.registerStore(getStorePublicKey('b'));
  return sim;
}

/** Venta completa en una tienda de demo: sella la tienda y publica la señal la clienta. */
async function purchase(sim: AegisSimulator, store: StoreId) {
  const receipt = newReceipt(store, [SHOES]);
  await sim.asStore(getStoreKey(store), receipt).attestReceipt();
  await sim.asBuyer(receipt, ANA).submitPurchase();
  return receipt;
}

describe('tiendas de demo', () => {
  it('son dos, con claves distintas y estables', () => {
    expect(toHex(getStorePublicKey('a'))).not.toBe(toHex(getStorePublicKey('b')));
    expect(getStorePublicKey('a')).toEqual(pureCircuits.storePublicKey(getStoreKey('a')));
    expect(getStoreKey('b')).toEqual(getStoreKey('b'));
  });

  it('sin contrato, ninguna está dada de alta', () => {
    expect(storesOf(null)).toEqual(STORE_IDS.map((id) => (
      { id, publicKey: toHex(getStorePublicKey(id)), registered: false, reviews: 0, stars: 0 }
    )));
  });

  it('cada tienda de demo tiene su propia clave', () => {
    expect(new Set(STORE_IDS.map((id) => toHex(getStorePublicKey(id)))).size).toBe(STORE_IDS.length);
  });

  it('cada una figura como dada de alta cuando lo está', async () => {
    const sim = await AegisSimulator.deploy(getAdminKey());
    await sim.asAdmin(getAdminKey()).registerStore(getStorePublicKey('b'));
    expect(storesOf(sim.ledger).map((s) => s.registered)).toEqual(STORE_IDS.map((id) => id === 'b'));
  });

  it('cuenta las reseñas y suma las estrellas de cada tienda', async () => {
    const sim = await withStores();
    const first = await purchase(sim, 'a');
    const second = await purchase(sim, 'a');
    await sim.asHolder(first, ANA).postReview(getStorePublicKey('a'), 5n);
    await sim.asHolder(second, ANA).postReview(getStorePublicKey('a'), 3n);
    expect(storesOf(sim.ledger)).toMatchObject([
      { id: 'a', registered: true, reviews: 2, stars: 8 },
      { id: 'b', registered: true, reviews: 0, stars: 0 },
      { id: 'c', registered: false },
      { id: 'd', registered: false },
      { id: 'e', registered: false },
      { id: 'f', registered: false },
      { id: 'g', registered: false },
      { id: 'h', registered: false },
      { id: 'i', registered: false },
      { id: 'j', registered: false },
      { id: 'k', registered: false },
      { id: 'l', registered: false },
      { id: 'm', registered: false },
      { id: 'n', registered: false },
      { id: 'o', registered: false },
      { id: 'p', registered: false },
      { id: 'q', registered: false },
    ]);
  });
});

describe('newReceipt', () => {
  it('lleva la clave pública de la tienda, así que solo esa tienda puede sellarlo', async () => {
    const sim = await withStores();
    const receipt = newReceipt('b', [SHOES]);
    expect(receipt.store).toEqual(getStorePublicKey('b'));
    await expect(sim.asStore(getStoreKey('a'), receipt).attestReceipt()).rejects.toThrow('Receipt names another store');
    await sim.asStore(getStoreKey('b'), receipt).attestReceipt();
    expect(sim.ledger.sealedReceipts.findPathForLeaf(pureCircuits.receiptCommitment(receipt))).toBeDefined();
  });

  it('dos recibos iguales no dan el mismo compromiso', () => {
    expect(pureCircuits.receiptCommitment(newReceipt('a', [SHOES])))
      .not.toEqual(pureCircuits.receiptCommitment(newReceipt('a', [SHOES])));
  });
});

describe('campañas y cupones', () => {
  it('sin campañas, lista vacía', async () => {
    expect(campaignsOf((await withStores()).ledger)).toEqual([]);
  });

  it('van de la más nueva a la más antigua, con su tienda y sus aplicaciones', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, 'a');
    await sim.asStore(getStoreKey('a')).createCampaign(buildCondition({ subcategory: Subcategory.footwear }), 15n, 0n);
    await sim.asStore(getStoreKey('b')).createCampaign(
      buildCondition(), 30n, 1_800_000_000_000n, buildReward({ subcategory: Subcategory.outerwear, color: Color.black }),
    );
    await sim.asHolder(receipt, ANA).applyOffer(0n);

    expect(campaignsOf(sim.ledger)).toEqual([
      { id: '1', store: toHex(getStorePublicKey('b')), condition: {}, reward: { subcategory: Subcategory.outerwear, color: Color.black }, discount: 30, expiry: '1800000000000', applications: 0 },
      { id: '0', store: toHex(getStorePublicKey('a')), condition: { subcategory: Subcategory.footwear }, reward: {}, discount: 15, expiry: '0', applications: 1 },
    ]);
  });

  it('un cupón está emitido tras aplicar y canjeado tras canjearlo', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, 'a');
    const id = await sim.asStore(getStoreKey('a')).createCampaign(buildCondition(), 15n, 0n);
    const key = pureCircuits.couponKey(ANA, id);

    expect(couponStatusOf(sim.ledger, id, key)).toEqual({ issued: false, redeemed: false });
    await sim.asHolder(receipt, ANA).applyOffer(id);
    expect(couponStatusOf(sim.ledger, id, key)).toEqual({ issued: true, redeemed: false });
    await sim.asStore(getStoreKey('a')).redeemCoupon(id, key);
    expect(couponStatusOf(sim.ledger, id, key)).toEqual({ issued: true, redeemed: true });
    // La misma llave en otra campaña no es ningún cupón.
    expect(couponStatusOf(sim.ledger, id + 1n, key)).toEqual({ issued: false, redeemed: false });
  });
});

describe('estado de un recibo', () => {
  it('por el sello dice si está sellado, y por el anulador si su señal está publicada', async () => {
    const sim = await withStores();
    const receipt = newReceipt('a', [SHOES]);
    const commitment = pureCircuits.receiptCommitment(receipt);
    const nullifier = pureCircuits.receiptNullifier(receipt);

    expect(receiptStatusOf(sim.ledger, { commitment })).toEqual({ sealed: false });
    expect(receiptStatusOf(sim.ledger, { nullifier })).toEqual({ used: false });
    await sim.asStore(getStoreKey('a'), receipt).attestReceipt();
    expect(receiptStatusOf(sim.ledger, { commitment })).toEqual({ sealed: true });
    expect(receiptStatusOf(sim.ledger, { nullifier })).toEqual({ used: false });
    await sim.asBuyer(receipt, ANA).submitPurchase();
    expect(receiptStatusOf(sim.ledger, { nullifier })).toEqual({ used: true });
    // La señal no publica el sello: por el sello no se ve que esté usado.
    expect(sim.ledger.usedReceipts.member(commitment)).toBe(false);
  });
});

describe('conjuntos públicos', () => {
  it('llevan en hex los anuladores de las señales y los cupones emitidos y canjeados, y nada más', async () => {
    const sim = await withStores();
    expect(publicSetsOf(sim.ledger)).toEqual({ usedReceipts: [], coupons: [], redeemedCoupons: [] });

    const receipt = await purchase(sim, 'a');
    const id = await sim.asStore(getStoreKey('a')).createCampaign(buildCondition(), 15n, 0n);
    const key = pureCircuits.couponKey(ANA, id);
    const coupon = toHex(pureCircuits.couponId(id, key));
    await sim.asHolder(receipt, ANA).applyOffer(id);
    expect(publicSetsOf(sim.ledger)).toEqual({
      usedReceipts: [toHex(pureCircuits.receiptNullifier(receipt))], coupons: [coupon], redeemedCoupons: [],
    });

    await sim.asStore(getStoreKey('a')).redeemCoupon(id, key);
    const sets = publicSetsOf(sim.ledger);
    expect(sets.redeemedCoupons).toEqual([coupon]);
    // Ni el sello ni la llave del cupón aparecen.
    expect(sets.usedReceipts).not.toContain(toHex(pureCircuits.receiptCommitment(receipt)));
    expect(sets.coupons).not.toContain(toHex(key));
  });
});

describe('contadores', () => {
  it('todos los que sirve la API existen en el contrato', async () => {
    const sim = await withStores();
    for (const field of COUNTER_FIELDS) expect(typeof sim.ledger[field], field).toBe('bigint');
  });

  it('una señal que lo comparte todo sube un contador de cada familia', async () => {
    const sim = await withStores();
    const receipt = newReceipt('a', [SHOES]);
    await sim.asStore(getStoreKey('a'), receipt).attestReceipt();
    await sim.asBuyer(receipt, ANA).submitPurchase({ shareAmount: true, shareDate: true, ageBand: ageBand(40), avgBand: 2n });
    const l = sim.ledger;
    const sum = (...fields: (typeof COUNTER_FIELDS)[number][]) => fields.reduce((s, f) => s + l[f], 0n);
    expect(l.tickets50to100).toBe(1n);
    expect(sum('buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday')).toBe(1n);
    expect(l.age35to44).toBe(1n);
    expect(l.avg20to50).toBe(1n);
  });
});

describe('unidades por día de compra', () => {
  it('SUBCATEGORY_FIELDS sigue el orden del enum Subcategory', () => {
    const names = Object.keys(Subcategory).filter((k) => Number.isNaN(Number(k)));
    expect(SUBCATEGORY_FIELDS).toEqual(names.map((n) => `signals${n[0]!.toUpperCase()}${n.slice(1)}`));
    for (const f of SUBCATEGORY_FIELDS) expect(COUNTER_FIELDS).toContain(f);
  });

  it('unitsByDayEntries lee el mapa entero del estado, igual que el accesor', async () => {
    const sim = await withStores();
    const state = () => (sim as unknown as { state: Parameters<typeof unitsByDayEntries>[0] }).state;
    // Sin ninguna fecha compartida, el mapa está vacío.
    expect(unitsByDayEntries(state())).toEqual([]);

    const CAFE = { subcategory: Subcategory.cafes, qty: 2n, amount: 650n, color: Color.none, sizeScale: SizeScale.none, size: 0n };
    const receipt = newReceipt('a', [SHOES, CAFE, { ...SHOES, qty: 3n }]);
    await sim.asStore(getStoreKey('a'), receipt).attestReceipt();
    await sim.asBuyer(receipt, ANA).submitPurchase({ shareAmount: false, shareDate: true, ageBand: 0n, avgBand: 0n });
    // Una sin compartir la fecha no suma nada.
    const other = newReceipt('b', [CAFE]);
    await sim.asStore(getStoreKey('b'), other).attestReceipt();
    await sim.asBuyer(other, ANA).submitPurchase();

    const day = purchaseDay(receipt.timestamp);
    const entries = new Map(unitsByDayEntries(state()));
    expect(entries).toEqual(new Map([
      [dayKey(day, Subcategory.footwear), 4n],
      [dayKey(day, Subcategory.cafes), 2n],
    ]));
    for (const [key, units] of entries) expect(sim.ledger.unitsByDay.lookup(key).read()).toBe(units);
  });
});

describe('ledgerCounts', () => {
  it('cuenta tiendas, recibos sellados y publicados, y cupones emitidos y canjeados', async () => {
    const sim = await withStores();
    expect(ledgerCounts(sim.ledger)).toEqual({ published: '0', sealed: '0', stores: '2', couponsIssued: '0', couponsRedeemed: '0' });

    const receipt = await purchase(sim, 'a');
    await purchase(sim, 'b');
    expect(ledgerCounts(sim.ledger)).toMatchObject({ published: '2', sealed: '2', stores: '2' });

    const id = await sim.asStore(getStoreKey('a')).createCampaign(buildCondition(), 15n, 0n);
    await sim.asHolder(receipt, ANA).applyOffer(id);
    expect(ledgerCounts(sim.ledger)).toMatchObject({ couponsIssued: '1', couponsRedeemed: '0' });
    await sim.asStore(getStoreKey('a')).redeemCoupon(id, pureCircuits.couponKey(ANA, id));
    expect(ledgerCounts(sim.ledger)).toEqual({ published: '2', sealed: '2', stores: '2', couponsIssued: '1', couponsRedeemed: '1' });
  });
});
