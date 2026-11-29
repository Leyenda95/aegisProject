import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes, randomUUID } from 'node:crypto';
import {
  createUnprovenCallTx, createUnprovenCallTxFromInitialStates, createUnprovenDeployTx,
  type Ledger9CallOptionsWithPrivateState, type Ledger9CallTxOptionsWithPrivateStateId,
} from '@midnight-ntwrk/midnight-js-contracts';
import { CompiledContract, type Contract as CompactContract } from '@midnight-ntwrk/compact-js';
import { ChargedState, CompactTypeUnsignedInteger, ContractState, sampleSigningKey, type StateValue } from '@midnight-ntwrk/compact-runtime';
import type { ContractAddress, SigningKey } from '@midnight-ntwrk/compact-runtime';
import { LedgerTransaction, SerializedContractState, type PublicStatesRead } from '@midnight-ntwrk/midnight-js-types';
import { isValidSigningKey } from '@midnight-ntwrk/midnight-js-utils';
import { ContractCall, LedgerParameters, Transaction, type UnprovenIntent, type UnprovenTransaction } from '@midnightntwrk/ledger-v9';
import {
  Contract, ledger, pureCircuits,
  type Condition, type Ledger, type Receipt, type Reward,
} from '../../contract/managed/aegis/contract/index.js';
import { campaignToJSON, type CampaignJSON } from '../../contract/offer.js';
import { buildReceipt, toHex, type ReceiptLineInput } from '../../contract/receipt.js';
import { submitPurchaseArgs, type SignalArgs } from '../../contract/signal.js';
import { holderState, witnesses, type AegisPrivateState } from '../../contract/witnesses.js';
import type { AegisProviders } from './providers.js';
import { SharedReadCache } from './readCache.js';
import { intFromEnv } from './requestLimits.js';

const NETWORK = process.env['MIDNIGHT_NETWORK'] ?? 'local';

/**
 * Con MOCK_CHAIN=true, buildRegisterStoreTx/buildAttestReceiptTx no tocan
 * la red de Midnight en absoluto (ni prueban ni construyen nada), sirve
 * para seguir probando el flujo/UI de tienda sin depender del proof
 * server. areStoresRegistered/readStores también responden en local en ese
 * modo, con las altas en memoria, se resetean al reiniciar el backend.
 */
const MOCK_CHAIN = process.env['MOCK_CHAIN'] === 'true';
const mockRegistered = new Set<StoreId>();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const zkConfigPath = path.resolve(__dirname, '../../contract/managed/aegis');

type AegisContract = Contract<AegisPrivateState>;

// El contrato compilado (compactc 0.36, runtime 0.21) con sus testigos, como
// lo espera midnight-js para un contrato ledger 9: envuelto en
// CompiledContract, nunca la instancia `new Contract(...)` a secas. Las
// claves y el zkir los sirve el zkConfigProvider (ver providers.ts).
export const CompiledAegisContract = CompiledContract.make<AegisContract>('aegis', Contract).pipe(
  CompiledContract.withWitnesses(witnesses),
  CompiledContract.withCompiledFileAssets(zkConfigPath),
);

/** Estado público del contrato, tipado, a partir de lo que devuelve el indexer. */
export function decodeAegisState(contractState: SerializedContractState): Ledger {
  return ledger(contractState.deserialize({ v9: ContractState }).data);
}

/**
 * Recuentos públicos del estado que no son contadores: señales publicadas
 * (un anulador por recibo publicado), recibos sellados, tiendas registradas
 * y cupones emitidos y canjeados. Los da el ledger compilado (size() y
 * firstFree()), sin tocar el contrato.
 */
export type LedgerCounts = {
  published: string;
  sealed: string;
  stores: string;
  couponsIssued: string;
  couponsRedeemed: string;
};

export function ledgerCounts(
  l: Pick<Ledger, 'usedReceipts' | 'sealedReceipts' | 'registeredStores' | 'coupons' | 'redeemedCoupons'>,
): LedgerCounts {
  return {
    published: l.usedReceipts.size().toString(),
    sealed: l.sealedReceipts.firstFree().toString(),
    stores: l.registeredStores.firstFree().toString(),
    couponsIssued: l.coupons.size().toString(),
    couponsRedeemed: l.redeemedCoupons.size().toString(),
  };
}

const UINT64 = new CompactTypeUnsignedInteger(2n ** 64n - 1n, 8);

/**
 * Sitio de unitsByDay dentro del estado del contrato: el mismo camino
 * (asArray()[4].asArray()[14]) que usan los accesores que genera el
 * compilador en managed/aegis/contract/index.js. Esos accesores no dejan
 * recorrer un Map de Counter (solo member y lookup), así que las claves se
 * sacan del mapa en crudo. Si al recompilar cambia el orden de los campos,
 * unitsByDayEntries lo detecta comparando con el accesor y falla.
 */
const UNITS_BY_DAY_PATH = [4, 14] as const;

// true en cuanto el camino se ha comprobado contra el accesor con un mapa no
// vacío. El orden de los campos es del contrato compilado, no de cada estado,
// así que basta con comprobarlo una vez. Y conviene: ledger(data) crea por
// dentro objetos de WebAssembly (el QueryContext, el modelo de costes, uno
// más por cada consulta) que quedan en un cierre del código generado, sin
// forma de liberarlos desde aquí.
let unitsByDayLayoutChecked = false;

/**
 * Todas las entradas de unitsByDay (clave día * 32 + subcategoría, y
 * unidades) de un estado del contrato. Lee el mapa entero: crece una entrada
 * por día y subcategoría con compras fechadas, unas 9.000 por año como mucho
 * con las 25 subcategorías. history.ts lo lee tras cada transacción con
 * señales con fecha y se queda con lo que sumó (ver datedDelta en series.ts).
 */
