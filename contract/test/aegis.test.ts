import { describe, expect, it } from 'vitest';
import { Color, pureCircuits, SizeScale, StoreRule, Subcategory } from '../managed/aegis/contract/index.js';
import { buildCondition, type ConditionInput } from '../offer.js';
import type { ReceiptLineInput } from '../receipt.js';
import { dayKey, NOTHING_SHARED, purchaseDay, type SignalArgs } from '../signal.js';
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
  share: SignalArgs = NOTHING_SHARED,
) {
  const receipt = await sell(sim, lines, timestamp, storeKey);
  await sim.asBuyer(receipt, customer).submitPurchase(share);
  return receipt;
}

/** Lunes 23-11-2026, 20:30 UTC: 21:30 en UTC+1. */
const MONDAY_EVENING = BigInt(Date.UTC(2026, 10, 23, 20, 30));
/** Domingo 22-11-2026, 23:30 UTC: lunes a las 00:30 en UTC+1. */
const SUNDAY_LATE_UTC = BigInt(Date.UTC(2026, 10, 22, 23, 30));

/** Compartirlo todo: edad 25-34 y ticket medio 100-300. */
const EVERYTHING: SignalArgs = { shareAmount: true, shareDate: true, ageBand: 2n, avgBand: 4n };
/** Compartir solo la fecha. */
const DATE_ONLY: SignalArgs = { ...NOTHING_SHARED, shareDate: true };

const HOUR_MS = 3_600_000n;
const DAY_MS = 86_400_000n;

/** Unidades que lleva unitsByDay para el día de compra de `timestamp` y una subcategoría (0 si no hay clave). */
function unitsOn(sim: AegisSimulator, timestamp: bigint, subcategory: Subcategory): bigint {
  const key = dayKey(purchaseDay(timestamp), subcategory);
  return sim.ledger.unitsByDay.member(key) ? sim.ledger.unitsByDay.lookup(key).read() : 0n;
}

const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');

/** Todos los bytes de un valor (transcript público, resultado), en hex y seguidos. */
function publicBytes(value: unknown): string {
  if (value instanceof Uint8Array) return hex(value);
  if (Array.isArray(value)) return value.map(publicBytes).join('|');
  if (value && typeof value === 'object') return Object.values(value).map(publicBytes).join('|');
  return '';
}

/**
 * Hex de unos bytes sin sus ceros finales: el transcript guarda cada valor
 * sin ellos, así que hay que buscarlo igual (si no, un valor acabado en 0x00
 * no se encontraría aunque estuviera).
 */
const trimmedHex = (b: Uint8Array) => hex(b).replace(/(00)+$/, '');

