import { describe, expect, it } from 'vitest';
import { Color, pureCircuits, SizeScale, StoreRule, Subcategory } from '../managed/aegis/contract/index.js';
import { buildCondition, type ConditionInput } from '../offer.js';
import type { ReceiptLineInput } from '../receipt.js';
import { AegisSimulator, makeReceipt } from '../simulator.js';
import { creditOf } from '../witnesses.js';

const ADMIN_KEY = new Uint8Array(32).fill(1);
const STORE_KEY = new Uint8Array(32).fill(2);
const OTHER_STORE_KEY = new Uint8Array(32).fill(3);
const UNREGISTERED_KEY = new Uint8Array(32).fill(4);
const ANA = new Uint8Array(32).fill(10);
const BRUNO = new Uint8Array(32).fill(11);

const STORE = AegisSimulator.storePublicKey(STORE_KEY);
const OTHER_STORE = AegisSimulator.storePublicKey(OTHER_STORE_KEY);

const line = (subcategory: Subcategory, extra: Partial<ReceiptLineInput> = {}): ReceiptLineInput =>
  ({ subcategory, qty: 1n, amount: 1000n, ...extra });

/** Zapatillas de running, talla 42, azules, 89,99. */
const RUNNING_SHOES = line(Subcategory.footwear, {
  color: Color.blue, sizeScale: SizeScale.shoe, size: 42n, amount: 8999n,
});

/** Contrato con las dos tiendas de los tests dadas de alta. */
async function withStores(): Promise<AegisSimulator> {
  const sim = await AegisSimulator.deploy(ADMIN_KEY);
  await sim.asAdmin(ADMIN_KEY).registerStore(STORE);
  await sim.registerStore(OTHER_STORE);
  return sim;
}

/** La tienda sella un recibo con esas líneas. */
async function sell(sim: AegisSimulator, lines: ReceiptLineInput[], timestamp = 1n, storeKey = STORE_KEY) {
  const receipt = makeReceipt(AegisSimulator.storePublicKey(storeKey), lines, timestamp);
  await sim.asStore(storeKey, receipt).attestReceipt();
  return receipt;
}

/** Venta completa: la tienda sella y el cliente publica la señal (y guarda su crédito). */
async function purchase(
  sim: AegisSimulator, customer: Uint8Array, lines: ReceiptLineInput[], timestamp = 1n, storeKey = STORE_KEY,
) {
  const receipt = await sell(sim, lines, timestamp, storeKey);
  await sim.asBuyer(receipt, customer).submitPurchase();
  return receipt;
}

/** La tienda publica una campaña con esa condición. */
function campaign(sim: AegisSimulator, condition: ConditionInput = {}, storeKey = STORE_KEY, discount = 15n) {
  return sim.asStore(storeKey).createCampaign(buildCondition(condition), discount, 0n);
}

describe('registerStore', () => {
  it('el admin puede dar de alta una tienda', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    await sim.asAdmin(ADMIN_KEY).registerStore(STORE);
    expect(sim.ledger.registeredStores.findPathForLeaf(STORE)).toBeDefined();
  });

  it('rechaza el alta si quien llama no es el admin', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    await expect(sim.asAdmin(UNREGISTERED_KEY).registerStore(STORE)).rejects.toThrow(/Not admin/);
  });

  it('la tienda empieza sin reseñas', async () => {
    const sim = await withStores();
    expect(sim.ledger.storeReviews.lookup(STORE).read()).toBe(0n);
    expect(sim.ledger.storeStars.lookup(STORE).read()).toBe(0n);
  });
});