export function unitsByDayEntries(data: ChargedState): [bigint, bigint][] {
  // Los objetos de WebAssembly que se crean aquí se liberan al acabar (ver
  // readCounters en history.ts).
  const toFree: unknown[] = [];
  const keep = <T>(o: T): T => { toFree.push(o); return o; };
  try {
    const root = keep(data.state);
    const top = root.asArray();
    top?.forEach(keep);
    const group = top?.[UNITS_BY_DAY_PATH[0]]?.asArray();
    group?.forEach(keep);
    const map = group?.[UNITS_BY_DAY_PATH[1]]?.asMap();
    if (!map) throw new Error('unitsByDay not found in the contract state');
    keep(map);
    const entries = map.keys().map((key): [bigint, bigint] => {
      const value = keep(map.get(key)!);
      return [UINT64.fromValue([...key.value]), UINT64.fromValue([...value.asCell().value])];
    });
    if (!unitsByDayLayoutChecked) {
      const l = ledger(data);
      const first = entries[0];
      if (BigInt(entries.length) !== l.unitsByDay.size() || (first && l.unitsByDay.lookup(first[0]).read() !== first[1])) {
        throw new Error('unitsByDay does not match the compiled contract layout');
      }
      // Con el mapa vacío la comprobación dice poco: se repite hasta tener entradas.
      if (first) unitsByDayLayoutChecked = true;
    }
    return entries;
  } finally {
    for (const o of toFree) (o as { free?: () => void }).free?.();
  }
}

async function readLedger(providers: AegisProviders, contractAddress: ContractAddress): Promise<Ledger | null> {
  const read = await providers.publicDataProvider.queryContractState(contractAddress);
  return read ? decodeAegisState(read.contractState) : null;
}

// Cuánto vale el ledger leído para GET /stores, /campaigns y
// /store-registered (ver readLedgerShared). Corto: la caché se olvida además
// en cuanto history.ts ve una transacción nueva del contrato, así que esto
// solo cubre lo que tarda en llegar ese aviso. LEDGER_CACHE_MS=0 la apaga
// (las lecturas a la vez se siguen compartiendo).
const LEDGER_CACHE_MS = intFromEnv('LEDGER_CACHE_MS', 3_000);
const ledgerCache = new SharedReadCache<ContractAddress, Ledger | null>(LEDGER_CACHE_MS);

/**
 * El ledger para las lecturas de la web que no prueban nada (tiendas,
 * ofertas, registro): sale de la caché corta, y varias peticiones a la vez
 * comparten una sola consulta. Con `fresh` se vuelve a leer del indexer.
 */
function readLedgerShared(
  providers: AegisProviders, contractAddress: ContractAddress, fresh = false,
): Promise<Ledger | null> {
  return ledgerCache.get(contractAddress, () => readLedger(providers, contractAddress), { fresh });
}

/** Olvida el ledger guardado para /stores, /campaigns y /store-registered: hay una transacción nueva del contrato. */
export function invalidateLedgerCache(): void {
  ledgerCache.invalidate();
}

/**
 * Claves operativas del backend (admin del registro de tiendas, y las
 * tiendas de demo). Se generan una vez y se guardan en disco para que sean
 * estables entre reinicios, nunca se commitean (ver .gitignore).
 */
function loadOrCreate(fileName: string, create: () => string): string {
  if (existsSync(fileName)) return readFileSync(fileName, 'utf8').trim();
  const value = create();
  writeFileSync(fileName, value);
  return value;
}

function loadOrCreateKey(fileName: string): Uint8Array {
  return new Uint8Array(Buffer.from(loadOrCreate(fileName, () => randomBytes(32).toString('hex')), 'hex'));
}

export function getAdminKey(): Uint8Array {
  return loadOrCreateKey(`.admin-key-${NETWORK}`);
}

/**
 * Las tiendas de demo que gestiona el backend, diecisiete comercios de barrio:
 * `a` es la de la caja (Galerías Robles) y las demás publican ofertas para
 * llegar a clientes nuevos (los nombres los pone la web).
 */
export const STORE_IDS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q'] as const;
export type StoreId = (typeof STORE_IDS)[number];

export function isStoreId(value: unknown): value is StoreId {
  return (STORE_IDS as readonly unknown[]).includes(value);
}

/**
 * Las tiendas con las que cualquier visitante de la demo publica ofertas
 * (las de las herramientas de tienda). Las demás solo las publica /setup,
 * con el token de configuración.
 */
export const OPEN_STORE_IDS: readonly StoreId[] = ['a', 'b'];

// La tienda `a` conserva el fichero de cuando solo había una.
const STORE_KEY_FILES: Record<StoreId, string> = {
  a: `.store-key-${NETWORK}`,
  b: `.store-key-b-${NETWORK}`,
  c: `.store-key-c-${NETWORK}`,
  d: `.store-key-d-${NETWORK}`,
  e: `.store-key-e-${NETWORK}`,
  f: `.store-key-f-${NETWORK}`,
  g: `.store-key-g-${NETWORK}`,
  h: `.store-key-h-${NETWORK}`,
  i: `.store-key-i-${NETWORK}`,
  j: `.store-key-j-${NETWORK}`,
  k: `.store-key-k-${NETWORK}`,
  l: `.store-key-l-${NETWORK}`,
  m: `.store-key-m-${NETWORK}`,
  n: `.store-key-n-${NETWORK}`,
  o: `.store-key-o-${NETWORK}`,
  p: `.store-key-p-${NETWORK}`,
  q: `.store-key-q-${NETWORK}`,
};

export function getStoreKey(id: StoreId): Uint8Array {
  return loadOrCreateKey(STORE_KEY_FILES[id]);
}

const storePublicKeys = new Map<StoreId, Uint8Array>();

/** Clave pública de una tienda de demo: con ella figura en el árbol, en sus recibos y en sus campañas. */
export function getStorePublicKey(id: StoreId): Uint8Array {
  let pk = storePublicKeys.get(id);
  if (!pk) {
    pk = pureCircuits.storePublicKey(getStoreKey(id));
    storePublicKeys.set(id, pk);
  }
  return pk;
}

