// La lectura del contrato anterior (legacyChain.ts): se deshacen transacciones
// reales de Preprod (públicas, en legacyChain.fixture.json: una señal de
// antes de la actualización a Ledger 9, un sellado y una señal de después) y
// se lee el historial de un indexer de mentira que habla graphql-transport-ws.
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { parseLegacyRead } from './legacy.js';
import { legacyData, legacyLoaded, signalsOfTransaction, startLegacy, stopLegacy } from './legacyChain.js';
import { SUBCATEGORY_FIELDS } from './series.js';

type FixtureTx = { entryPoint: string; hash: string; height: number; timestamp: number; raw: string; increments: Record<string, number> | null };
const fixture = JSON.parse(
  readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'legacyChain.fixture.json'), 'utf8'),
) as { contractAddress: string; transactions: FixtureTx[] };
const ADDRESS = fixture.contractAddress;
const [OLD_SIGNAL, SEALING, NEW_SIGNAL] = fixture.transactions as [FixtureTx, FixtureTx, FixtureTx];

/** Las unidades por subcategoría que el fixture dice que suma una señal. */
function unitsOf(tx: FixtureTx): [number, number][] {
  return Object.entries(tx.increments!)
    .map(([field, n]): [number, number] => [(SUBCATEGORY_FIELDS as readonly string[]).indexOf(field), n])
    .filter(([sub]) => sub >= 0)
    .sort((a, b) => a[0] - b[0]);
}

describe('signalsOfTransaction', () => {
  it('lee una señal de antes de la actualización a Ledger 9 (con ledger-v8)', async () => {
    expect(Buffer.from(OLD_SIGNAL.raw.slice(0, 48), 'hex').toString('latin1')).toBe('midnight:transaction[v9]');
    expect(await signalsOfTransaction(OLD_SIGNAL.raw, ADDRESS)).toEqual([unitsOf(OLD_SIGNAL)]);
    expect(unitsOf(OLD_SIGNAL)).toEqual([[SUBCATEGORY_FIELDS.indexOf('signalsShoes'), 1], [SUBCATEGORY_FIELDS.indexOf('signalsTops'), 1]]);
  });

  it('lee una señal de después (con ledger-v9)', async () => {
    expect(Buffer.from(NEW_SIGNAL.raw.slice(0, 50), 'hex').toString('latin1')).toBe('midnight:transaction[v12]');
    expect(await signalsOfTransaction(NEW_SIGNAL.raw, ADDRESS)).toEqual([unitsOf(NEW_SIGNAL)]);
    expect(unitsOf(NEW_SIGNAL)).toEqual([[SUBCATEGORY_FIELDS.indexOf('signalsClothing'), 1], [SUBCATEGORY_FIELDS.indexOf('signalsFurniture'), 1]]);
  });

  it('un sellado o una llamada a otro contrato no llevan señales', async () => {
    expect(await signalsOfTransaction(SEALING.raw, ADDRESS)).toEqual([]);
    expect(await signalsOfTransaction(NEW_SIGNAL.raw, 'dd99'.padEnd(64, '0'))).toEqual([]);
  });

  it('lo que no es una transacción que se entienda da null', async () => {
    expect(await signalsOfTransaction('00ff', ADDRESS)).toBeNull();
    expect(await signalsOfTransaction(NEW_SIGNAL.raw.slice(0, 400), ADDRESS)).toBeNull();
  });
});

