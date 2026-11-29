// Las transacciones por lotes de /setup (las altas de tienda, de cinco en cinco, y
// las ofertas de muestra con seed en otra), construidas de verdad y aplicadas
// a un ledger en memoria: el mismo código de ledger-v9 con el que el nodo
// valida y ejecuta, sin red. Lo único que no se hace es probar: el proof
// provider de aquí devuelve la transacción tal cual, y el ledger la aplica
// con las pruebas borradas.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUnprovenDeployTx } from '@midnight-ntwrk/midnight-js-contracts';
import { NodeZkConfigProvider } from '@midnight-ntwrk/midnight-js-node-zk-config-provider';
import {
  SerializedContractState, SerializedLedgerParameters, SerializedZswapChainState, type PublicStatesRead,
} from '@midnight-ntwrk/midnight-js-types';
import { sampleSigningKey, type ContractAddress } from '@midnight-ntwrk/compact-runtime';
import {
  LedgerState, Transaction, TransactionContext, WellFormedStrictness, sampleCoinPublicKey, sampleEncryptionPublicKey,
  type PreBinding, type PreProof, type SignatureEnabled, type TransactionResult, type UnprovenTransaction,
} from '@midnightntwrk/ledger-v9';
import { StoreRule, Subcategory, type Ledger } from '../../contract/managed/aegis/contract/index.js';
import { buildCondition, buildReward } from '../../contract/offer.js';
import { toHex } from '../../contract/receipt.js';
import {
  buildRegisterStoresTx, buildSetupDataTx, CompiledAegisContract, decodeAegisState, fitsDismissTime, getAdminKey, getStoreKey,
  getStorePublicKey, MAX_STORES_PER_TX, STORE_IDS, unprovenBatch, unregisteredStores, zkConfigPath,
  type BatchCall, type SeedData, type SetupOffer, type StoreId,
} from './contract.js';
import type { AegisCircuits, AegisProviders } from './providers.js';

const NETWORK_ID = 'undeployed';

// Las claves del backend se crean en el directorio de trabajo: uno temporal.
beforeAll(() => {
  process.chdir(mkdtempSync(path.join(tmpdir(), 'aegis-batch-test-')));
});

// El aviso de un lote que no cabe en el tiempo de validación (ver el último
// describe) no se escribe en la salida de los tests; se comprueba allí.
let warned: ReturnType<typeof vi.spyOn>;
beforeEach(() => { warned = vi.spyOn(console, 'warn').mockImplementation(() => {}); });
afterEach(() => { warned.mockRestore(); });

/** Todo lo que el ledger comprueba sin wallet: ni pago de comisión, ni pruebas, ni firmas. Los límites de tamaño y coste, sí. */
function withoutWallet(): WellFormedStrictness {
  const strictness = new WellFormedStrictness();
  strictness.enforceBalancing = false;
  strictness.verifyNativeProofs = false;
  strictness.verifyContractProofs = false;
  strictness.verifySignatures = false;
  strictness.enforceLimits = true;
  return strictness;
}

/** Lo que devuelve una función buildXxxTx: la transacción en hex (aquí sin probar, ver LocalChain.providers). */
function fromHex(txHex: string | null): UnprovenTransaction {
  expect(txHex).not.toBeNull();
  return Transaction.deserialize<SignatureEnabled, PreProof, PreBinding>(
    'signature', 'pre-proof', 'pre-binding', new Uint8Array(Buffer.from(txHex!, 'hex')),
  );
}

/** Un ledger en memoria con el contrato desplegado, y los providers del backend apuntando a él. */
class LocalChain {
  private ledgerState = LedgerState.blank(NETWORK_ID);
  private contractAddress: ContractAddress | null = null;

