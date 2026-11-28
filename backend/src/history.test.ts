// Las fechas de compra de GET /history tras un reinicio, con el indexer de
// mentira: la suscripción (graphql-ws) y las consultas HTTP (fetch).
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ContractState } from '@midnight-ntwrk/compact-runtime';
import { Color, SizeScale, Subcategory } from '../../contract/managed/aegis/contract/index.js';
import { AegisSimulator } from '../../contract/simulator.js';
import { getAdminKey, getStoreKey, getStorePublicKey, newReceipt } from './contract.js';
import { campaignDates, onLiveEvent, readHistory, trackContractHistory, type LiveEvent } from './history.js';
import { COUNTER_FIELDS, purchaseDayOf, serializeSnapshots, type Snapshot } from './series.js';
import type { AegisState } from './contract.js';

// Lo que la suscripción del indexer emite a quien se suscriba desde un bloque.
const indexer = vi.hoisted(() => ({
  actions: [] as { state: string; transaction: { block: { height: number; timestamp: number } } }[],
  // Las suscripciones abiertas, para mandarles transacciones en directo.
  sinks: [] as { next: (m: { data: unknown }) => void }[],
}));

vi.mock('graphql-ws', () => ({
  createClient: () => ({
    subscribe: (
      payload: { variables: { offset: { height: number } } },
      sink: { next: (m: { data: unknown }) => void },
    ) => {
      indexer.sinks.push(sink);
      const from = payload.variables.offset.height;
      for (const action of indexer.actions.filter((a) => a.transaction.block.height >= from)) {
        sink.next({ data: { contractActions: action } });
      }
      return () => {};
    },
    dispose: async () => {},
  }),
}));

const HISTORY_FILE = `.history-${process.env['MIDNIGHT_NETWORK'] ?? 'local'}-experimental.json`;
const ANA = new Uint8Array(32).fill(10);
const ZERO = Object.fromEntries(COUNTER_FIELDS.map((f) => [f, 0n])) as AegisState;

beforeAll(() => {
  process.chdir(mkdtempSync(path.join(tmpdir(), 'aegis-history-test-')));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  indexer.actions = [];
  indexer.sinks = [];
});

/** Estado serializado (hex) de un contrato con una compra de 3 pares de zapatos que comparte la fecha. */
async function stateWithDatedPurchase(): Promise<string> {
  const sim = await AegisSimulator.deploy(getAdminKey());
  await sim.asAdmin(getAdminKey()).registerStore(getStorePublicKey('a'));
  const receipt = newReceipt('a', [
    { subcategory: Subcategory.footwear, qty: 3n, amount: 8999n, color: Color.blue, sizeScale: SizeScale.shoe, size: 42n },
  ]);
  await sim.asStore(getStoreKey('a'), receipt).attestReceipt();
  await sim.asBuyer(receipt, ANA).submitPurchase({ shareAmount: false, shareDate: true, ageBand: 0n, avgBand: 0n });
  const contractState = new ContractState();
  contractState.data = (sim as unknown as { state: ContractState['data'] }).state;
  return Buffer.from(contractState.serialize()).toString('hex');
}

/** Historial guardado de un reinicio, con un snapshot por bloque. */
function saveHistory(contractAddress: string, heights: number[]): void {
  const snapshots: Snapshot[] = heights.map((height) => ({ height, timestamp: Date.now() - 60_000, state: ZERO, seeded: ZERO, exact: true }));
  writeFileSync(HISTORY_FILE, serializeSnapshots(contractAddress, snapshots));
}

/** El indexer por HTTP: el último bloque del contrato y, si se pide, su estado. Cuenta las veces que se pide el estado. */
function stubIndexerHttp(latestHeight: number, state: string): { stateReads: number } {
  const calls = { stateReads: 0 };
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: { body: string }) => {
    if (init.body.includes('{ state }')) {
      calls.stateReads++;
      return new Response(JSON.stringify({ data: { contractAction: { state } } }));
    }
    return new Response(JSON.stringify({ data: { contractAction: { transaction: { block: { height: latestHeight } } } } }));
  }));
  return calls;
}

const INDEXER = { indexer: 'http://indexer.test/graphql', indexerWS: 'ws://indexer.test/graphql' };