describe('startLegacy', () => {
  const LEGACY_FILE = `.history-legacy-${process.env['MIDNIGHT_NETWORK'] ?? 'local'}.json`;
  // Lo que emite la suscripción y desde qué bloque se pidió cada vez.
  let actions: FixtureTx[] = [];
  const asked: number[] = [];
  let server: WebSocketServer;
  let indexer: { indexer: string; indexerWS: string };

  beforeAll(async () => {
    process.chdir(mkdtempSync(path.join(tmpdir(), 'aegis-legacy-test-')));
    server = new WebSocketServer({ port: 0, handleProtocols: () => 'graphql-transport-ws' });
    server.on('connection', (socket) => {
      socket.on('message', (raw) => {
        const message = JSON.parse(String(raw)) as { type: string; id?: string; payload?: { variables: { offset: { height: number } } } };
        if (message.type === 'connection_init') socket.send(JSON.stringify({ type: 'connection_ack' }));
        if (message.type !== 'subscribe') return;
        const from = message.payload!.variables.offset.height;
        asked.push(from);
        for (const tx of actions.filter((a) => a.height >= from)) {
          socket.send(JSON.stringify({
            id: message.id,
            type: 'next',
            payload: { data: { contractActions: {
              __typename: 'ContractCall',
              entryPoint: tx.entryPoint,
              transaction: { hash: tx.hash, raw: tx.raw, transactionResult: { status: 'SUCCESS' }, block: { height: tx.height, timestamp: tx.timestamp } },
            } } },
          }));
        }
      });
    });
    await new Promise<void>((resolve) => server.on('listening', resolve));
    indexer = { indexer: 'http://indexer.test/graphql', indexerWS: `ws://127.0.0.1:${(server.address() as { port: number }).port}` };
  });

  afterEach(() => {
    stopLegacy();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  afterAll(() => server.close());

  /** El indexer por HTTP: el bloque de la última transacción del contrato. */
  function stubLatest(): void {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      status: 200,
      json: async () => ({ data: { contractAction: { transaction: { block: { height: actions.at(-1)!.height } } } } }),
    })));
  }

  it('lee las señales de la cadena, las guarda y en el siguiente arranque solo pide lo nuevo', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    // La primera transacción llega repetida: no se cuenta dos veces.
    actions = [OLD_SIGNAL, OLD_SIGNAL, SEALING];
    stubLatest();
    const updates = vi.fn();
    expect(legacyData()).toBeNull();
    startLegacy(indexer, ADDRESS, updates);
    // Sin nada guardado, no hay base hasta terminar de leer.
    expect(legacyData()).toBeNull();
    await legacyLoaded();

    expect(asked).toEqual([0]);
    expect(updates).toHaveBeenCalledTimes(1);
    const first = legacyData()!;
    expect(first.records.map((r) => [r.id, r.h, r.t, r.units])).toEqual([
      [`${OLD_SIGNAL.height}:${OLD_SIGNAL.hash.slice(0, 16)}`, OLD_SIGNAL.height, OLD_SIGNAL.timestamp, unitsOf(OLD_SIGNAL)],
    ]);
    expect(first.sealed).toBe(1n);
    const saved = parseLegacyRead(readFileSync(LEGACY_FILE, 'utf8'), ADDRESS)!;
    expect(saved.coveredTo).toBe(SEALING.height);
    expect(saved.seenAtCovered).toEqual([SEALING.hash]);
    expect(saved.sealed).toBe(1);
    expect(saved.signals).toHaveLength(1);

    // Otro arranque, con una señal nueva en la cadena.
    stopLegacy();
    actions = [OLD_SIGNAL, SEALING, NEW_SIGNAL];
    const updated = new Promise<void>((resolve) => { startLegacy(indexer, ADDRESS, resolve); });
    // Lo guardado se sirve al momento.
    expect(legacyData()!.records).toHaveLength(1);
    await legacyLoaded();
    await updated;

    // Se vuelve a pedir desde el último bloque mirado, sin repetir su transacción.
    expect(asked).toEqual([0, SEALING.height]);
    const second = legacyData()!;
    expect(second.records.map((r) => [r.h, r.units])).toEqual([[OLD_SIGNAL.height, unitsOf(OLD_SIGNAL)], [NEW_SIGNAL.height, unitsOf(NEW_SIGNAL)]]);
    const savedAgain = parseLegacyRead(readFileSync(LEGACY_FILE, 'utf8'), ADDRESS)!;
    expect(savedAgain.coveredTo).toBe(NEW_SIGNAL.height);
    expect(savedAgain.sealed).toBe(1);
    expect(savedAgain.signals).toHaveLength(2);
  });

  it('sin nada nuevo en la cadena no vuelve a pedir el historial', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    expect(existsSync(LEGACY_FILE)).toBe(true);
    actions = [OLD_SIGNAL, SEALING, NEW_SIGNAL];
    stubLatest();
    asked.length = 0;
    const updated = new Promise<void>((resolve) => { startLegacy(indexer, ADDRESS, resolve); });
    await updated;
    expect(asked).toEqual([]);
    expect(legacyData()!.records).toHaveLength(2);
  });
});