  readonly providers = {
    zkConfigProvider: new NodeZkConfigProvider<AegisCircuits>(zkConfigPath),
    walletProvider: {
      supportedEras: ['v9'],
      getCoinPublicKey: () => sampleCoinPublicKey(),
      getEncryptionPublicKey: () => sampleEncryptionPublicKey(),
    },
    publicDataProvider: { queryZSwapAndContractState: async () => this.states() },
    // No prueba: devuelve la transacción sin probar, que es lo que se aplica aquí.
    proofProvider: { supportedEras: ['v9'], proveTx: async (tx: unknown) => tx },
    config: { networkId: NETWORK_ID, ttlSeconds: 3600 },
  } as unknown as AegisProviders;

  static async deployed(): Promise<LocalChain> {
    const chain = new LocalChain();
    const deploy = await createUnprovenDeployTx(chain.providers, {
      compiledContract: CompiledAegisContract,
      signingKey: sampleSigningKey(),
      initialPrivateState: { as: 'admin', secretKey: getAdminKey() },
    });
    chain.contractAddress = deploy.public.contractAddress;
    expect(chain.apply(deploy.private.unprovenTx.deserialize({ v9: Transaction })).type).toBe('success');
    return chain;
  }

  get address(): ContractAddress {
    return this.contractAddress!;
  }

  /** Valida y ejecuta la transacción como lo haría el nodo; si sale bien, el ledger avanza. */
  apply(tx: UnprovenTransaction): TransactionResult {
    // El bloque llega unos segundos después de construirla (el TTL de sus intents sale del reloj).
    const blockTime = new Date(Date.now() + 5_000);
    const seconds = BigInt(Math.floor(blockTime.getTime() / 1000));
    const verified = tx.eraseProofs().wellFormed(this.ledgerState, withoutWallet(), blockTime);
    const context = new TransactionContext(this.ledgerState, {
      secondsSinceEpoch: seconds, secondsSinceEpochErr: 0, parentBlockHash: '00'.repeat(32), lastBlockTime: seconds,
    });
    const [next, result] = this.ledgerState.apply(verified, context);
    if (result.type === 'success') this.ledgerState = next.postBlockUpdate(blockTime);
    return result;
  }

  states(): PublicStatesRead {
    return {
      contractState: SerializedContractState.fromBytes('v9', this.ledgerState.index(this.address)!.serialize()),
      zswapChainState: SerializedZswapChainState.fromBytes('v9', this.ledgerState.zswap.serialize()),
      ledgerParameters: SerializedLedgerParameters.fromBytes('v9', this.ledgerState.parameters.serialize()),
    } as PublicStatesRead;
  }

  state(): Ledger {
    return decodeAegisState(this.states().contractState);
  }

  unproven(calls: readonly BatchCall[]): Promise<UnprovenTransaction> {
    return unprovenBatch(this.providers, this.address, this.states(), calls);
  }
}

const admin = () => ({ as: 'admin' as const, secretKey: getAdminKey() });
const register = (store: StoreId): BatchCall => ({ circuitId: 'registerStore', actingAs: admin(), args: [getStorePublicKey(store)] });
const SEED_ARGS = new Array(54).fill(1n) as Extract<BatchCall, { circuitId: 'seed' }>['args'];
const seed = (args: typeof SEED_ARGS): BatchCall => ({ circuitId: 'seed', actingAs: admin(), args });
const campaign = (store: StoreId, discount: bigint): BatchCall => ({
  circuitId: 'createCampaign',
  actingAs: { as: 'store', secretKey: getStoreKey(store), receipt: null },
  args: [buildCondition(), buildReward(), discount, 0n],
});

/** Los segmentos de una transacción, de menor a mayor: el orden en que el ledger ejecuta sus llamadas. */
/** Lo que devuelve buildRegisterStoresTx, solo la transacción. */
const registerTx = async (...args: Parameters<typeof buildRegisterStoresTx>) => (await buildRegisterStoresTx(...args))?.tx ?? null;

const segments = (tx: UnprovenTransaction) => [...(tx.intents?.keys() ?? [])].sort((a, b) => a - b);