/**
 * Clave de mantenimiento del contrato que se despliegue (la autoridad que
 * puede cambiar sus claves verificadoras). Se guarda como las demás: con una
 * clave de usar y tirar el contrato desplegado no se podría actualizar nunca.
 */
function getMaintenanceKey(): SigningKey {
  const fileName = `.maintenance-key-${NETWORK}`;
  const key: unknown = JSON.parse(loadOrCreate(fileName, () => JSON.stringify(sampleSigningKey())));
  if (!isValidSigningKey(key)) throw new Error(`${fileName} does not hold a signing key`);
  return key;
}

/**
 * Recibo nuevo de una tienda de demo, con timestamp y nonce frescos: el
 * backend hace de "caja" en esta demo. Lleva la clave pública de la tienda,
 * que es lo que attestReceipt exige a quien lo sella.
 */
export function newReceipt(store: StoreId, lines: readonly ReceiptLineInput[]): Receipt {
  return buildReceipt(getStorePublicKey(store), lines, BigInt(Date.now()), new Uint8Array(randomBytes(32)));
}

export type AegisState = {
  signalsElectronics: bigint; signalsFashion: bigint; signalsFood: bigint;
  signalsSports: bigint; signalsHome: bigint; signalsOther: bigint;
  signalsMobile: bigint; signalsTablet: bigint; signalsComputer: bigint;
  signalsCamera: bigint; signalsAudio: bigint; signalsGaming: bigint;
  signalsShoes: bigint; signalsTops: bigint; signalsBottoms: bigint;
  signalsAccessories: bigint; signalsOuterwear: bigint;
  signalsGroceries: bigint; signalsRestaurant: bigint; signalsCafes: bigint; signalsFastfood: bigint; signalsLocalshops: bigint;
  signalsEquipment: bigint; signalsClothing: bigint; signalsFootwear: bigint; signalsSupplements: bigint;
  signalsFurniture: bigint; signalsAppliances: bigint; signalsDecor: bigint; signalsTools: bigint;
  totalSignals: bigint;
  campaignCount: bigint;
  isSeeded: bigint;
} & SharedCounters<bigint>;

/**
 * Lo que el cliente elige compartir además de los productos, con el nombre
 * de cada contador en el contrato. Cada señal suma como mucho uno en cada
 * familia. Importe y día salen del recibo sellado (demostrados); la edad
 * la declara el cliente y el ticket medio lo calcula su móvil con sus
 * recibos, y ninguno de los dos se demuestra.
 */
export type SharedCounters<T> = {
  ticketsUnder20: T; tickets20to50: T; tickets50to100: T; tickets100to300: T; ticketsOver300: T;
  buysSunday: T; buysMonday: T; buysTuesday: T; buysWednesday: T; buysThursday: T; buysFriday: T; buysSaturday: T;
  age18to24: T; age25to34: T; age35to44: T; age45to54: T; age55to64: T; age65plus: T;
  avgUnder20: T; avg20to50: T; avg50to100: T; avg100to300: T; avgOver300: T;
};

export async function readState(
  providers: AegisProviders,
  contractAddress: ContractAddress,
): Promise<AegisState> {
  const l = await readLedger(providers, contractAddress);
  if (!l) throw new Error('Contract state not found');
  return l;
}

function txToHex(tx: { serialize(): Uint8Array }): string {
  return Buffer.from(tx.serialize()).toString('hex');
}

type CircuitId = CompactContract.ProvableCircuitId<AegisContract>;
type CircuitArgs<K extends CircuitId> = CompactContract.CircuitParameters<AegisContract, K>;

/**
 * Ejecuta un circuito con el estado privado de quien actúa y devuelve la
 * transacción probada (en hex), sin pagarla ni enviarla: eso lo hace la
 * wallet conectada en el navegador o el patrocinio (ver sponsor.ts).
 *
 * El estado privado (claves, recibo, secreto del cliente) se guarda bajo un
 * id propio de esta llamada y se borra al terminar: así dos peticiones a la
 * vez no se pisan el papel, y nada de eso queda en memoria después.
 */
async function proveCall<K extends CircuitId>(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  circuitId: K,
  actingAs: AegisPrivateState,
  ...args: CircuitArgs<K>
): Promise<string> {
  const privateStates = providers.privateStateProvider.forContract(contractAddress);
  const privateStateId = `call-${randomUUID()}`;
  await privateStates.set(privateStateId, actingAs);
  try {
    // midnight-js solo admite `args` en los circuitos que tienen argumentos, y
    // lo decide por el circuito concreto; con uno genérico (K) TypeScript no
    // puede comprobarlo, de ahí el cast. CircuitArgs<K> ya obliga a quien
    // llama a pasar los de ese circuito.
    const options = {
      compiledContract: CompiledAegisContract,
      contractAddress,
      circuitId,
      privateStateId,
      ...(args.length > 0 ? { args } : {}),
    } as unknown as Ledger9CallTxOptionsWithPrivateStateId<AegisContract, K>;
    const call = await createUnprovenCallTx(providers, options);
    return txToHex(await providers.proofProvider.proveTx(call.private.unprovenTx));
  } finally {
    await privateStates.remove(privateStateId);
  }
}

/** Una llamada de un lote: el circuito, con qué papel se prueba y sus argumentos. */
export type BatchCall = {
  [K in CircuitId]: { circuitId: K; actingAs: AegisPrivateState; args: CircuitArgs<K> };
}[CircuitId];

/** El estado público sobre el que se construye un lote: contrato, zswap y parámetros del ledger de un mismo bloque. */
async function readPublicStates(providers: AegisProviders, contractAddress: ContractAddress): Promise<PublicStatesRead> {
  const states = await providers.publicDataProvider.queryZSwapAndContractState(contractAddress);
  if (!states) throw new Error('Contract state not found');
  return states;
}

