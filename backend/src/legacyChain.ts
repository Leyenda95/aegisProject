// Lectura de las señales del contrato anterior de Preprod (ver legacy.ts)
// desde el indexer. Su estado no hace falta: cada transacción lleva el
// programa público de su llamada (el transcript), y en él está lo que suma a
// cada contador. Así que se pide la suscripción contractActions sin `state`
// (que pesa cientos de KB por transacción) y con la transacción en crudo
// (unos 8 KB), y se deshace esta para leer el programa. Todo el historial,
// unas 13.000 transacciones, llega en un minuto.
//
// Las transacciones anteriores a la actualización de Preprod a Ledger 9
// (cabecera `midnight:transaction[v9]`) solo las entiende ledger-v8; las
// posteriores (`[v12]`), ledger-v9. Los dos paquetes ya están instalados (el
// primero lo traen compact-js, midnight-js y la wallet) y se cargan solo si
// hay algo que leer.
//
// Se lee una vez, en segundo plano, y lo leído se guarda en disco: en el
// siguiente arranque solo se piden las transacciones posteriores. No se
// sigue en directo: lo que el contrato anterior reciba después se ve al
// reiniciar. Lo generado sí avanza solo: la base se rehace cada hora (ver
// build), sin volver a leer nada.
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import WebSocket from 'ws';
import type { NetworkConfig } from './config.js';
import {
  EMPTY_READ, buildLegacy, parseLegacyRead, programIncrements, serializeLegacyRead, signalUnits,
  type LegacyData, type LegacyRead, type LegacySignal,
} from './legacy.js';
import { HOUR_MS } from './series.js';

// En el directorio de trabajo, como el resto del historial (ver history.ts).
const LEGACY_FILE = `.history-legacy-${process.env['MIDNIGHT_NETWORK'] ?? 'local'}.json`;
const RETRY_MS = 30_000;

const SUBSCRIPTION = `
  subscription ($address: HexEncoded!, $offset: BlockOffset) {
    contractActions(address: $address, offset: $offset) {
      __typename
      ... on ContractCall { entryPoint }
      transaction {
        hash
        raw
        ... on RegularTransaction { transactionResult { status } }
        block { height timestamp }
      }
    }
  }`;

type ActionMessage = {
  contractActions: {
    __typename: string;
    entryPoint?: string;
    transaction: { hash: string; raw: string; transactionResult?: { status: string }; block: { height: number; timestamp: number } };
  };
};

/** Lo que se usa de los paquetes del ledger (las dos versiones lo tienen igual). */
type TxLedger = {
  Transaction: {
    deserialize(signature: 'signature', proof: 'proof', binding: 'binding', raw: Uint8Array): {
      intents?: Map<number, { actions: unknown[] }>;
    };
  };
};

const ledgers = new Map<number, Promise<TxLedger>>();

/** El paquete del ledger que entiende una transacción en crudo, por su cabecera; null si ninguno. */
function ledgerFor(raw: Uint8Array): Promise<TxLedger> | null {
  const head = Buffer.from(raw.subarray(0, 32)).toString('latin1');
  const version = head.startsWith('midnight:transaction[v9]') ? 8 : head.startsWith('midnight:transaction[v12]') ? 9 : null;
  if (version === null) return null;
  let module = ledgers.get(version);
  if (!module) {
    const imported: Promise<unknown> = version === 8 ? import('@midnightntwrk/ledger-v8') : import('@midnightntwrk/ledger-v9');
    ledgers.set(version, module = imported as Promise<TxLedger>);
  }
  return module;
}

/**
 * Las señales de una transacción en crudo (hex): las unidades por
 * subcategoría de cada llamada a submitPurchase del contrato `address`.
 * Vacío si no lleva ninguna; null si la transacción no se puede leer.
 */
export async function signalsOfTransaction(rawHex: string, address: string): Promise<[number, number][][] | null> {
  const raw = new Uint8Array(Buffer.from(rawHex, 'hex'));
  const ledger = await ledgerFor(raw)?.catch(() => null);
  if (!ledger) return null;
  // Los objetos del ledger viven en WebAssembly: se liberan al acabar (free()
  // existe en tiempo de ejecución aunque no esté en los tipos).
  const toFree: unknown[] = [];
  const keep = <T>(o: T): T => { toFree.push(o); return o; };
  try {
    const tx = keep(ledger.Transaction.deserialize('signature', 'proof', 'binding', raw));
    const signals: [number, number][][] = [];
    for (const intent of tx.intents?.values() ?? []) {
      keep(intent);
      for (const action of intent.actions) {
        const call = keep(action) as {
          address?: unknown; entryPoint?: unknown;
          guaranteedTranscript?: { program: unknown[] }; fallibleTranscript?: { program: unknown[] };
        };
        if (call.address !== address || call.entryPoint !== 'submitPurchase') continue;
        const program = [...(call.guaranteedTranscript?.program ?? []), ...(call.fallibleTranscript?.program ?? [])];
        const units = signalUnits(programIncrements(program));
        if (units) signals.push(units);
      }
    }
    return signals;
  } catch {
    return null;
  } finally {
    for (const o of toFree) (o as { free?: () => void }).free?.();
  }
}