const SEED_FIELDS = [
  'mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming',
  'shoes', 'tops', 'bottoms', 'accessories', 'outerwear',
  'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops',
  'equipment', 'clothing', 'footwear', 'supplements',
  'furniture', 'appliances', 'decor', 'tools', 'other',
  'ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300',
  'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
  'age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus',
  'avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300',
] as const;
const SEED = Object.fromEntries(SEED_FIELDS.map((field, i) => [field, 100 + i])) as SeedData;

// Las seis de muestra de /setup (frontend/src/sampleOffers.ts): dos de b y una de cada una de las demás.
const OFFERS: SetupOffer[] = [
  { store: 'b', condition: buildCondition({ store: StoreRule.other }), reward: buildReward(), discount: 10n, expiry: 0n },
  {
    store: 'b', condition: buildCondition({ subcategory: Subcategory.furniture, store: StoreRule.other }),
    reward: buildReward({ subcategory: Subcategory.decor }), discount: 15n, expiry: 0n,
  },
  { store: 'e', condition: buildCondition({ subcategory: Subcategory.tops }), reward: buildReward(), discount: 20n, expiry: 0n },
  { store: 'd', condition: buildCondition({ purchasedAfter: 1_700_000_000_000n }), reward: buildReward(), discount: 15n, expiry: 0n },
  { store: 'c', condition: buildCondition({ subcategory: Subcategory.footwear }), reward: buildReward(), discount: 12n, expiry: 0n },
  { store: 'a', condition: buildCondition({ minAmount: 5000n, store: StoreRule.same }), reward: buildReward(), discount: 5n, expiry: 0n },
];

/** Las tiendas que da de alta cada transacción, hasta que no falta ninguna; aplica cada una y comprueba que cabe. */
async function registerAll(chain: LocalChain, seedData: SeedData | null, offers: readonly SetupOffer[]): Promise<number[]> {
  const perTx: number[] = [];
  for (;;) {
    const states = chain.states();
    const built = await buildRegisterStoresTx(chain.providers, chain.address, seedData, offers);
    if (!built) return perTx;
    const tx = fromHex(built.tx);
    expect(fitsDismissTime(tx, states)).toBe(true);
    expect(chain.apply(tx).type).toBe('success');
    perTx.push(built.stores);
  }
}