describe('attestReceipt', () => {
  it('una tienda registrada sella el compromiso de su recibo', async () => {
    const sim = await withStores();
    const receipt = await sell(sim, [line(Subcategory.mobile)]);
    expect(sim.ledger.sealedReceipts.member(AegisSimulator.receiptCommitment(receipt))).toBe(true);
  });

  it('rechaza a una tienda no registrada', async () => {
    const sim = await withStores();
    const receipt = makeReceipt(AegisSimulator.storePublicKey(UNREGISTERED_KEY), [line(Subcategory.mobile)]);
    // El witness getStorePath corta antes de llegar al assert del circuito:
    // no hay ruta Merkle para una hoja que nunca se insertó.
    await expect(sim.asStore(UNREGISTERED_KEY, receipt).attestReceipt())
      .rejects.toThrow(/Store not registered in the Merkle tree/);
  });

  it('una tienda no puede sellar un recibo a nombre de otra', async () => {
    const sim = await withStores();
    const receipt = makeReceipt(OTHER_STORE, [line(Subcategory.mobile)]);
    await expect(sim.asStore(STORE_KEY, receipt).attestReceipt()).rejects.toThrow(/Receipt names another store/);
  });
});

describe('submitPurchase', () => {
  it('incrementa categoría, subcategoría y total con un recibo sellado', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(Subcategory.restaurant)]);

    expect(sim.ledger.totalSignals).toBe(1n);
    expect(sim.ledger.signalsFood).toBe(1n);
    expect(sim.ledger.signalsRestaurant).toBe(1n);
    expect(sim.ledger.signalsElectronics).toBe(0n);
  });

  it('rechaza un recibo que ninguna tienda ha sellado', async () => {
    const sim = await withStores();
    const receipt = makeReceipt(STORE, [line(Subcategory.mobile)]);
    await expect(sim.asBuyer(receipt, ANA).submitPurchase()).rejects.toThrow(/Receipt not attested/);
  });

  it('rechaza reutilizar el mismo recibo dos veces', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [line(Subcategory.mobile)]);
    await expect(sim.asBuyer(receipt, ANA).submitPurchase()).rejects.toThrow(/Receipt already used/);
  });

  it.each([
    [Subcategory.mobile, 'signalsElectronics', 'signalsMobile'],
    [Subcategory.outerwear, 'signalsFashion', 'signalsOuterwear'],
    [Subcategory.cafes, 'signalsFood', 'signalsCafes'],
    [Subcategory.supplements, 'signalsSports', 'signalsSupplements'],
    [Subcategory.tools, 'signalsHome', 'signalsTools'],
  ] as const)('mapea %s a sus dos contadores', async (subcategory, category, sub) => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(subcategory)]);
    expect(sim.ledger[category]).toBe(1n);
    expect(sim.ledger[sub]).toBe(1n);
  });

  it('la subcategoría `other` solo toca el contador de esa categoría', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(Subcategory.other)]);
    expect(sim.ledger.signalsOther).toBe(1n);
    expect(sim.ledger.totalSignals).toBe(1n);
  });

  it('varias señales de recibos distintos se acumulan', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(Subcategory.mobile)], 1n);
    await purchase(sim, ANA, [line(Subcategory.mobile)], 2n);
    await purchase(sim, BRUNO, [line(Subcategory.tablet)], 3n);

    expect(sim.ledger.signalsElectronics).toBe(3n);
    expect(sim.ledger.signalsMobile).toBe(2n);
    expect(sim.ledger.signalsTablet).toBe(1n);
    expect(sim.ledger.totalSignals).toBe(3n);
  });

  it('un recibo con varias líneas señala cada una por sus unidades (rollup)', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [
      line(Subcategory.tops, { qty: 15n, amount: 28500n }),
      line(Subcategory.bottoms, { qty: 5n, amount: 29500n }),
    ]);

    expect(sim.ledger.signalsTops).toBe(15n);
    expect(sim.ledger.signalsBottoms).toBe(5n);
    expect(sim.ledger.signalsFashion).toBe(20n);
    expect(sim.ledger.totalSignals).toBe(20n);
  });

  it('dos líneas de la misma subcategoría (otra talla o color) suman en el mismo contador', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [
      line(Subcategory.footwear, { sizeScale: SizeScale.shoe, size: 42n, qty: 2n }),
      line(Subcategory.footwear, { sizeScale: SizeScale.shoe, size: 38n, qty: 1n }),
    ]);
    expect(sim.ledger.signalsFootwear).toBe(3n);
    expect(sim.ledger.signalsSports).toBe(3n);
  });

  it('deja un crédito por compra que solo reconoce quien tiene el secreto del cliente', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES, line(Subcategory.tops)]);

    expect(sim.ledger.credits.firstFree()).toBe(1n);
    expect(sim.ledger.credits.findPathForLeaf(creditOf(receipt, ANA))).toBeDefined();
    // La tienda conoce el recibo entero y su sello, pero sin el secreto no
    // puede calcular qué hoja del árbol es el crédito de su cliente.
    expect(sim.ledger.credits.findPathForLeaf(creditOf(receipt, BRUNO))).toBeUndefined();
    expect(sim.ledger.credits.findPathForLeaf(AegisSimulator.receiptCommitment(receipt))).toBeUndefined();
  });
});

