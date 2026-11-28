// El relleno de los cruces (backfillCrosses en history.ts): al ponerse al día,
// el historial solo procesa la última transacción de cada hora, y las
// señales de una hora con varias se apuntan después, procesándolas todas
// desde un indexer de mentira que habla graphql-transport-ws.
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { WebSocketServer } from 'ws';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ContractState } from '@midnight-ntwrk/compact-runtime';
import { Color, SizeScale, Subcategory } from '../../contract/managed/aegis/contract/index.js';
import { AegisSimulator } from '../../contract/simulator.js';
import { getAdminKey, getStoreKey, getStorePublicKey, newReceipt } from './contract.js';
import { readHistory } from './history.js';
import { parseRecordsFile } from './crosses.js';

type Action = { state: string; transaction: { block: { height: number; timestamp: number } } };

// Lo que emite la suscripción a quien se suscriba desde un bloque.
const indexer = vi.hoisted(() => ({ actions: [] as Action[] }));

// La suscripción principal (graphql-ws).
vi.mock('graphql-ws', () => ({
  createClient: () => ({
    subscribe: (payload: { variables: { offset: { height: number } } }, sink: { next: (m: { data: unknown }) => void }) => {
      for (const action of indexer.actions.filter((a) => a.transaction.block.height >= payload.variables.offset.height)) {
        sink.next({ data: { contractActions: action } });
      }
      return () => {};
    },
    dispose: async () => {},
  }),
}));

const CROSSES_FILE = `.crosses-${process.env['MIDNIGHT_NETWORK'] ?? 'local'}-experimental.json`;
let server: WebSocketServer;
let port = 0;

beforeAll(async () => {
  process.chdir(mkdtempSync(path.join(tmpdir(), 'aegis-backfill-test-')));
  // El relleno habla graphql-transport-ws a mano: este servidor responde igual que el indexer.
  server = new WebSocketServer({ port: 0, handleProtocols: () => 'graphql-transport-ws' });
  server.on('connection', (socket) => {
    socket.on('message', (raw) => {
      const message = JSON.parse(String(raw)) as { type: string; id?: string; payload?: { variables: { offset: { height: number } } } };
      if (message.type === 'connection_init') socket.send(JSON.stringify({ type: 'connection_ack' }));
      if (message.type === 'subscribe') {
        const from = message.payload!.variables.offset.height;
        for (const action of indexer.actions.filter((a) => a.transaction.block.height >= from)) {
          socket.send(JSON.stringify({ id: message.id, type: 'next', payload: { data: { contractActions: action } } }));
        }
      }
    });
  });
  await new Promise<void>((resolve) => server.on('listening', resolve));
  port = (server.address() as { port: number }).port;
});

afterAll(() => server.close());

const serialize = (sim: AegisSimulator) => {
  const contractState = new ContractState();
  contractState.data = (sim as unknown as { state: ContractState['data'] }).state;
  return Buffer.from(contractState.serialize()).toString('hex');
};

describe('relleno de los cruces', () => {
  it('apunta las señales de una hora con varias transacciones, que la carga por horas se salta', async () => {
    const sim = await AegisSimulator.deploy(getAdminKey());
    const hourAgo = Date.now() - 5 * 60 * 60 * 1000;
    const states: string[] = [serialize(sim)];
    await sim.asAdmin(getAdminKey()).registerStore(getStorePublicKey('a'));
    states.push(serialize(sim));
    for (const [i, buyer] of [11, 12].entries()) {
      const receipt = newReceipt('a', [
        { subcategory: Subcategory.footwear, qty: BigInt(i + 1), amount: 8999n, color: Color.blue, sizeScale: SizeScale.shoe, size: 42n },
      ]);
      await sim.asStore(getStoreKey('a'), receipt).attestReceipt();
      states.push(serialize(sim));
      await sim.asBuyer(receipt, new Uint8Array(32).fill(buyer)).submitPurchase({ shareAmount: true, shareDate: false, ageBand: 0n, avgBand: 0n });
      states.push(serialize(sim));
    }
    // Todas en la misma hora, cada una en su bloque: la carga solo procesa la última.
    indexer.actions = states.map((state, n) => ({ state, transaction: { block: { height: n + 1, timestamp: hourAgo + n * 1000 } } }));
    const last = indexer.actions.length;
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ data: { contractAction: { transaction: { block: { height: last } } } } }))));

    await readHistory({ indexer: 'http://indexer.test/graphql', indexerWS: `ws://127.0.0.1:${port}` }, 'bf', '7d', 5_000);
    let saved = { records: [] as unknown[], coveredTo: null as number | null };
    for (let i = 0; i < 100 && saved.coveredTo === null; i++) {
      await new Promise((r) => setTimeout(r, 100));
      try {
        saved = parseRecordsFile(readFileSync(CROSSES_FILE, 'utf8'), 'bf');
      } catch {
        // Aún no se ha guardado.
      }
    }
    expect(saved.coveredTo).toBe(last);
    expect(saved.records).toHaveLength(2);
    expect((saved.records as { units: [number, number][] }[]).map((r) => r.units[0]![1])).toEqual([1, 2]);
  });
});