/** Forma de un transcript: las operaciones con sus bytes tapados. */
function transcriptShape(value: unknown): string {
  return JSON.stringify(value, (_k, v) => {
    if (v instanceof Uint8Array) return 'bytes';
    if (typeof v === 'bigint') return v.toString();
    return v;
  });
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
    expect(sim.ledger.sealedReceipts.findPathForLeaf(AegisSimulator.receiptCommitment(receipt))).toBeDefined();
    expect(sim.ledger.sealedReceipts.firstFree()).toBe(1n);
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

  it('usedReceipts guarda el anulador del recibo, no su sello', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES]);
    const commitment = AegisSimulator.receiptCommitment(receipt);
    const nullifier = pureCircuits.receiptNullifier(receipt);

    expect(sim.ledger.usedReceipts.member(nullifier)).toBe(true);
    expect(sim.ledger.usedReceipts.member(commitment)).toBe(false);
    expect(hex(nullifier)).not.toBe(hex(commitment));
  });

  it('el sello del recibo no aparece en lo que publica la señal', async () => {
    const sim = await withStores();
    // Nonce fijo: la prueba es la misma en cada ejecución.
    const receipt = makeReceipt(STORE, [RUNNING_SHOES, line(Subcategory.tops)], MONDAY_EVENING, new Uint8Array(32).fill(0x5a));
    await sim.asStore(STORE_KEY, receipt).attestReceipt();
    await sim.asBuyer(receipt, ANA).submitPurchase(EVERYTHING);

    const published = publicBytes(sim.lastPublic);
    // Control: el anulador sí está, así que la búsqueda funciona.
    expect(published).toContain(trimmedHex(pureCircuits.receiptNullifier(receipt)));
    expect(published).not.toContain(trimmedHex(AegisSimulator.receiptCommitment(receipt)));
    expect(published).not.toContain(trimmedHex(receipt.nonce));
  });

  it('el anulador va atado al recibo: otra tienda que conozca el nonce no bloquea la señal', async () => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES]);
    // La otra tienda sella y publica un recibo suyo con el mismo nonce.
    const copycat = makeReceipt(OTHER_STORE, [line(Subcategory.mobile)], 1n, receipt.nonce);
    await sim.asStore(OTHER_STORE_KEY, copycat).attestReceipt();
    await sim.asBuyer(copycat, BRUNO).submitPurchase();

    await sim.asBuyer(receipt, ANA).submitPurchase();
    expect(sim.ledger.usedReceipts.size()).toBe(2n);
    expect(sim.ledger.signalsFootwear).toBe(1n);
  });

  it('con el mismo nonce y otras líneas, el recibo no está sellado', async () => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES]);
    const altered = makeReceipt(STORE, [{ ...RUNNING_SHOES, qty: 20n }], receipt.timestamp, receipt.nonce);
    await expect(sim.asBuyer(altered, ANA).submitPurchase()).rejects.toThrow(/Receipt not attested/);
    expect(sim.ledger.totalSignals).toBe(0n);
  });

  it('un recibo sellado dos veces solo se publica una', async () => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES]);
    await sim.asStore(STORE_KEY, receipt).attestReceipt();
    expect(sim.ledger.sealedReceipts.firstFree()).toBe(2n);

    await sim.asBuyer(receipt, ANA).submitPurchase();
    await expect(sim.asBuyer(receipt, ANA).submitPurchase()).rejects.toThrow(/Receipt already used/);
    expect(sim.ledger.totalSignals).toBe(1n);
  });

  it('vale la ruta contra una raíz antigua del árbol de sellos', async () => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES]);
    const oldPath = sim.ledger.sealedReceipts.findPathForLeaf(AegisSimulator.receiptCommitment(receipt))!;
    // Después se sellan otros recibos y la raíz cambia.
    await sell(sim, [line(Subcategory.tops)], 2n);
    await sell(sim, [line(Subcategory.cafes)], 3n);
    sim.contract.witnesses.getSealPath = ({ privateState }) => [privateState, oldPath];

    await sim.asBuyer(receipt, ANA).submitPurchase();
    expect(sim.ledger.signalsFootwear).toBe(1n);
  });
});