describe('meets (la condición, en un solo sitio)', () => {
  const meets = (l: ReceiptLineInput, condition: ConditionInput, purchaseStore = STORE, timestamp = 100n) =>
    pureCircuits.receiptMeets(makeReceipt(purchaseStore, [l], timestamp), STORE, buildCondition(condition));

  it('sin requisitos, cualquier compra cumple', () => {
    expect(meets(line(Subcategory.cafes), {})).toBe(true);
  });

  it.each<[string, ConditionInput, boolean]>([
    ['la subcategoría pedida', { subcategory: Subcategory.footwear }, true],
    ['otra subcategoría', { subcategory: Subcategory.shoes }, false],
    ['el color pedido', { color: Color.blue }, true],
    ['otro color', { color: Color.red }, false],
    ['talla dentro del rango', { size: { scale: SizeScale.shoe, min: 41n, max: 43n } }, true],
    ['talla en el borde del rango', { size: { scale: SizeScale.shoe, min: 42n, max: 42n } }, true],
    ['talla fuera del rango', { size: { scale: SizeScale.shoe, min: 43n, max: 46n } }, false],
    ['la otra escala de tallas, aunque el número encaje', { size: { scale: SizeScale.apparel, min: 0n, max: 60n } }, false],
    ['importe igual al mínimo', { minAmount: 8999n }, true],
    ['importe por debajo del mínimo', { minAmount: 9000n }, false],
    ['compra posterior a la fecha', { purchasedAfter: 100n }, true],
    ['compra anterior a la fecha', { purchasedAfter: 101n }, false],
    ['comprado en la tienda que oferta', { store: StoreRule.same }, true],
    ['"en otra tienda" con una compra en la que oferta', { store: StoreRule.other }, false],
    ['todos los requisitos a la vez', {
      subcategory: Subcategory.footwear, color: Color.blue, size: { scale: SizeScale.shoe, min: 41n, max: 43n },
      minAmount: 5000n, purchasedAfter: 50n, store: StoreRule.same,
    }, true],
  ])('%s -> %s', (_name, condition, expected) => {
    expect(meets(RUNNING_SHOES, condition)).toBe(expected);
  });

  it('"en otra tienda" cumple con una compra hecha en otra', () => {
    expect(meets(RUNNING_SHOES, { store: StoreRule.other }, OTHER_STORE)).toBe(true);
    expect(meets(RUNNING_SHOES, { store: StoreRule.same }, OTHER_STORE)).toBe(false);
  });

  it('todos los requisitos deben cumplirse en la misma línea', () => {
    const receipt = makeReceipt(STORE, [
      line(Subcategory.footwear, { color: Color.red }),
      line(Subcategory.tops, { color: Color.blue }),
    ]);
    const blueFootwear = buildCondition({ subcategory: Subcategory.footwear, color: Color.blue });
    expect(pureCircuits.receiptMeets(receipt, STORE, blueFootwear)).toBe(false);
  });

  it('basta con que cumpla una línea, pero las líneas de relleno no cuentan', () => {
    const receipt = makeReceipt(STORE, [line(Subcategory.cafes), RUNNING_SHOES]);
    expect(pureCircuits.receiptMeets(receipt, STORE, buildCondition({ subcategory: Subcategory.footwear }))).toBe(true);
    // El relleno lleva subcategoría 0 (mobile): no debe contar como compra de móvil.
    expect(pureCircuits.receiptMeets(receipt, STORE, buildCondition({ subcategory: Subcategory.mobile }))).toBe(false);
  });
});

