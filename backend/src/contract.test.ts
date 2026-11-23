// Lo que el backend lee del contrato y los recibos que emite, contra el
// simulador en memoria del contrato (sin red ni proof server).
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { Color, pureCircuits, SizeScale, Subcategory } from '../../contract/managed/aegis/contract/index.js';
import { buildCondition, buildReward } from '../../contract/offer.js';
import { toHex } from '../../contract/receipt.js';
import { AegisSimulator } from '../../contract/simulator.js';
import {
  campaignsOf, couponStatusOf, getAdminKey, getStoreKey, getStorePublicKey, newReceipt, STORE_IDS, storesOf, type StoreId,
} from './contract.js';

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
    expect(storesOf(sim.ledger).map((s) => s.registered)).toEqual([false, true, false, false, false]);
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
    expect(sim.ledger.sealedReceipts.member(pureCircuits.receiptCommitment(receipt))).toBe(true);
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