const LATEST_ACTION = `
  query ($address: HexEncoded!) {
    contractAction(address: $address) { transaction { block { height } } }
  }`;

/** Bloque de la última transacción del contrato, preguntado al indexer por HTTP. */
async function latestHeight(indexer: string, address: string): Promise<number> {
  const res = await fetch(indexer, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: LATEST_ACTION, variables: { address } }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json() as {
    data?: { contractAction?: { transaction: { block: { height: number } } } | null };
    errors?: { message: string }[];
  };
  const height = body.data?.contractAction?.transaction.block.height;
  if (height === undefined) throw new Error(body.errors?.[0]?.message ?? `indexer answered ${res.status}`);
  return height;
}

/** Lo guardado de este contrato; vacío si no hay fichero o es de otro. */
function loadRead(address: string): LegacyRead {
  try {
    return parseLegacyRead(readFileSync(LEGACY_FILE, 'utf8'), address) ?? EMPTY_READ;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`[legacy] cannot read ${LEGACY_FILE}, reading everything:`, err);
    return EMPTY_READ;
  }
}

function saveRead(address: string, read: LegacyRead): void {
  try {
    writeFileSync(`${LEGACY_FILE}.tmp`, serializeLegacyRead(address, read));
    renameSync(`${LEGACY_FILE}.tmp`, LEGACY_FILE);
  } catch (err) {
    console.error(`[legacy] cannot save ${LEGACY_FILE}:`, err);
  }
}

let started: string | null = null;
let data: LegacyData | null = null;
let loaded: Promise<void> | null = null;
let stop: (() => void) | null = null;
// Lo leído con lo que se monta la base, y la hora hasta la que se montó.
let source: { signals: readonly LegacySignal[]; sealed: number } | null = null;
let builtHour = -1;
let clock: ReturnType<typeof setTimeout> | null = null;

const hourOf = (t: number) => Math.floor(t / HOUR_MS);

/**
 * Monta la base con lo leído y lo generado hasta el principio de la hora en
 * curso (ver generatedSignals): dentro de una misma hora todas las
 * peticiones ven lo mismo, y con cada hora entran las señales generadas que
 * ya tocaba publicar.
 */
function build(now: number): void {
  if (!source) return;
  builtHour = hourOf(now);
  data = buildLegacy(source.signals, source.sealed, builtHour * HOUR_MS);
}

/** La base, o null mientras se lee por primera vez (sin nada guardado) o si no se ha pedido. */
export function legacyData(): LegacyData | null {
  const now = Date.now();
  if (data && hourOf(now) !== builtHour) build(now);
  return data;
}

/** Se resuelve cuando hay base que servir: al momento si había algo guardado. */
export function legacyLoaded(): Promise<void> {
  return loaded ?? Promise.resolve();
}

/** Deja de leer y olvida la base (para los tests). */
export function stopLegacy(): void {
  stop?.();
  stop = null;
  if (clock) clearTimeout(clock);
  clock = null;
  started = null;
  data = null;
  source = null;
  builtHour = -1;
  loaded = null;
}

/**
 * Al empezar cada hora rehace la base y avisa con `onUpdate`, para que quien
 * esté en /events vea las señales generadas de la hora que acaba sin pedir nada.
 */
function tickEveryHour(onUpdate: () => void): void {
  if (clock) clearTimeout(clock);
  const now = Date.now();
  clock = setTimeout(() => {
    clock = null;
    if (!source) return;
    build(Date.now());
    onUpdate();
    tickEveryHour(onUpdate);
  }, (hourOf(now) + 1) * HOUR_MS - now + 1000);
  clock.unref?.();
}

/**
 * Empieza a leer las señales del contrato `address`, una vez por proceso:
 * sirve ya lo guardado, si lo hay, y pide por detrás lo posterior. `onUpdate`
 * avisa cada vez que cambia la base (al terminar de leer algo nuevo).
 */