describe('createCampaign', () => {
  it('una tienda registrada publica campañas con ids incrementales', async () => {
    const sim = await withStores();
    expect(await campaign(sim, { subcategory: Subcategory.footwear })).toBe(0n);
    expect(await campaign(sim, {}, OTHER_STORE_KEY, 20n)).toBe(1n);

    expect(sim.ledger.campaignCount).toBe(2n);
    const second = sim.ledger.campaigns.lookup(1n);
    expect(second.store).toEqual(OTHER_STORE);
    expect(second.discount).toBe(20n);
    expect(sim.ledger.campaigns.lookup(0n).condition.subcategory).toEqual({ is_some: true, value: Subcategory.footwear });
    expect(sim.ledger.applications.lookup(1n).read()).toBe(0n);
  });

  it('rechaza a una tienda no registrada', async () => {
    const sim = await withStores();
    await expect(campaign(sim, {}, UNREGISTERED_KEY)).rejects.toThrow(/Store not registered/);
  });

  it.each([0n, 101n])('rechaza un descuento de %s %%', async discount => {
    const sim = await withStores();
    await expect(campaign(sim, {}, STORE_KEY, discount)).rejects.toThrow(/Discount must be between 1 and 100/);
  });

  it('rechaza un rango de tallas vacío', async () => {
    const sim = await withStores();
    await expect(campaign(sim, { size: { scale: SizeScale.shoe, min: 44n, max: 41n } }))
      .rejects.toThrow(/Empty size range/);
  });
});