describe('alta de las tiendas de demo, de cinco en cinco', () => {
  it('registra las cinco primeras con una transacción que el ledger acepta', async () => {
    const chain = await LocalChain.deployed();
    expect(unregisteredStores(chain.state())).toEqual([...STORE_IDS]);

    const built = await buildRegisterStoresTx(chain.providers, chain.address);
    expect(built?.stores).toBe(MAX_STORES_PER_TX);
    const tx = fromHex(built!.tx);
    expect(segments(tx)).toEqual([1, 2, 3, 4, 5]);
    expect(chain.apply(tx).type).toBe('success');

    const l = chain.state();
    expect(unregisteredStores(l)).toEqual(STORE_IDS.slice(MAX_STORES_PER_TX));
    // registerStore también estrena los contadores de reseñas de cada tienda.
    for (const id of STORE_IDS.slice(0, MAX_STORES_PER_TX)) expect(l.storeReviews.member(getStorePublicKey(id))).toBe(true);
  });

  it('con los contadores de partida en la misma transacción: cinco altas y seed, que va el último', async () => {
    const chain = await LocalChain.deployed();
    const tx = fromHex(await registerTx(chain.providers, chain.address, SEED));
    expect(segments(tx)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(chain.apply(tx).type).toBe('success');

    const l = chain.state();
    expect(unregisteredStores(l)).toEqual(STORE_IDS.slice(MAX_STORES_PER_TX));
    expect(l.isSeeded).toBe(1n);
    expect(l.signalsMobile).toBe(100n);
    expect(l.avgOver300).toBe(147n);
  });

  it('con los contadores ya cargados no se repite seed, y sin tiendas que dar de alta no hay transacción', async () => {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven([register('a'), seed(SEED_ARGS)])).type).toBe('success');

    const tx = fromHex(await registerTx(chain.providers, chain.address, SEED));
    // Cinco de las altas que faltan, sin seed: repetirlo duplicaría los contadores.
    expect(segments(tx)).toEqual([1, 2, 3, 4, 5]);
    expect(chain.apply(tx).type).toBe('success');
    expect(chain.state().isSeeded).toBe(1n);

    expect(chain.apply(await chain.unproven(STORE_IDS.slice(6).map(register))).type).toBe('success');
    // Todas dadas de alta: aunque llegue seed, aquí no se manda solo (lo carga /build-tx/setup-data).
    expect(await registerTx(chain.providers, chain.address, SEED)).toBeNull();
  });

  it('retoma un alta a medias: solo las que faltan, y nada si ya están todas', async () => {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven([register('a'), register('c')])).type).toBe('success');
    expect(unregisteredStores(chain.state())).toEqual(STORE_IDS.filter((id) => id !== 'a' && id !== 'c'));

    const tx = fromHex(await registerTx(chain.providers, chain.address));
    expect(segments(tx)).toEqual([1, 2, 3, 4, 5]);
    expect(chain.apply(tx).type).toBe('success');
    expect(unregisteredStores(chain.state())).toEqual(STORE_IDS.slice(7));

    expect(chain.apply(await chain.unproven(STORE_IDS.slice(7).map(register))).type).toBe('success');
    expect(await registerTx(chain.providers, chain.address)).toBeNull();
  });

  it('con el contrato ya cargado, las altas llevan detrás solo las ofertas que hacen falta para caber', async () => {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven([...STORE_IDS.slice(0, 5).map(register), seed(SEED_ARGS)])).type).toBe('success');
    const states = chain.states();
    // Ofertas de las tiendas que se dan de alta en el mismo lote.
    const offers: SetupOffer[] = STORE_IDS.slice(5).map((store, i) => ({
      store, condition: buildCondition({ subcategory: Subcategory.tops, purchasedAfter: 1_790_000_000_000n }),
      reward: buildReward({ subcategory: Subcategory.outerwear }), discount: BigInt(10 + i), expiry: 1_800_000_000_000n,
    }));

    const built = await buildRegisterStoresTx(chain.providers, chain.address, SEED, offers);
    expect(built?.offers).toBe(2);
    const tx = fromHex(built!.tx);
    // Cinco altas y las dos primeras ofertas, sin seed.
    expect(segments(tx)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(fitsDismissTime(tx, states)).toBe(true);
    expect(warned).not.toHaveBeenCalled();
    expect(chain.apply(tx).type).toBe('success');

    const l = chain.state();
    expect(unregisteredStores(l)).toEqual(STORE_IDS.slice(10));
    expect(l.campaignCount).toBe(2n);
    expect(toHex(l.campaigns.lookup(0n).store)).toBe(toHex(getStorePublicKey('f')));
    expect(toHex(l.campaigns.lookup(1n).store)).toBe(toHex(getStorePublicKey('g')));
    expect(l.signalsMobile).toBe(1n);
  });

  it('se salta las ofertas de las tiendas que se dan de alta en otra transacción', async () => {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven([...STORE_IDS.slice(0, 5).map(register), seed(SEED_ARGS)])).type).toBe('success');
    // La q y la p se quedan para otra transacción: sus ofertas aún no pueden ir.
    const offers: SetupOffer[] = (['q', 'p', 'a', 'f'] as const).map((store, i) => ({
      store, condition: buildCondition({ subcategory: Subcategory.restaurant }),
      reward: buildReward({ subcategory: Subcategory.cafes }), discount: BigInt(10 + i), expiry: 1_800_000_000_000n,
    }));

    const built = await buildRegisterStoresTx(chain.providers, chain.address, SEED, offers);
    expect(built?.offers).toBe(2);
    expect(chain.apply(fromHex(built!.tx)).type).toBe('success');
    const l = chain.state();
    expect(toHex(l.campaigns.lookup(0n).store)).toBe(toHex(getStorePublicKey('a')));
    expect(toHex(l.campaigns.lookup(1n).store)).toBe(toHex(getStorePublicKey('f')));
  });

  it('las diecisiete, repitiendo la petición: cinco, cinco, cinco y dos, y cada transacción cabe', async () => {
    const chain = await LocalChain.deployed();
    // Como /setup: los contadores con la primera y, en las demás, las ofertas que hagan falta.
    const offers: SetupOffer[] = STORE_IDS.map((store, i) => ({
      store, condition: buildCondition({ subcategory: Subcategory.groceries, minAmount: 1000n }),
      reward: buildReward({ subcategory: Subcategory.localshops }), discount: BigInt(5 + i), expiry: 1_800_000_000_000n,
    }));
    expect(await registerAll(chain, SEED, offers)).toEqual([5, 5, 5, 2]);
    expect(unregisteredStores(chain.state())).toEqual([]);
    expect(chain.state().isSeeded).toBe(1n);
    expect(warned).not.toHaveBeenCalled();
  });

  it('si ya caben, las altas no llevan ninguna oferta', async () => {
    const chain = await LocalChain.deployed();
    const built = await buildRegisterStoresTx(chain.providers, chain.address, SEED, OFFERS);
    expect(built?.offers).toBe(0);
    expect(segments(fromHex(built!.tx))).toHaveLength(MAX_STORES_PER_TX + 1);
  });
});