describe('submitPurchase: lo que el cliente elige compartir', () => {
  /** Los 23 contadores nuevos, por familia. */
  const FAMILIES = {
    amount: ['ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300'],
    weekday: ['buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday'],
    age: ['age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus'],
    avg: ['avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300'],
  } as const;
  type Family = keyof typeof FAMILIES;
  const families = Object.keys(FAMILIES) as Family[];
  const counters = (sim: AegisSimulator, family: Family) => FAMILIES[family].map(name => sim.ledger[name]);
  const raised = (sim: AegisSimulator, family: Family): string[] =>
    FAMILIES[family].filter(name => sim.ledger[name] > 0n);

  it('los contadores del ledger son los de productos más estos 23', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    const l = sim.ledger as unknown as Record<string, unknown>;
    const counterFields = Object.keys(l).filter(k => typeof l[k] === 'bigint');
    const productFields = counterFields.filter(k => k.startsWith('signals') || k === 'totalSignals');
    const otherFields = ['campaignCount', 'isSeeded'];

    expect(productFields).toHaveLength(31);
    expect(counterFields.filter(k => !productFields.includes(k) && !otherFields.includes(k)).sort())
      .toEqual(Object.values(FAMILIES).flat().sort());
    expect(Object.values(FAMILIES).flat()).toHaveLength(23);
  });

  it('sin compartir nada, solo cambian los contadores de productos', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [RUNNING_SHOES], MONDAY_EVENING);

    expect(sim.ledger.signalsFootwear).toBe(1n);
    expect(sim.ledger.totalSignals).toBe(1n);
    for (const family of families) {
      expect(counters(sim, family).every(c => c === 0n), family).toBe(true);
    }
    expect(sim.ledger.unitsByDay.isEmpty()).toBe(true);
  });

  it('sin compartir nada, el transcript no depende del importe ni de la fecha', async () => {
    const sim = await withStores();
    // Misma cesta (subcategoría y unidades); otro importe y otro día.
    await purchase(sim, ANA, [RUNNING_SHOES], MONDAY_EVENING);
    const baseline = sim.lastPublic;
    await purchase(sim, BRUNO, [{ ...RUNNING_SHOES, amount: 45000n }], SUNDAY_LATE_UTC + 40n * 3_600_000n);
    const other = sim.lastPublic;
    expect(transcriptShape(other)).toBe(transcriptShape(baseline));

    // Compartiéndolo todo, el transcript tiene más operaciones.
    await purchase(sim, ANA, [RUNNING_SHOES], MONDAY_EVENING, STORE_KEY, EVERYTHING);
    const opCount = (p: typeof baseline) => p.reduce((n, c) => n + (c.publicTranscript as unknown[]).length, 0);
    expect(opCount(sim.lastPublic)).toBeGreaterThan(opCount(baseline));
    expect(opCount(other)).toBe(opCount(baseline));
  });

  it('compartiéndolo todo, cada familia sube exactamente un contador, el que toca', async () => {
    const sim = await withStores();
    // 89,99 + 2 x 2,50 = 94,99: tramo 50-100. Lunes 21:30 en UTC+1.
    await purchase(sim, ANA, [RUNNING_SHOES, line(Subcategory.cafes, { qty: 2n, amount: 500n })], MONDAY_EVENING, STORE_KEY, EVERYTHING);

    expect(raised(sim, 'amount')).toEqual(['tickets50to100']);
    expect(raised(sim, 'weekday')).toEqual(['buysMonday']);
    expect(raised(sim, 'age')).toEqual(['age25to34']);
    expect(raised(sim, 'avg')).toEqual(['avg100to300']);
    for (const family of families) {
      expect(counters(sim, family).reduce((a, b) => a + b, 0n), family).toBe(1n);
    }
    // Los productos se cuentan igual que siempre, por unidades.
    expect(sim.ledger.signalsFootwear).toBe(1n);
    expect(sim.ledger.signalsCafes).toBe(2n);
    expect(sim.ledger.totalSignals).toBe(3n);
    expect(unitsOn(sim, MONDAY_EVENING, Subcategory.footwear)).toBe(1n);
    expect(unitsOn(sim, MONDAY_EVENING, Subcategory.cafes)).toBe(2n);
    expect(sim.ledger.unitsByDay.size()).toBe(2n);
  });

  it.each<[string, Partial<SignalArgs>, Family]>([
    ['solo el importe', { shareAmount: true }, 'amount'],
    ['solo la edad', { ageBand: 6n }, 'age'],
    ['solo el ticket medio', { avgBand: 1n }, 'avg'],
  ])('%s: sube esa familia y ninguna otra', async (_name, share, family) => {
    const sim = await withStores();
    await purchase(sim, ANA, [RUNNING_SHOES], MONDAY_EVENING, STORE_KEY, { ...NOTHING_SHARED, ...share });
    for (const other of families) {
      expect(raised(sim, other), other).toHaveLength(other === family ? 1 : 0);
    }
    expect(sim.ledger.unitsByDay.isEmpty()).toBe(true);
  });

  it('la fecha sube el día de la semana y las unidades de ese día, y nada más', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [RUNNING_SHOES], MONDAY_EVENING, STORE_KEY, DATE_ONLY);
    expect(raised(sim, 'weekday')).toEqual(['buysMonday']);
    expect(unitsOn(sim, MONDAY_EVENING, Subcategory.footwear)).toBe(1n);
    expect(sim.ledger.unitsByDay.size()).toBe(1n);
    for (const other of ['amount', 'age', 'avg'] as const) expect(raised(sim, other)).toEqual([]);
  });

  it('cuenta en el día de la compra aunque la señal se publique días después', async () => {
    const sim = await withStores();
    const monday = await sell(sim, [RUNNING_SHOES], MONDAY_EVENING);
    // Mientras tanto, el jueves se vende y se publica otra compra.
    const THURSDAY = MONDAY_EVENING + 3n * DAY_MS;
    await purchase(sim, BRUNO, [line(Subcategory.cafes)], THURSDAY, STORE_KEY, DATE_ONLY);
    // La señal del lunes llega después de la del jueves.
    await sim.asBuyer(monday, ANA).submitPurchase(DATE_ONLY);

    expect(unitsOn(sim, MONDAY_EVENING, Subcategory.footwear)).toBe(1n);
    expect(unitsOn(sim, THURSDAY, Subcategory.footwear)).toBe(0n);
    expect(unitsOn(sim, THURSDAY, Subcategory.cafes)).toBe(1n);
    expect([sim.ledger.buysMonday, sim.ledger.buysThursday]).toEqual([1n, 1n]);
  });

  it('dos señales del mismo día de compra acumulan en la misma clave', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(Subcategory.cafes, { qty: 2n })], MONDAY_EVENING, STORE_KEY, DATE_ONLY);
    // Mismo día en UTC+1, por la mañana.
    await purchase(sim, BRUNO, [line(Subcategory.cafes, { qty: 3n })], MONDAY_EVENING - 12n * HOUR_MS, STORE_KEY, DATE_ONLY);
    // Una que no comparte la fecha no suma ahí.
    await purchase(sim, BRUNO, [line(Subcategory.cafes, { qty: 4n })], MONDAY_EVENING);

    expect(unitsOn(sim, MONDAY_EVENING, Subcategory.cafes)).toBe(5n);
    expect(sim.ledger.unitsByDay.size()).toBe(1n);
    expect(sim.ledger.buysMonday).toBe(2n);
    expect(sim.ledger.signalsCafes).toBe(9n);
  });

  it('sin compartir la fecha no se toca nada por fecha, aunque el testigo del día mienta', async () => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES], MONDAY_EVENING);
    // El día ni se comprueba ni se usa: un día falso no cambia nada.
    sim.contract.witnesses.getPurchaseDay = ({ privateState }) => [privateState, 123n];
    sim.contract.witnesses.getPurchaseWeek = ({ privateState }) => [privateState, 456n];
    await sim.asBuyer(receipt, ANA).submitPurchase({ shareAmount: true, shareDate: false, ageBand: 1n, avgBand: 1n });

    expect(sim.ledger.unitsByDay.isEmpty()).toBe(true);
    expect(raised(sim, 'weekday')).toEqual([]);
    expect(sim.ledger.signalsFootwear).toBe(1n);
  });

  it('la clave es día * 32 + subcategoría, la misma que dayKey', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(Subcategory.mobile), line(Subcategory.other, { qty: 7n })], MONDAY_EVENING, STORE_KEY, DATE_ONLY);
    const day = purchaseDay(MONDAY_EVENING);
    expect(day).toBe(20_780n); // 23-11-2026
    expect(sim.ledger.unitsByDay.lookup(day * 32n + BigInt(Subcategory.mobile)).read()).toBe(1n);
    expect(sim.ledger.unitsByDay.lookup(day * 32n + BigInt(Subcategory.other)).read()).toBe(7n);
    // Días vecinos: sin claves.
    expect(sim.ledger.unitsByDay.member(dayKey(day + 1n, Subcategory.mobile))).toBe(false);
    expect(sim.ledger.unitsByDay.member(dayKey(day - 1n, Subcategory.mobile))).toBe(false);
  });

  it('el día va en UTC+1: domingo 23:30 UTC es lunes', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [RUNNING_SHOES], SUNDAY_LATE_UTC, STORE_KEY, DATE_ONLY);
    expect(raised(sim, 'weekday')).toEqual(['buysMonday']);
    // Mismo día que el lunes 23 por la noche, no el domingo 22.
    expect(purchaseDay(SUNDAY_LATE_UTC)).toBe(purchaseDay(MONDAY_EVENING));
    expect(unitsOn(sim, MONDAY_EVENING, Subcategory.footwear)).toBe(1n);
  });

  it.each<[string, number, string]>([
    ['jueves 1-1-1970 a la 1:00 (UTC+1)', 0, 'buysThursday'],
    ['domingo a las 23:59', Date.UTC(2026, 10, 22, 22, 59), 'buysSunday'],
    ['lunes a las 0:00', Date.UTC(2026, 10, 22, 23, 0), 'buysMonday'],
    ['sábado a las 13:59', Date.UTC(2026, 10, 28, 12, 59), 'buysSaturday'],
    ['viernes a las 19:59', Date.UTC(2026, 10, 27, 18, 59), 'buysFriday'],
    ['martes a las 20:00', Date.UTC(2026, 10, 24, 19, 0), 'buysTuesday'],
    ['miércoles a las 5:59', Date.UTC(2026, 10, 25, 4, 59), 'buysWednesday'],
  ])('%s', async (_name, when, weekday) => {
    const sim = await withStores();
    await purchase(sim, ANA, [RUNNING_SHOES], BigInt(when), STORE_KEY, DATE_ONLY);
    expect(raised(sim, 'weekday')).toEqual([weekday]);
    expect(unitsOn(sim, BigInt(when), Subcategory.footwear)).toBe(1n);
  });

  it('las líneas inactivas no suman al importe aunque lleven importe', async () => {
    const sim = await withStores();
    const base = makeReceipt(STORE, [line(Subcategory.cafes, { amount: 500n })], MONDAY_EVENING);
    // Relleno con importe: no puede subir el tramo (5,00 sigue siendo <20).
    const receipt = { ...base, lines: base.lines.map((l, i) => (i === 1 ? { ...l, amount: 100000n } : l)) };
    expect(pureCircuits.ticketBucket(receipt)).toBe(1n);
    await sim.asStore(STORE_KEY, receipt).attestReceipt();
    await sim.asBuyer(receipt, ANA).submitPurchase({ ...NOTHING_SHARED, shareAmount: true });
    expect(raised(sim, 'amount')).toEqual(['ticketsUnder20']);
  });

  it.each([
    ['edad', { ageBand: 7n }, /Unknown age band/],
    ['ticket medio', { avgBand: 6n }, /Unknown average band/],
  ] as const)('rechaza un tramo de %s que no existe', async (_name, share, error) => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES]);
    await expect(sim.asBuyer(receipt, ANA).submitPurchase({ ...NOTHING_SHARED, ...share })).rejects.toThrow(error);
    expect(sim.ledger.usedReceipts.size()).toBe(0n);
  });

  it('applyOffer y postReview funcionan con el crédito de una señal que lo comparte todo', async () => {
    const sim = await withStores();
    const receipt = await purchase(sim, ANA, [RUNNING_SHOES], MONDAY_EVENING, STORE_KEY, EVERYTHING);
    const id = await campaign(sim, { subcategory: Subcategory.footwear, store: StoreRule.same });

    await sim.asHolder(receipt, ANA).applyOffer(id);
    await sim.asHolder(receipt, ANA).postReview(STORE, 5n);
    expect(sim.ledger.applications.lookup(id).read()).toBe(1n);
    expect(sim.ledger.storeReviews.lookup(STORE).read()).toBe(1n);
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

  it('no se publica un recibo sin sellar presentando la ruta del sello de otro', async () => {
    const sim = await withStores();
    const sealed = await sell(sim, [RUNNING_SHOES]);
    sim.contract.witnesses.getSealPath = ({ ledger, privateState }) =>
      [privateState, ledger.sealedReceipts.findPathForLeaf(AegisSimulator.receiptCommitment(sealed))!];

    const unsealed = makeReceipt(STORE, [RUNNING_SHOES]);
    await expect(sim.asBuyer(unsealed, ANA).submitPurchase()).rejects.toThrow(/Path is for another receipt/);
    expect(sim.ledger.totalSignals).toBe(0n);
  });

  it.each([
    ['un día', 'getPurchaseDay', 1n, /Wrong day/],
    ['un día', 'getPurchaseDay', -1n, /Wrong day/],
    ['una semana', 'getPurchaseWeek', 1n, /Wrong week/],
    ['una semana', 'getPurchaseWeek', -1n, /Wrong week/],
  ] as const)('no vale declarar %s distinto (%s %s)', async (_name, witness, delta, error) => {
    const sim = await withStores();
    const receipt = await sell(sim, [RUNNING_SHOES], MONDAY_EVENING);
    const honest = sim.contract.witnesses[witness];
    sim.contract.witnesses[witness] = context => {
      const [state, value] = honest(context);
      return [state, value + delta];
    };
    await expect(sim.asBuyer(receipt, ANA).submitPurchase(DATE_ONLY)).rejects.toThrow(error);
    expect(sim.ledger.usedReceipts.size()).toBe(0n);
    expect(sim.ledger.unitsByDay.isEmpty()).toBe(true);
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

  it('carga también la línea base de lo que se comparte además de los productos', async () => {
    const sim = await AegisSimulator.deploy(ADMIN_KEY);
    await sim.asAdmin(ADMIN_KEY).seed({
      ticketsUnder20: 1n, ticketsOver300: 2n, sunday: 3n, saturday: 4n,
      age18to24: 7n, age65plus: 8n, avgUnder20: 9n, avgOver300: 10n,
    });
    const l = sim.ledger;
    expect([l.ticketsUnder20, l.ticketsOver300, l.buysSunday, l.buysSaturday]).toEqual([1n, 2n, 3n, 4n]);
    expect([l.age18to24, l.age65plus, l.avgUnder20, l.avgOver300]).toEqual([7n, 8n, 9n, 10n]);
    expect([l.tickets20to50, l.buysMonday, l.age35to44, l.avg50to100]).toEqual([0n, 0n, 0n, 0n]);
    expect(l.totalSignals).toBe(0n);
    // La fecha no tiene línea base: unitsByDay solo lo llenan señales.
    expect(l.unitsByDay.isEmpty()).toBe(true);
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

describe('submitPurchase: el día de la compra en sus límites', () => {
  /** Transcript completo, con los bytes en hex: dos iguales no se distinguen en la cadena. */
  const fullTranscript = (value: unknown) => JSON.stringify(value, (_k, v) => {
    if (v instanceof Uint8Array) return hex(v);
    if (typeof v === 'bigint') return v.toString();
    return v;
  });

  /** Mismo contrato (misma dirección y tiendas) y mismo recibo, con el nonce fijo. */
  async function sameSale(address: string) {
    const sim = await AegisSimulator.deploy(ADMIN_KEY, address);
    await sim.asAdmin(ADMIN_KEY).registerStore(STORE);
    await sim.registerStore(OTHER_STORE);
    const receipt = makeReceipt(STORE, [RUNNING_SHOES], MONDAY_EVENING, new Uint8Array(32).fill(0x33));
    await sim.asStore(STORE_KEY, receipt).attestReceipt();
    return { sim, receipt };
  }

  it('sin compartir la fecha, el transcript es idéntico aunque el testigo del día mienta', async () => {
    const address = (await AegisSimulator.deploy(ADMIN_KEY)).contractAddress;
    const share: SignalArgs = { shareAmount: true, shareDate: false, ageBand: 3n, avgBand: 2n };

    const honest = await sameSale(address);
    await honest.sim.asBuyer(honest.receipt, ANA).submitPurchase(share);

    const lying = await sameSale(address);
    lying.sim.contract.witnesses.getPurchaseDay = ({ privateState }) => [privateState, 123n];
    lying.sim.contract.witnesses.getPurchaseWeek = ({ privateState }) => [privateState, 2n ** 32n - 1n];
    await lying.sim.asBuyer(lying.receipt, ANA).submitPurchase(share);

    expect(fullTranscript(lying.sim.lastPublic)).toBe(fullTranscript(honest.sim.lastPublic));
  });

  it('dos líneas de la misma subcategoría en una señal suman en una sola clave', async () => {
    const sim = await withStores();
    await purchase(sim, ANA, [line(Subcategory.cafes, { qty: 2n }), line(Subcategory.cafes, { qty: 3n })], MONDAY_EVENING, STORE_KEY, DATE_ONLY);
    expect(unitsOn(sim, MONDAY_EVENING, Subcategory.cafes)).toBe(5n);
    expect(sim.ledger.unitsByDay.size()).toBe(1n);
    expect(sim.ledger.signalsCafes).toBe(5n);
  });

  it('el último día que cabe en Uint<32> da la clave más alta y cabe en la del mapa', async () => {
    const sim = await withStores();
    const lastDay = 2n ** 32n - 1n;
    // Última hora de ese día en UTC+1.
    const timestamp = (lastDay + 1n) * DAY_MS - HOUR_MS - 1n;
    expect(purchaseDay(timestamp)).toBe(lastDay);
    await purchase(sim, ANA, [line(Subcategory.other, { qty: 4n })], timestamp, STORE_KEY, DATE_ONLY);
    const key = dayKey(lastDay, Subcategory.other);
    expect(key).toBe(lastDay * 32n + 24n);
    expect(key < 2n ** 64n).toBe(true);
    expect(sim.ledger.unitsByDay.lookup(key).read()).toBe(4n);
  });

  it('un día que no cabe en Uint<32>: sin compartir la fecha pasa; compartiéndola falla sin enseñar la fecha', async () => {
    const sim = await withStores();
    const timestamp = 2n ** 32n * DAY_MS;
    expect(purchaseDay(timestamp) > 2n ** 32n - 1n).toBe(true);

    await purchase(sim, ANA, [RUNNING_SHOES], timestamp);
    expect(sim.ledger.signalsFootwear).toBe(1n);

    const receipt = await sell(sim, [RUNNING_SHOES], timestamp + 1n);
    const error = await sim.asBuyer(receipt, BRUNO).submitPurchase(DATE_ONLY).then(() => null, (err: unknown) => err as Error);
    expect(error?.message).toMatch(/Wrong day/);
    expect(error?.message).not.toContain(purchaseDay(timestamp).toString());
    expect(error?.message).not.toContain((timestamp + 1n).toString());
    expect(sim.ledger.unitsByDay.isEmpty()).toBe(true);
  });
});