describe('applyOffer', () => {
  const SHOES_41_43: ConditionInput = {
    subcategory: Subcategory.footwear, size: { scale: SizeScale.shoe, min: 41n, max: 43n },
  };

  it('quien tiene una compra que cumple recibe un cupón', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const id = await campaign(sim, SHOES_41_43, OTHER_STORE_KEY);

    await sim.asHolder(receipt, ANA).applyOffer(id);

    const coupon = pureCircuits.couponId(id, pureCircuits.couponKey(ANA, id));
    expect(sim.ledger.coupons.member(coupon)).toBe(true);
    expect(sim.ledger.applications.lookup(id).read()).toBe(1n);
  });

  it('rechaza una compra que no cumple la condición', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [line(Subcategory.footwear, { sizeScale: SizeScale.shoe, size: 38n })]);
    const id = await campaign(sim, SHOES_41_43);
    await expect(sim.asHolder(receipt, ANA).applyOffer(id)).rejects.toThrow(/does not meet the offer/);
  });

  it('solo se aplica una vez por campaña, aunque se tenga otra compra que cumpla', async () => {
    const sim = await withStores();
    const first = await purchase(sim, ANA, [RUNNING_SHOES], 1n);
    const second = await purchase(sim, ANA, [RUNNING_SHOES], 2n);
    const id = await campaign(sim, SHOES_41_43);

    await sim.asHolder(first, ANA).applyOffer(id);
    await expect(sim.asHolder(first, ANA).applyOffer(id)).rejects.toThrow(/Already applied/);
    await expect(sim.asHolder(second, ANA).applyOffer(id)).rejects.toThrow(/Already applied/);
    expect(sim.ledger.applications.lookup(id).read()).toBe(1n);
  });

  it('la misma compra sirve para campañas distintas', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const first = await campaign(sim, SHOES_41_43);
    const second = await campaign(sim, { color: Color.blue }, OTHER_STORE_KEY);

    await sim.asHolder(receipt, ANA).applyOffer(first);
    await sim.asHolder(receipt, ANA).applyOffer(second);
    expect(sim.ledger.coupons.size()).toBe(2n);
  });

  it('no se puede aplicar con la compra de otra persona, ni teniendo su recibo', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const id = await campaign(sim, SHOES_41_43);
    await expect(sim.asHolder(receipt, BRUNO).applyOffer(id)).rejects.toThrow(/No credit for this purchase/);
  });

  it('no se puede aplicar con un recibo sellado cuya señal no se ha publicado', async () => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES]);
    const id = await campaign(sim, SHOES_41_43);
    await expect(sim.asHolder(receipt, ANA).applyOffer(id)).rejects.toThrow(/No credit for this purchase/);
  });

  it('rechaza una campaña que no existe', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    await expect(sim.asHolder(receipt, ANA).applyOffer(7n)).rejects.toThrow(/Unknown campaign/);
  });

  it('captar clientes de otra tienda: cumple quien compró fuera, no quien ya es cliente', async () => {
    const sim = await withStores();
    const elsewhere = await purchase(sim, ANA, [RUNNING_SHOES], 1n, OTHER_STORE_KEY);
    const here = await purchase(sim, BRUNO, [RUNNING_SHOES], 2n, STORE_KEY);
    const id = await campaign(sim, { subcategory: Subcategory.footwear, store: StoreRule.other }, STORE_KEY);

    await sim.asHolder(elsewhere, ANA).applyOffer(id);
    await expect(sim.asHolder(here, BRUNO).applyOffer(id)).rejects.toThrow(/does not meet the offer/);
  });

  it('lo publicado al aplicar no contiene nada de la compra ni del cliente', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const id = await campaign(sim, SHOES_41_43);
    await sim.asHolder(receipt, ANA).applyOffer(id);

    const published = [...sim.ledger.coupons].map(c => Buffer.from(c).toString('hex'));
    const privateValues = [
      ANA, pureCircuits.customerPublicKey(ANA), AegisSimulator.receiptCommitment(receipt), creditOf(receipt, ANA),
    ].map(v => Buffer.from(v).toString('hex'));
    expect(published).toHaveLength(1);
    expect(privateValues).not.toContain(published[0]);
  });
});