/** El mismo estado del contrato con los datos que deja una llamada, para construir sobre ellos la siguiente del lote. */
function withContractData(contractState: SerializedContractState, data: StateValue): SerializedContractState {
  const next = contractState.deserialize({ v9: ContractState });
  try {
    next.data = new ChargedState(data);
    return SerializedContractState.fromBytes('v9', next.serialize());
  } finally {
    // Vive en WebAssembly: se libera a mano (ver readCounters en history.ts).
    (next as { free?: () => void }).free?.();
  }
}

/** La única llamada al contrato de una transacción recién construida, que no debe mover monedas. */
function onlyIntent(tx: UnprovenTransaction): UnprovenIntent {
  const intents = [...(tx.intents?.values() ?? [])];
  if (intents.length !== 1 || tx.guaranteedOffer || tx.fallibleOffer?.size) {
    throw new Error('A batched call must be a single contract call that moves no coins');
  }
  return intents[0]!;
}

/**
 * El ledger ejecuta primero la parte garantizada de todas las llamadas, en
 * orden, y después las partes falibles. Por eso no admite una llamada con
 * parte garantizada detrás de otra con parte falible ("causality
 * violation"): se comprueba aquí, antes de gastar las pruebas. De las
 * llamadas de la demo solo `seed` es tan larga que se parte en dos.
 */
function assertBatchOrder(intents: readonly UnprovenIntent[]): void {
  let fallibleSeen = false;
  for (const intent of intents) {
    for (const action of intent.actions) {
      if (!(action instanceof ContractCall)) continue;
      if (fallibleSeen && action.guaranteedTranscript) {
        throw new Error('Batch order not allowed: a call with a fallible part must go after every call with a guaranteed part');
      }
      if (action.fallibleTranscript) fallibleSeen = true;
    }
  }
}

/**
 * Varias llamadas al contrato en UNA transacción sin probar: así la wallet
 * firma una sola vez (algunas solo admiten una transacción pendiente).
 *
 * Cada llamada se ejecuta con su propio estado privado (el secreto de quien
 * la prueba) sobre el estado público que dejó la anterior: la segunda oferta
 * ve el contador de campañas ya incrementado por la primera. Cada una sale
 * de midnight-js como una transacción de una sola llamada, y aquí se juntan
 * con sus segmentos numerados 1, 2, 3... en el orden del lote, que es el
 * orden en que el ledger las ejecuta. Si otra transacción cambia antes lo
 * que leyó alguna, la red rechaza el lote entero.
 *
 * No se usa withContractScopedTransaction de midnight-js: prueba, paga y
 * envía por su cuenta, solo admite un estado privado para todas las llamadas
 * y las junta con segmentos al azar, o sea, en un orden cualquiera (con
 * llamadas que dependen unas de otras, la red la rechaza).
 */
export async function unprovenBatch(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  states: PublicStatesRead,
  calls: readonly BatchCall[],
): Promise<UnprovenTransaction> {
  if (calls.length === 0) throw new Error('Empty batch');
  let contractState: SerializedContractState = states.contractState;
  const intents: UnprovenIntent[] = [];
  for (const call of calls) {
    // Mismo cast que en proveCall: `args` solo va en los circuitos que tienen argumentos.
    const options = {
      compiledContract: CompiledAegisContract,
      contractAddress,
      circuitId: call.circuitId,
      ...(call.args.length > 0 ? { args: call.args } : {}),
      coinPublicKey: providers.walletProvider.getCoinPublicKey(),
      initialContractState: contractState,
      initialZswapChainState: states.zswapChainState,
      ledgerParameters: states.ledgerParameters,
      initialPrivateState: call.actingAs,
      config: providers.config,
    } as unknown as Ledger9CallOptionsWithPrivateState<AegisContract, CircuitId>;
    const built = await createUnprovenCallTxFromInitialStates(
      providers.zkConfigProvider, options, providers.walletProvider.getEncryptionPublicKey(),
    );
    intents.push(onlyIntent(built.private.unprovenTx.deserialize({ v9: Transaction })));
    contractState = withContractData(contractState, built.public.nextContractState);
  }
  assertBatchOrder(intents);
  const batch = Transaction.fromParts(providers.config.networkId);
  // Al asignar los intents, el ledger recalcula el binding de la transacción.
  batch.intents = new Map(intents.map((intent, i) => [i + 1, intent]));
  return batch;
}

/**
 * ¿Cabe la transacción en el tiempo de validación que el nodo le da por su
 * tamaño (2 µs por byte, mínimo 15 ms)? Si no, la rechaza con "Custom error:
 * 231" (OutsideTimeToDismiss). Lo calcula el propio ledger, con los
 * parámetros de la cadena. Aquí la transacción aún no lleva el pago de la
 * comisión, que añade la wallet: cada gasto de DUST suma más margen del que
 * consume, así que una que cabe aquí cabe después.
 */
export function fitsDismissTime(tx: UnprovenTransaction, states: PublicStatesRead): boolean {
  try {
    tx.cost(states.ledgerParameters.deserialize({ v9: LedgerParameters }), true);
    return true;
  } catch {
    return false;
  }
}

/** Como proveCall, pero con varias llamadas en una transacción (ver unprovenBatch). Devuelve la transacción probada, en hex, sin pagar. */
async function proveBatch(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  states: PublicStatesRead,
  calls: readonly BatchCall[],
): Promise<string> {
  return proveUnprovenBatch(providers, states, calls, await unprovenBatch(providers, contractAddress, states, calls));
}

/** Prueba un lote ya construido con unprovenBatch a partir de `calls`, avisando si no cabe en el tiempo de validación. */
async function proveUnprovenBatch(
  providers: AegisProviders,
  states: PublicStatesRead,
  calls: readonly BatchCall[],
  batch: UnprovenTransaction,
): Promise<string> {
  if (!fitsDismissTime(batch, states)) {
    // No se corta aquí: con el pago de la comisión puede caber (ver fitsDismissTime).
    console.warn(
      `[batch] ${calls.length} calls (${calls.map((c) => c.circuitId).join(', ')}): over the node's time to dismiss before the fee payment; `
      + 'if the network rejects it with "Custom error: 231", send fewer calls per transaction',
    );
  }
  return txToHex(await providers.proofProvider.proveTx(LedgerTransaction.seal('v9', 'Unproven', batch)));
}