describe('datos de partida en una sola transacción', () => {
  /** Contrato desplegado con las diecisiete tiendas ya dadas de alta. */
  async function withStores(): Promise<LocalChain> {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven(STORE_IDS.map(register))).type).toBe('success');
    return chain;
  }

  it('publica las seis ofertas, cada una con su tienda y en su orden, y carga los contadores', async () => {
    const chain = await withStores();
    const tx = fromHex(await buildSetupDataTx(chain.providers, chain.address, SEED, OFFERS));
    // Seis ofertas y seed: siete llamadas, una firma.
    expect(segments(tx)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(chain.apply(tx).type).toBe('success');

    const l = chain.state();
    expect(l.campaignCount).toBe(6n);
    OFFERS.forEach((offer, i) => {
      const published = l.campaigns.lookup(BigInt(i));
      expect(toHex(published.store)).toBe(toHex(getStorePublicKey(offer.store)));
      expect(published.condition).toEqual(offer.condition);
      expect(published.reward).toEqual(offer.reward);
      expect(published.discount).toBe(offer.discount);
      expect(l.applications.lookup(BigInt(i)).read()).toBe(0n);
    });
    // seed entero, también su parte falible: el último contador que toca es isSeeded.
    expect(l.isSeeded).toBe(1n);
    expect(l.signalsMobile).toBe(100n);
    expect(l.signalsTools).toBe(123n);
    expect(l.avgOver300).toBe(147n);
    expect(l.signalsElectronics).toBe(100n + 101n + 102n + 103n + 104n + 105n);
  });

  it('retoma una carga a medias: con los contadores ya puestos, solo las ofertas que faltan', async () => {
    const chain = await withStores();
    expect(chain.apply(fromHex(await buildSetupDataTx(chain.providers, chain.address, SEED, OFFERS.slice(0, 2)))).type).toBe('success');
    expect(chain.state().isSeeded).toBe(1n);

    const tx = fromHex(await buildSetupDataTx(chain.providers, chain.address, SEED, OFFERS.slice(2)));
    // Cuatro ofertas y ningún seed: repetirlo duplicaría los contadores.
    expect(segments(tx)).toEqual([1, 2, 3, 4]);
    expect(chain.apply(tx).type).toBe('success');

    const l = chain.state();
    expect(l.campaignCount).toBe(6n);
    expect(l.isSeeded).toBe(1n);
    expect(l.signalsMobile).toBe(100n);
  });

  it('sin ofertas que publicar carga solo los contadores, y sin nada que hacer no hay transacción', async () => {
    const chain = await withStores();
    expect(chain.apply(fromHex(await buildSetupDataTx(chain.providers, chain.address, SEED, []))).type).toBe('success');
    expect(chain.state().isSeeded).toBe(1n);
    expect(await buildSetupDataTx(chain.providers, chain.address, SEED, [])).toBeNull();
  });

  it('una oferta de una tienda sin dar de alta no se llega a construir', async () => {
    const chain = await LocalChain.deployed();
    await expect(buildSetupDataTx(chain.providers, chain.address, SEED, OFFERS.slice(0, 1))).rejects.toThrow();
  });
});