describe('redeemCoupon', () => {
  /** Ana aplica a una campaña de la tienda y obtiene la llave de su cupón. */
  async function withCoupon() {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const id = await campaign(sim, { subcategory: Subcategory.footwear });
    await sim.asHolder(receipt, ANA).applyOffer(id);
    return { sim, id, receipt, key: pureCircuits.couponKey(ANA, id) };
  }

  it('la tienda de la campaña canjea el cupón una sola vez', async () => {
    const { sim, id, key } = await withCoupon();
    await sim.asStore(STORE_KEY).redeemCoupon(id, key);
    expect(sim.ledger.redeemedCoupons.member(pureCircuits.couponId(id, key))).toBe(true);
    await expect(sim.asStore(STORE_KEY).redeemCoupon(id, key)).rejects.toThrow(/Coupon already redeemed/);
  });

  it('otra tienda no puede canjearlo', async () => {
    const { sim, id, key } = await withCoupon();
    await expect(sim.asStore(OTHER_STORE_KEY).redeemCoupon(id, key)).rejects.toThrow(/Not the campaign's store/);
  });

  it('rechaza una llave que no corresponde a ningún cupón', async () => {
    const { sim, id } = await withCoupon();
    await expect(sim.asStore(STORE_KEY).redeemCoupon(id, pureCircuits.couponKey(BRUNO, id)))
      .rejects.toThrow(/Unknown coupon/);
  });

  it('la llave de una campaña no vale para otra', async () => {
    const { sim, key } = await withCoupon();
    const other = await campaign(sim, {});
    await expect(sim.asStore(STORE_KEY).redeemCoupon(other, key)).rejects.toThrow(/Unknown coupon/);
  });
});

describe('postReview', () => {
  it('quien compró en la tienda la puntúa, y la nota se acumula', async () => {
    const sim = await withStores();
    const ana = await purchase(sim, ANA, [RUNNING_SHOES], 1n);
    const bruno = await purchase(sim, BRUNO, [line(Subcategory.tops)], 2n);

    await sim.asHolder(ana, ANA).postReview(STORE, 5n);
    await sim.asHolder(bruno, BRUNO).postReview(STORE, 2n);

    expect(sim.ledger.storeReviews.lookup(STORE).read()).toBe(2n);
    expect(sim.ledger.storeStars.lookup(STORE).read()).toBe(7n);
    expect(sim.ledger.storeReviews.lookup(OTHER_STORE).read()).toBe(0n);
  });

  it('una reseña por compra: la segunda con la misma compra se rechaza', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES, line(Subcategory.tops)]);
    await sim.asHolder(receipt, ANA).postReview(STORE, 4n);
    await expect(sim.asHolder(receipt, ANA).postReview(STORE, 1n)).rejects.toThrow(/Purchase already reviewed/);
  });

  it('otra compra en la misma tienda permite otra reseña', async () => {
    const sim = await withStores();
    const first = await purchase(sim, ANA, [RUNNING_SHOES], 1n);
    const second = await purchase(sim, ANA, [RUNNING_SHOES], 2n);
    await sim.asHolder(first, ANA).postReview(STORE, 4n);
    await sim.asHolder(second, ANA).postReview(STORE, 5n);
    expect(sim.ledger.storeReviews.lookup(STORE).read()).toBe(2n);
  });

  it('no se puede reseñar una tienda en la que no se compró', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    await expect(sim.asHolder(receipt, ANA).postReview(OTHER_STORE, 1n))
      .rejects.toThrow(/No verified purchase at this store/);
  });

  it('no se puede reseñar con la compra de otra persona', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    await expect(sim.asHolder(receipt, BRUNO).postReview(STORE, 1n)).rejects.toThrow(/No credit for this purchase/);
  });

  it.each([0n, 6n])('rechaza una puntuación de %s estrellas', async stars => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    await expect(sim.asHolder(receipt, ANA).postReview(STORE, stars)).rejects.toThrow(/Stars must be between 1 and 5/);
  });

  it('rechaza una tienda que no está dada de alta', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    await expect(sim.asHolder(receipt, ANA).postReview(AegisSimulator.storePublicKey(UNREGISTERED_KEY), 3n))
      .rejects.toThrow(/Unknown store/);
  });
});

// Los testigos los ejecuta quien genera la prueba, así que pueden mentir.
// Estos tests sustituyen uno por otro tramposo: el circuito debe rechazarlo.
describe('un probador que hace trampa', () => {
  it('una tienda no registrada no puede colarse con la ruta Merkle de otra', async () => {
    const sim = await withStores();
    sim.contract.witnesses.getStorePath = ({ ledger, privateState }) =>
      [privateState, ledger.registeredStores.findPathForLeaf(STORE)!];

    const receipt = makeReceipt(AegisSimulator.storePublicKey(UNREGISTERED_KEY), [line(Subcategory.mobile)]);
    await expect(sim.asStore(UNREGISTERED_KEY, receipt).attestReceipt()).rejects.toThrow(/Path is for another store/);
    await expect(sim.asStore(UNREGISTERED_KEY).createCampaign(buildCondition(), 10n, 0n))
      .rejects.toThrow(/Path is for another store/);
  });

  it('nadie puede usar el crédito de otro presentando su ruta Merkle', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const id = await campaign(sim, {});
    sim.contract.witnesses.getCreditPath = ({ ledger, privateState }) =>
      [privateState, ledger.credits.findPathForLeaf(creditOf(receipt, ANA))!];

    await expect(sim.asHolder(receipt, BRUNO).applyOffer(id)).rejects.toThrow(/Path is for another credit/);
    await expect(sim.asHolder(receipt, BRUNO).postReview(STORE, 1n)).rejects.toThrow(/Path is for another credit/);
  });

  it('no vale declarar una aleatoriedad distinta para el crédito', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const id = await campaign(sim, {});
    sim.contract.witnesses.getCreditRand = ({ privateState }) => [privateState, new Uint8Array(32).fill(9)];
    await expect(sim.asHolder(receipt, ANA).applyOffer(id)).rejects.toThrow(/No credit for this purchase/);
  });
});