/**
 * Construye y prueba la transacción de despliegue, sin firmarla: la wallet
 * conectada la firma y la envía. El constructor deja como admin a quien
 * despliega, de ahí el secreto de admin como estado privado.
 */
export async function buildDeployTx(
  providers: AegisProviders,
): Promise<{ tx: string; contractAddress: ContractAddress }> {
  const deploy = await createUnprovenDeployTx(providers, {
    compiledContract: CompiledAegisContract,
    signingKey: getMaintenanceKey(),
    initialPrivateState: { as: 'admin', secretKey: getAdminKey() },
  });
  const proven = await providers.proofProvider.proveTx(deploy.private.unprovenTx);
  return { tx: txToHex(proven), contractAddress: deploy.public.contractAddress };
}

export type SeedData = {
  mobile: number; tablet: number; computer: number; camera: number; audio: number; gaming: number;
  shoes: number; tops: number; bottoms: number; accessories: number; outerwear: number;
  groceries: number; restaurant: number; cafes: number; fastfood: number; localshops: number;
  equipment: number; clothing: number; footwear: number; supplements: number;
  furniture: number; appliances: number; decor: number; tools: number;
  other: number;
} & SharedCounters<number>;

/** Los argumentos de `seed`, en el orden del circuito: cada contador, y los totales de categoría que se calculan aquí. */
function seedArgs(data: SeedData): CircuitArgs<'seed'> {
  const b = (n: number) => BigInt(n);
  const totalElectronics = b(data.mobile + data.tablet + data.computer + data.camera + data.audio + data.gaming);
  const totalFashion = b(data.shoes + data.tops + data.bottoms + data.accessories + data.outerwear);
  const totalFood = b(data.groceries + data.restaurant + data.cafes + data.fastfood + data.localshops);
  const totalSports = b(data.equipment + data.clothing + data.footwear + data.supplements);
  const totalHome = b(data.furniture + data.appliances + data.decor + data.tools);
  const grandTotal = totalElectronics + totalFashion + totalFood + totalSports + totalHome + b(data.other);

  return [
    b(data.mobile), b(data.tablet), b(data.computer), b(data.camera), b(data.audio), b(data.gaming),
    b(data.shoes), b(data.tops), b(data.bottoms), b(data.accessories), b(data.outerwear),
    b(data.groceries), b(data.restaurant), b(data.cafes), b(data.fastfood), b(data.localshops),
    b(data.equipment), b(data.clothing), b(data.footwear), b(data.supplements),
    b(data.furniture), b(data.appliances), b(data.decor), b(data.tools),
    b(data.other),
    totalElectronics, totalFashion, totalFood, totalSports, totalHome,
    grandTotal,
    // Línea base de lo que se comparte además de los productos, en el orden del circuito.
    b(data.ticketsUnder20), b(data.tickets20to50), b(data.tickets50to100), b(data.tickets100to300), b(data.ticketsOver300),
    b(data.buysSunday), b(data.buysMonday), b(data.buysTuesday), b(data.buysWednesday),
    b(data.buysThursday), b(data.buysFriday), b(data.buysSaturday),
    b(data.age18to24), b(data.age25to34), b(data.age35to44), b(data.age45to54), b(data.age55to64), b(data.age65plus),
    b(data.avgUnder20), b(data.avg20to50), b(data.avg50to100), b(data.avg100to300), b(data.avgOver300),
  ];
}

export async function buildSeedTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  data: SeedData,
): Promise<string> {
  // El circuito exige la clave del admin (como registerStore).
  return proveCall(providers, contractAddress, 'seed', { as: 'admin', secretKey: getAdminKey() }, ...seedArgs(data));
}

export type StoreInfo = {
  id: StoreId;
  /** Clave pública en hex. */
  publicKey: string;
  registered: boolean;
  /** Número de reseñas y suma de sus estrellas. */
  reviews: number;
  stars: number;
};

/** Lo que el contrato sabe de cada tienda de demo; sin contrato, ninguna está dada de alta. */
export function storesOf(l: Ledger | null): StoreInfo[] {
  return STORE_IDS.map((id) => {
    const pk = getStorePublicKey(id);
    const inTree = l ? l.registeredStores.findPathForLeaf(pk) !== undefined : false;
    // registerStore crea los dos contadores de la tienda a la vez.
    const counted = l?.storeReviews.member(pk) ? l : null;
    return {
      id,
      publicKey: toHex(pk),
      registered: MOCK_CHAIN ? mockRegistered.has(id) : inTree,
      reviews: counted ? Number(counted.storeReviews.lookup(pk).read()) : 0,
      stars: counted ? Number(counted.storeStars.lookup(pk).read()) : 0,
    };
  });
}

export async function readStores(
  providers: AegisProviders,
  contractAddress: ContractAddress | null,
  fresh = false,
): Promise<StoreInfo[]> {
  return storesOf(contractAddress && !MOCK_CHAIN ? await readLedgerShared(providers, contractAddress, fresh) : null);
}

// El contrato en el que ya se han visto registradas todas las tiendas de demo.
let contractWithStores: ContractAddress | null = null;

/**
 * ¿Están ya todas las tiendas de demo en el árbol de tiendas registradas? El
 * admin y las tiendas son claves que el propio backend gestiona
 * (getAdminKey/getStoreKey), así que puede comprobarlo contra el ledger
 * público sin necesitar ninguna wallet, es la misma comprobación de
 * pertenencia que hace el witness getStorePath (ver witnesses.ts).
 *
 * El "sí" se recuerda: el contrato no permite quitar tiendas, y deserializar
 * su estado bloquea el proceso varios segundos en cada carga de la web. Con
 * `fresh` se lee igualmente, sin pasar por la caché corta de readLedgerShared:
 * es lo que pide el botón de comprobar el registro (StoreRegistry en la web),
 * que enseña una comprobación hecha en ese momento contra la cadena.
 */