describe('fechas de compra tras un reinicio', () => {
  it('la suscripción vuelve a traer el último bloque guardado, y de él salen las fechas', async () => {
    const state = await stateWithDatedPurchase();
    saveHistory('c1', [1, 2, 3]);
    indexer.actions = [{ state, transaction: { block: { height: 3, timestamp: Date.now() - 60_000 } } }];
    const http = stubIndexerHttp(3, state);

    const history = await readHistory(INDEXER, 'c1', '7d', 5_000);
    expect(history?.dates?.current.total).toBe('3');
    expect(http.stateReads).toBe(0);
  });

  it('sin ninguna transacción recibida, las fechas salen de lo guardado y el estado actual se lee una sola vez', async () => {
    const state = await stateWithDatedPurchase();
    // Lo guardado ya tiene la compra con fecha (3 pares de zapatos hoy).
    const bought = { ...ZERO, signalsFootwear: 3n, signalsSports: 3n, totalSignals: 3n, buysSunday: 1n };
    const today = purchaseDayOf(Date.now());
    const snapshots: Snapshot[] = [
      { height: 1, timestamp: Date.now() - 120_000, state: ZERO, seeded: ZERO, exact: true, receipts: 0n },
      { height: 2, timestamp: Date.now() - 60_000, state: bought, seeded: ZERO, exact: true, receipts: 1n, dated: [[today, Subcategory.footwear, 3]] },
      { height: 3, timestamp: Date.now() - 30_000, state: bought, seeded: ZERO, exact: true, receipts: 1n },
    ];
    writeFileSync(HISTORY_FILE, serializeSnapshots('c2', snapshots));
    // El indexer va por detrás del fichero: se da por cargado sin recibir nada.
    const http = stubIndexerHttp(2, state);

    const history = await readHistory(INDEXER, 'c2', '7d', 5_000);
    expect(history?.dates?.current.total).toBe('3');
    expect(history?.dates?.current.daily.at(-1)).toBe(3);
    expect((await readHistory(INDEXER, 'c2', '7d', 5_000))?.totals.current.totalSignals).toBe('3');
    expect(http.stateReads).toBe(1);
  });

  it('un estado que no se puede leer se recuerda: ni se vuelve a deshacer ni a avisar', async () => {
    saveHistory('c3', [1, 2, 3]);
    // Un estado sin los campos de Aegis.
    const empty = Buffer.from(new ContractState().serialize()).toString('hex');
    stubIndexerHttp(2, empty);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    expect((await readHistory(INDEXER, 'c3', '7d', 5_000))?.ledger).toBeNull();
    expect((await readHistory(INDEXER, 'c3', '7d', 5_000))?.ledger).toBeNull();
    expect(log.mock.calls.filter(([m]) => String(m).includes('ledger counts'))).toHaveLength(1);
  });
});

describe('fechas de publicación de las ofertas sin contrato seguido', () => {
  it('devuelve tantos null como ofertas se piden si no se sigue esa dirección', () => {
    expect(campaignDates('cd'.repeat(32), 3)).toEqual([null, null, null]);
    expect(campaignDates('cd'.repeat(32), 0)).toEqual([]);
  });
});

/** Estado serializado (hex) del simulador. */
function stateOf(sim: AegisSimulator): string {
  const contractState = new ContractState();
  contractState.data = (sim as unknown as { state: ContractState['data'] }).state;
  return Buffer.from(contractState.serialize()).toString('hex');
}

describe("aviso 'action' tras un reinicio", () => {
  it('sin transacciones al cargar, la primera en directo solo avisa si cambia el catálogo', async () => {
    const sim = await AegisSimulator.deploy(getAdminKey());
    await sim.asAdmin(getAdminKey()).registerStore(getStorePublicKey('a'));
    const before = stateOf(sim);
    await sim.asAdmin(getAdminKey()).registerStore(getStorePublicKey('b'));
    const newStore = stateOf(sim);
    await sim.asStore(getStoreKey('a'), newReceipt('a', [{ subcategory: Subcategory.footwear, qty: 1n, amount: 4999n }])).attestReceipt();
    const sealed = stateOf(sim);

    // El indexer va por detrás del fichero: se da por cargado sin recibir nada.
    saveHistory('c5', [1, 2, 3]);
    const http = stubIndexerHttp(2, before);
    const events: LiveEvent['type'][] = [];
    const stop = onLiveEvent((e) => { if (e.type !== 'snapshot') events.push(e.type); });
    try {
      await trackContractHistory(INDEXER, 'c5');
      // La marca del catálogo sale del estado actual, leído al quedar al día.
      await vi.waitFor(() => expect(http.stateReads).toBe(1));
      await new Promise((r) => setTimeout(r, 0));

      const live = (state: string, height: number) =>
        indexer.sinks.at(-1)!.next({ data: { contractActions: { state, transaction: { block: { height, timestamp: Date.now() } } } } });
      // Dar de alta una tienda cambia el catálogo frente al estado leído: un aviso.
      live(newStore, 4);
      expect(events.filter((t) => t === 'action')).toHaveLength(1);
      // Sellar un recibo no lo cambia: ningún aviso más.
      live(sealed, 5);
      expect(events.filter((t) => t === 'action')).toHaveLength(1);
    } finally {
      stop();
    }
  });
});