describe('seed', () => {
  it('el admin inicializa los contadores', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    await sim.asAdmin(ADMIN_KEY).seed({ initMobile: 5n, totalElectronics: 5n, grandTotal: 5n });

    expect(sim.ledger.signalsMobile).toBe(5n);
    expect(sim.ledger.signalsElectronics).toBe(5n);
    expect(sim.ledger.totalSignals).toBe(5n);
    expect(sim.ledger.isSeeded).toBe(1n);
  });

  it('es re-ejecutable: cada llamada acumula otro lote', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    await sim.asAdmin(ADMIN_KEY).seed({ initMobile: 5n, totalElectronics: 5n, grandTotal: 5n });
    await sim.seed({ initMobile: 3n, totalElectronics: 3n, grandTotal: 3n });

    expect(sim.ledger.signalsMobile).toBe(8n);
    expect(sim.ledger.signalsElectronics).toBe(8n);
    expect(sim.ledger.totalSignals).toBe(8n);
    expect(sim.ledger.isSeeded).toBe(2n);
  });

  it('convive con señales enviadas antes o después', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(Subcategory.mobile)], 1n);
    await sim.asAdmin(ADMIN_KEY).seed({ initTablet: 2n, totalElectronics: 2n, grandTotal: 2n });
    await purchase(sim, ANA, [line(Subcategory.tablet)], 2n);

    expect(sim.ledger.signalsMobile).toBe(1n);
    expect(sim.ledger.signalsTablet).toBe(3n);
    expect(sim.ledger.signalsElectronics).toBe(1n + 2n + 1n);
    expect(sim.ledger.totalSignals).toBe(1n + 2n + 1n);
  });

  it('rechaza a quien no es el admin y no toca ningún contador', async () => {
    const sim = await withStores();
    const before = sim.ledger;
    await expect(sim.asAdmin(UNREGISTERED_KEY).seed({ grandTotal: 9n })).rejects.toThrow(/Not admin/);
    // Ni siquiera una tienda dada de alta puede cargar datos de demo.
    await expect(sim.asStore(STORE_KEY).seed({ grandTotal: 9n })).rejects.toThrow(/Not admin/);

    expect(sim.ledger.totalSignals).toBe(before.totalSignals);
    expect(sim.ledger.isSeeded).toBe(0n);
  });

  it('sin clave (cliente o nadie) ni siquiera se puede intentar', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    await expect(sim.actingAs({ as: 'nobody' }).seed({ grandTotal: 9n })).rejects.toThrow(/local_secret_key/);
    expect(sim.ledger.isSeeded).toBe(0n);
  });

  it('un probador que devuelve la clave pública del admin en vez del secreto no pasa', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    sim.contract.witnesses.local_secret_key = ({ privateState }) =>
      [privateState, AegisSimulator.storePublicKey(ADMIN_KEY)];
    await expect(sim.seed({ grandTotal: 9n })).rejects.toThrow(/Not admin/);
    expect(sim.ledger.isSeeded).toBe(0n);
  });
});