export async function areStoresRegistered(
  providers: AegisProviders,
  contractAddress: ContractAddress | null,
  fresh = false,
): Promise<boolean> {
  if (!fresh && contractAddress !== null && contractWithStores === contractAddress) return true;
  const registered = (await readStores(providers, contractAddress, fresh)).every((s) => s.registered);
  if (registered && contractAddress !== null) contractWithStores = contractAddress;
  return registered;
}

/**
 * El admin da de alta una tienda de demo en el árbol Merkle de tiendas
 * registradas. La autorización del circuito la resuelve el secreto de admin
 * (server-side) y el backend prueba; la wallet conectada en el navegador
 * balancea, firma y envía, igual que en signal/deploy/seed.
 */
export async function buildRegisterStoreTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  store: StoreId,
): Promise<string> {
  if (MOCK_CHAIN) {
    mockRegistered.add(store);
    return '';
  }
  return proveCall(
    providers, contractAddress, 'registerStore', { as: 'admin', secretKey: getAdminKey() },
    getStorePublicKey(store),
  );
}

/** Las tiendas de demo que aún no están en el árbol de tiendas registradas. */
export function unregisteredStores(l: Ledger): StoreId[] {
  return STORE_IDS.filter((id) => l.registeredStores.findPathForLeaf(getStorePublicKey(id)) === undefined);
}

/**
 * Altas de tienda que van como mucho en una transacción. Cinco caben con
 * seed o con dos ofertas detrás (ver buildRegisterStoresTx y batch.test.ts);
 * con más, cada transacción es otra prueba de más en la misma petición y se
 * acerca al límite de lo que el nodo valida. Si faltan más, /setup repite la
 * petición hasta que no falte ninguna (ver registerStoreViaLace en la web).
 */
export const MAX_STORES_PER_TX = 5;

/**
 * El alta de las tiendas de demo que falten, MAX_STORES_PER_TX como mucho,
 * en una sola transacción (ver unprovenBatch), o null si ya están todas.
 * Como en buildRegisterStoreTx, prueba el backend con el secreto de admin y
 * la paga la wallet conectada.
 *
 * Con , y si el contrato aún no tiene contadores, seed va en la misma
 * transacción: es la otra llamada del admin, y hace falta. registerStore es
 * cara de validar para lo que ocupa (11,2 ms y 5,7 KB, cuando el nodo da
 * 2 µs por byte): cinco altas solas se pasan del tiempo que el nodo permite
 * (56,3 ms de 53,3) y, pagadas con una sola moneda de DUST, también (60,1 de
 * 59,6). La parte de seed que cuenta ahí es barata (4,4 ms y 6,9 KB), y con
 * ella la transacción cabe con margen (60,5 ms de 66,8) pague como pague la
 * wallet. Ver fitsDismissTime y batch.test.ts.
 *
 * Con el contrato ya cargado no hay seed que añadir, y ni dos altas solas
 * caben. Para eso están las  (las de muestra que falten): se añaden
 * detrás de las altas, una a una, solo hasta que la transacción cabe (con
 * cinco altas bastan dos). Son baratas de validar para lo que ocupan. Solo
 * valen las de tiendas ya dadas de alta o que se dan de alta en este lote
 * (el lote ejecuta sus llamadas en orden): las demás se saltan. Devuelve
 * también cuántas ofertas lleva y cuántas tiendas da de alta.
 */
export async function buildRegisterStoresTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  seed: SeedData | null = null,
  offers: readonly SetupOffer[] = [],
): Promise<{ tx: string; offers: number; stores: number } | null> {
  if (MOCK_CHAIN) {
    for (const store of STORE_IDS) mockRegistered.add(store);
    return null;
  }
  // Una sola lectura: de ella sale qué falta y sobre ella se construye.
  const states = await readPublicStates(providers, contractAddress);
  const l = decodeAegisState(states.contractState);
  const missing = unregisteredStores(l);
  if (missing.length === 0) return null;
  const thisTx = missing.slice(0, MAX_STORES_PER_TX);
  const registrations = thisTx.map((store): BatchCall => ({
    circuitId: 'registerStore', actingAs: { as: 'admin', secretKey: getAdminKey() }, args: [getStorePublicKey(store)],
  }));
  // seed, la última (ver buildSetupDataTx).
  const tail: BatchCall[] = seed && l.isSeeded === 0n
    ? [{ circuitId: 'seed', actingAs: { as: 'admin', secretKey: getAdminKey() }, args: seedArgs(seed) }]
    : [];
  // Las que se quedan para otra transacción aún no pueden publicar.
  const later = new Set<StoreId>(missing.slice(MAX_STORES_PER_TX));
  const fillers = offers.filter((offer) => !later.has(offer.store)).map(campaignCall);
  let batch = await unprovenBatch(providers, contractAddress, states, [...registrations, ...tail]);
  let used = 0;
  while (!fitsDismissTime(batch, states) && used < fillers.length) {
    used += 1;
    batch = await unprovenBatch(providers, contractAddress, states, [...registrations, ...fillers.slice(0, used), ...tail]);
  }
  const calls = [...registrations, ...fillers.slice(0, used), ...tail];
  return { tx: await proveUnprovenBatch(providers, states, calls, batch), offers: used, stores: thisTx.length };
}

/** La llamada createCampaign de una oferta de muestra, probada con el secreto de su tienda. */
function campaignCall(offer: SetupOffer): BatchCall {
  return {
    circuitId: 'createCampaign',
    actingAs: { as: 'store', secretKey: getStoreKey(offer.store), receipt: null },
    args: [offer.condition, offer.reward, offer.discount, offer.expiry],
  };
}

/**
 * La tienda sella el compromiso de un recibo suyo (ver newReceipt) y se
 * devuelve la transacción probada: el llamador (Lace, en el navegador) es
 * quien balancea, firma y envía. Ver nota de buildRegisterStoreTx.
 */