export function startLegacy(indexer: Pick<NetworkConfig, 'indexer' | 'indexerWS'>, address: string, onUpdate: () => void): void {
  if (started === address) return;
  stopLegacy();
  started = address;

  let stopped = false;
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  const halt = () => {
    stopped = true;
    if (retry) clearTimeout(retry);
    socket?.terminate();
  };
  stop = halt;

  const saved = loadRead(address);
  const signals = [...saved.signals];
  let sealed = saved.sealed;
  let height = saved.coveredTo ?? 0;
  let seenInBlock = new Set(saved.seenAtCovered);
  let unreadable = 0;
  let resolveLoaded: () => void = () => {};
  loaded = new Promise((resolve) => { resolveLoaded = resolve; });
  if (saved.coveredTo !== null) {
    source = { signals: [...signals], sealed };
    build(Date.now());
    tickEveryHour(onUpdate);
    resolveLoaded();
    console.log(`[legacy] ${signals.length} signals read from ${LEGACY_FILE}, resuming at block ${height}`);
  }

  const startedAt = Date.now();
  let received = 0;
  const finish = (target: number) => {
    if (stopped) return;
    halt();
    if (received > 0 || saved.coveredTo === null) {
      saveRead(address, { coveredTo: Math.max(height, saved.coveredTo ?? 0), seenAtCovered: [...seenInBlock], sealed, signals });
      source = { signals: [...signals], sealed };
      build(Date.now());
      tickEveryHour(onUpdate);
      const skipped = unreadable > 0 ? `, ${unreadable} transactions could not be read` : '';
      console.log(`[legacy] read up to block ${target}: ${signals.length} signals (${received} new transactions in ${Math.round((Date.now() - startedAt) / 1000)} s${skipped}); ${data?.records.length ?? 0} with the generated ones`);
    }
    resolveLoaded();
    onUpdate();
  };

  /** Apunta lo que hizo una transacción. */
  const handle = async (action: ActionMessage['contractActions']) => {
    const tx = action.transaction;
    const block = tx.block;
    if (block.height !== height) seenInBlock = new Set();
    height = block.height;
    if (seenInBlock.has(tx.hash)) return;
    seenInBlock.add(tx.hash);
    received++;
    if (action.__typename !== 'ContractCall' || (tx.transactionResult && tx.transactionResult.status !== 'SUCCESS')) return;
    if (action.entryPoint === 'attestReceipt') sealed++;
    if (action.entryPoint !== 'submitPurchase') return;
    const found = await signalsOfTransaction(tx.raw, address);
    if (!found) {
      unreadable++;
      return;
    }
    found.forEach((units, n) => {
      signals.push({ id: `${block.height}:${tx.hash.slice(0, 16)}${n > 0 ? `:${n}` : ''}`, h: block.height, t: block.timestamp, units });
    });
    // Deshacer la transacción ocupa el proceso unos milisegundos: se cede el
    // turno para no dejar al servidor sin atender peticiones.
    await new Promise<void>((resolve) => { setImmediate(resolve); });
  };

  const connect = (target: number) => {
    if (stopped) return;
    const ws = socket = new WebSocket(indexer.indexerWS, 'graphql-transport-ws');
    let done = false;
    const fail = (why: unknown) => {
      if (stopped || done || socket !== ws) return;
      done = true;
      socket = null;
      ws.terminate();
      console.error('[legacy] reading interrupted, resuming in 30s:', why instanceof Error ? why.message : why);
      retry = setTimeout(() => connect(target), RETRY_MS);
    };
    // Las transacciones se procesan de una en una y en orden: mientras tanto
    // se pausa la conexión, para no acumular en memoria las que siguen llegando.
    let queue = Promise.resolve();
    ws.on('open', () => ws.send(JSON.stringify({ type: 'connection_init' })));
    ws.on('error', fail);
    ws.on('close', () => fail('connection closed'));
    ws.on('message', (raw) => {
      let message: { type?: string; payload?: { data?: ActionMessage } };
      try {
        message = JSON.parse(String(raw));
      } catch (err) {
        return fail(err);
      }
      if (message.type === 'ping') return ws.send(JSON.stringify({ type: 'pong' }));
      if (message.type === 'connection_ack') {
        return ws.send(JSON.stringify({
          id: '1', type: 'subscribe', payload: { query: SUBSCRIPTION, variables: { address, offset: { height } } },
        }));
      }
      if (message.type === 'error' || message.type === 'complete') return fail(message.type);
      const action = message.type === 'next' ? message.payload?.data?.contractActions : undefined;
      if (!action) return;
      ws.pause();
      queue = queue.then(async () => {
        if (stopped || done) return;
        await handle(action);
        if (height >= target) {
          done = true;
          finish(target);
        } else {
          ws.resume();
        }
      }).catch(fail);
    });
  };

  const begin = () => {
    if (stopped) return;
    latestHeight(indexer.indexer, address)
      .then((target) => {
        if (stopped) return;
        if (saved.coveredTo !== null && saved.coveredTo >= target) return finish(target);
        console.log(`[legacy] reading the previous contract's signals from block ${height} to ${target}`);
        connect(target);
      })
      .catch((err) => {
        console.error('[legacy] cannot read the latest transaction of the previous contract, retrying in 30s:', err instanceof Error ? err.message : err);
        retry = setTimeout(begin, RETRY_MS);
      });
  };
  begin();
}