// Por qué el lote numera los segmentos en su orden, en vez de fusionar las
// transacciones de cada llamada como salen de midnight-js (segmentos al azar).
describe('orden de las llamadas de un lote', () => {
  it('el ledger las ejecuta por segmento: con las ofertas en otro orden, rechaza la transacción', async () => {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven([register('a'), register('b')])).type).toBe('success');

    const tx = await chain.unproven([campaign('a', 10n), campaign('b', 20n)]);
    const [first, second] = segments(tx).map((segment) => tx.intents!.get(segment)!);
    const swapped = Transaction.fromParts(NETWORK_ID);
    swapped.intents = new Map([[1, second!], [2, first!]]);
    // La segunda oferta se construyó leyendo campaignCount = 1, y aquí se ejecuta la primera.
    expect(chain.apply(swapped).type).toBe('failure');
    expect(chain.state().campaignCount).toBe(0n);

    expect(chain.apply(tx).type).toBe('success');
    expect(chain.state().campaigns.lookup(1n).discount).toBe(20n);
  });

  it('seed tiene parte falible: delante de una oferta no se admite, y se avisa antes de probar', async () => {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven([register('a')])).type).toBe('success');

    await expect(chain.unproven([seed(SEED_ARGS), campaign('a', 10n)])).rejects.toThrow('Batch order not allowed');
    expect(chain.apply(await chain.unproven([campaign('a', 10n), seed(SEED_ARGS)])).type).toBe('success');
  });

  it('un lote vacío no es una transacción', async () => {
    const chain = await LocalChain.deployed();
    await expect(chain.unproven([])).rejects.toThrow('Empty batch');
  });
});

// El nodo da a cada transacción un tiempo de validación según su tamaño y
// rechaza la que se pasa ("Custom error: 231"). Aquí lo calcula el ledger con
// sus parámetros de partida, antes de que la wallet añada el pago de la
// comisión (que suma margen): lo que cabe aquí, cabe pagado.
describe('tiempo de validación que el nodo permite a un lote', () => {
  it('una sola alta cabe, pero ni dos juntas y solas: por eso seed va con ellas', async () => {
    const chain = await LocalChain.deployed();
    const states = chain.states();
    expect(fitsDismissTime(await chain.unproven([register('a')]), states)).toBe(true);

    expect(fitsDismissTime(fromHex(await registerTx(chain.providers, chain.address, SEED)), states)).toBe(true);
    expect(warned).not.toHaveBeenCalled();

    // Sin seed ni ofertas se construye igual, pero se avisa en el log.
    expect(fitsDismissTime(fromHex(await registerTx(chain.providers, chain.address)), states)).toBe(false);
    expect(warned).toHaveBeenCalledOnce();
    expect(warned.mock.calls[0]![0]).toContain('Custom error: 231');
  });

  it('las ofertas de muestra caben, con seed y sin él', async () => {
    const chain = await LocalChain.deployed();
    expect(chain.apply(await chain.unproven(STORE_IDS.map(register))).type).toBe('success');
    const states = chain.states();
    const withSeed = fromHex(await buildSetupDataTx(chain.providers, chain.address, SEED, OFFERS));
    expect(segments(withSeed)).toHaveLength(7);
    expect(fitsDismissTime(withSeed, states)).toBe(true);
    expect(fitsDismissTime(await chain.unproven(OFFERS.map((offer, i) => campaign(offer.store, BigInt(10 + i)))), states)).toBe(true);
    expect(warned).not.toHaveBeenCalled();
  });
});