export async function buildAttestReceiptTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  store: StoreId,
  receipt: Receipt,
): Promise<{ tx: string; commitmentHex: string }> {
  const commitmentHex = toHex(pureCircuits.receiptCommitment(receipt));
  if (MOCK_CHAIN) {
    return { tx: '', commitmentHex };
  }
  const tx = await proveCall(
    providers, contractAddress, 'attestReceipt', { as: 'store', secretKey: getStoreKey(store), receipt },
  );
  return { tx, commitmentHex };
}

/**
 * El usuario envía como señal un recibo ya sellado por una tienda (escaneado
 * de un QR), con lo que elige compartir. Del cliente llegan su clave PÚBLICA
 * y la aleatoriedad del crédito que deja la compra: su secreto no hace falta
 * aquí y no debe llegar. Devuelve el anulador del recibo, que es lo que
 * publica la señal (no el sello): con él se pregunta si ya está publicada.
 */
export async function buildSignalTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  receipt: Receipt,
  share: SignalArgs,
  customerKey: Uint8Array,
  creditRand: Uint8Array,
): Promise<{ tx: string; nullifierHex: string }> {
  const nullifierHex = toHex(pureCircuits.receiptNullifier(receipt));
  const tx = await proveCall(
    providers, contractAddress, 'submitPurchase', { as: 'buyer', receipt, customerKey, creditRand },
    ...submitPurchaseArgs(share),
  );
  return { tx, nullifierHex };
}

/** Una tienda de demo publica una oferta. El id de la campaña lo asigna el contrato. */
export async function buildCreateCampaignTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  store: StoreId,
  condition: Condition,
  reward: Reward,
  discount: bigint,
  expiry: bigint,
): Promise<string> {
  return proveCall(
    providers, contractAddress, 'createCampaign', { as: 'store', secretKey: getStoreKey(store), receipt: null },
    condition, reward, discount, expiry,
  );
}

/** Una oferta de una tienda de demo, con la forma que espera createCampaign. */
export type SetupOffer = { store: StoreId; condition: Condition; reward: Reward; discount: bigint; expiry: bigint };

/**
 * Los datos de partida de la demo en una sola transacción (ver
 * unprovenBatch): las ofertas de `offers`, cada una probada con el secreto
 * de su tienda, y los contadores de `seed` si el contrato aún no los tiene
 * (seed suma: repetirlo los duplicaría). null si no queda nada por hacer.
 *
 * seed va la última: es la única llamada con parte falible, y detrás de ella
 * el ledger no admite las ofertas (ver assertBatchOrder). No lee nada de lo
 * que cambian las ofertas, así que ir detrás no le afecta.
 */
export async function buildSetupDataTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  seed: SeedData,
  offers: readonly SetupOffer[],
): Promise<string | null> {
  const states = await readPublicStates(providers, contractAddress);
  const calls = offers.map(campaignCall);
  if (decodeAegisState(states.contractState).isSeeded === 0n) {
    calls.push({ circuitId: 'seed', actingAs: { as: 'admin', secretKey: getAdminKey() }, args: seedArgs(seed) });
  }
  return calls.length > 0 ? proveBatch(providers, contractAddress, states, calls) : null;
}

/**
 * El cliente aplica a una oferta demostrando que tiene una compra verificada
 * que la cumple. Aquí sí hace falta su secreto (prueba que el crédito es
 * suyo y de él sale el cupón): solo vive en esta llamada.
 */
export async function buildApplyOfferTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  campaignId: bigint,
  receipt: Receipt,
  customerSecret: Uint8Array,
): Promise<string> {
  return proveCall(
    providers, contractAddress, 'applyOffer', holderState(receipt, customerSecret),
    campaignId,
  );
}

/** La tienda de demo dueña de una campaña, o null si la campaña no existe o es de otra tienda. */
export async function campaignStore(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  campaignId: bigint,
): Promise<StoreId | null> {
  const l = await readLedger(providers, contractAddress);
  if (!l || !l.campaigns.member(campaignId)) return null;
  const owner = toHex(l.campaigns.lookup(campaignId).store);
  return STORE_IDS.find((id) => toHex(getStorePublicKey(id)) === owner) ?? null;
}

/** La tienda de la campaña canjea un cupón con la llave que le enseña el cliente. */
export async function buildRedeemCouponTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  store: StoreId,
  campaignId: bigint,
  key: Uint8Array,
): Promise<string> {
  return proveCall(
    providers, contractAddress, 'redeemCoupon', { as: 'store', secretKey: getStoreKey(store), receipt: null },
    campaignId, key,
  );
}

/** Reseña anónima de una tienda con el crédito de una compra en ella. Como en buildApplyOfferTx, necesita el secreto del cliente. */
export async function buildReviewTx(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  store: Uint8Array,
  stars: bigint,
  receipt: Receipt,
  customerSecret: Uint8Array,
): Promise<string> {
  return proveCall(
    providers, contractAddress, 'postReview', holderState(receipt, customerSecret),
    store, stars,
  );
}

/** Las campañas del contrato, de la más nueva a la más antigua. */
export function campaignsOf(l: Ledger): CampaignJSON[] {
  return [...l.campaigns]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([id, campaign]) => campaignToJSON(id, campaign, l.applications.lookup(id).read()));
}

export async function readCampaigns(
  providers: AegisProviders,
  contractAddress: ContractAddress,
): Promise<CampaignJSON[]> {
  const l = await readLedgerShared(providers, contractAddress);
  return l ? campaignsOf(l) : [];
}

/** Si el cupón de esa llave está emitido (se aplicó a la campaña) y si ya se canjeó. */
export function couponStatusOf(l: Ledger, campaignId: bigint, key: Uint8Array): { issued: boolean; redeemed: boolean } {
  const coupon = pureCircuits.couponId(campaignId, key);
  return { issued: l.coupons.member(coupon), redeemed: l.redeemedCoupons.member(coupon) };
}

export async function getCouponStatus(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  campaignId: bigint,
  key: Uint8Array,
): Promise<{ issued: boolean; redeemed: boolean }> {
  const l = await readLedger(providers, contractAddress);
  return l ? couponStatusOf(l, campaignId, key) : { issued: false, redeemed: false };
}

/**
 * Los conjuntos públicos del contrato con los que el dispositivo comprueba
 * por su cuenta si su señal está publicada (anuladores en usedReceipts) y
 * si sus cupones están emitidos o canjeados (coupons, redeemedCoupons). Van
 * completos, en hex, y la petición no lleva nada del cliente: el backend no
 * sabe por qué anulador ni por qué cupón pregunta nadie.
 */
export type PublicSets = { usedReceipts: string[]; coupons: string[]; redeemedCoupons: string[] };

export function publicSetsOf(l: Pick<Ledger, 'usedReceipts' | 'coupons' | 'redeemedCoupons'>): PublicSets {
  return {
    usedReceipts: [...l.usedReceipts].map(toHex),
    coupons: [...l.coupons].map(toHex),
    redeemedCoupons: [...l.redeemedCoupons].map(toHex),
  };
}

// Los conjuntos de cada ledger leído, para no recorrerlos en cada petición
// mientras dura la caché corta de readLedgerShared.
const publicSetsCache = new WeakMap<Ledger, PublicSets>();

export async function readPublicSets(providers: AegisProviders, contractAddress: ContractAddress): Promise<PublicSets> {
  const l = await readLedgerShared(providers, contractAddress);
  if (!l) return { usedReceipts: [], coupons: [], redeemedCoupons: [] };
  let sets = publicSetsCache.get(l);
  if (!sets) publicSetsCache.set(l, (sets = publicSetsOf(l)));
  return sets;
}

/**
 * Estado público que necesita quien construye una llamada al contrato por su
 * cuenta (el navegador, cuando el usuario prueba su señal con su propio proof
 * server). Es lo mismo que el SDK pide al indexer en createUnprovenCallTx,
 * solo que el indexer de preprod pide un token que no puede ir al navegador,
 * así que se lo sirve el backend ya serializado.
 */
export async function getContractStatesHex(
  providers: AegisProviders,
  contractAddress: ContractAddress,
): Promise<{
  zswapState: string; contractState: string; ledgerParameters: string;
  zswapEra: string; contractEra: string; ledgerParametersEra: string;
} | null> {
  const states = await providers.publicDataProvider.queryZSwapAndContractState(contractAddress);
  if (!states) return null;
  return {
    zswapState: txToHex(states.zswapChainState),
    contractState: txToHex(states.contractState),
    ledgerParameters: txToHex(states.ledgerParameters),
    zswapEra: states.zswapChainState.era,
    contractEra: states.contractState.era,
    ledgerParametersEra: states.ledgerParameters.era,
  };
}

/** Las llamadas al contrato que hace el cliente y que puede probar en su equipo (ver frontend/src/localProver.ts). */
const CUSTOMER_CIRCUITS = new Set(['submitPurchase', 'applyOffer', 'postReview']);

/**
 * ¿Es esta transacción (ya probada, sin pagar) una llamada del cliente y
 * nada más? Es decir, una única llamada a submitPurchase, applyOffer o
 * postReview de nuestro contrato, sin mover tokens. Se comprueba antes de
 * pasar al patrocinio una transacción que no ha construido el backend, para
 * que nadie use el DUST del bot para otra cosa.
 */
export function isCustomerTx(txHex: string, contractAddress: ContractAddress): boolean {
  let tx;
  try {
    tx = Transaction.deserialize('signature', 'proof', 'pre-binding', new Uint8Array(Buffer.from(txHex, 'hex')));
  } catch {
    return false;
  }
  return isOnlyCustomerCall(tx, contractAddress);
}

/** La parte de isCustomerTx que no depende de si la transacción ya está probada. */
export function isOnlyCustomerCall(tx: Transaction<any, any, any>, contractAddress: ContractAddress): boolean {
  if (tx.guaranteedOffer || tx.fallibleOffer?.size) return false;
  const intents = [...(tx.intents?.values() ?? [])];
  if (intents.length !== 1) return false;
  const [intent] = intents;
  if (intent.guaranteedUnshieldedOffer || intent.fallibleUnshieldedOffer || intent.dustActions) return false;
  if (intent.actions.length !== 1) return false;
  const [action] = intent.actions;
  if (!(action instanceof ContractCall) || action.address !== contractAddress) return false;
  const entryPoint = typeof action.entryPoint === 'string' ? action.entryPoint : new TextDecoder().decode(action.entryPoint);
  return CUSTOMER_CIRCUITS.has(entryPoint);
}

/**
 * Qué se sabe de un recibo por UNO de sus identificadores: por el sello
 * (compromiso), si está sellado; por el anulador, si su señal ya está
 * publicada. Nunca los dos a la vez (ver parseReceiptStatusQuery). Los
 * sellos viven en un árbol Merkle: está sellado si el árbol tiene una ruta
 * para esa hoja, la misma búsqueda que hace el testigo getSealPath.
 */
export function receiptStatusOf(
  l: Ledger,
  query: { commitment: Uint8Array } | { nullifier: Uint8Array },
): { sealed: boolean } | { used: boolean } {
  if ('commitment' in query) return { sealed: l.sealedReceipts.findPathForLeaf(query.commitment) !== undefined };
  return { used: l.usedReceipts.member(query.nullifier) };
}

/**
 * Lectura barata (sin probar nada) de receiptStatusOf, tal y como lo ve el
 * backend a través del indexer. Pensado para que el frontend espere a que
 * una transacción se confirme antes de lanzar la siguiente en vez de
 * adivinar un tiempo fijo.
 */
export async function getReceiptStatus(
  providers: AegisProviders,
  contractAddress: ContractAddress,
  query: { commitment: Uint8Array } | { nullifier: Uint8Array },
): Promise<{ sealed: boolean } | { used: boolean }> {
  const l = await readLedger(providers, contractAddress);
  if (!l) return 'commitment' in query ? { sealed: false } : { used: false };
  return receiptStatusOf(l, query);
}
