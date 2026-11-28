// Compras por periodo de tiempo. El contrato solo guarda contadores
// acumulados, pero cada transacción que lo toca queda en la cadena con su
// fecha y el estado en que dejó el contrato. Así que las compras de un
// periodo son la resta entre los contadores al final y al principio de ese
// periodo, sin tocar el contrato ni guardar nada en disco.
//
// El indexer no tiene ninguna consulta que liste ese historial (contractAction
// con un bloque concreto solo responde si hubo una transacción justo en ese
// bloque), pero sí una suscripción, contractActions, que emite todas las
// transacciones del contrato desde el bloque que se le pida y luego sigue
// emitiendo las nuevas en directo. El backend se suscribe al arrancar y
// guarda en memoria solo los contadores y la fecha de cada una.
//
// Lo mismo sirve para el directo de la web (cada transacción nueva se avisa
// en onLiveEvent, que GET /events reenvía al navegador) y para las series de
// las gráficas (readHistory, GET /history). Los cálculos están en series.ts.
//
// Recibir todo el historial tarda (cada transacción trae el estado entero del
// contrato, que crece con cada recibo): con unas miles de transacciones, más
// de diez minutos. Por eso lo ya leído se guarda en disco y, tras un
// reinicio, solo se piden las transacciones nuevas.
import { createHash } from 'node:crypto';
import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { createClient } from 'graphql-ws';
import WebSocket from 'ws';
import { ContractState, type ContractAddress } from '@midnight-ntwrk/compact-runtime';
import { ledger } from '../../contract/managed/aegis/contract/index.js';
import { ledgerCounts, unitsByDayEntries, type AegisState, type LedgerCounts } from './contract.js';
import type { NetworkConfig } from './config.js';
import {
  COUNTER_FIELDS, DAY_MS, HOUR_MS, RANGE_DAYS,
  buildHistory, campaignPublishedAt, compactSnapshots, dayUnitsFrom, deltaCounts, fromCounts, parseSnapshots, purchaseDates, purchaseDayOf,
  recentChanges, seededAfter, serializeSnapshots, toCounts,
  type Change, type Counts, type DayUnits, type History, type PurchaseDates, type Snapshot, type TimeRange,
} from './series.js';
import { crossTable, mergeRecords, parseRecords, serializeRecords, signalRecordOf, type CrossQuery, type CrossTable, type SignalRecord } from './crosses.js';

export { COUNTER_FIELDS };
export type { PurchaseDates, TimeRange };

// Al cargar el historial, las transacciones de las dos últimas horas se
// procesan una a una, como las que llegan en directo: así, nada más arrancar,
// ya se sabe qué hizo cada una de las más recientes (la lista de últimas
// señales que manda /events al conectarse).
const RECENT_MS = 2 * 60 * 60 * 1000;
const RECENT_LIMIT = 20;

// El historial guardado, en el directorio de trabajo (en Railway, el volumen
// /data, ver el Dockerfile), como la dirección del contrato.
// Rama experimental: su propio historial, separado del de main.
const HISTORY_FILE = `.history-${process.env['MIDNIGHT_NETWORK'] ?? 'local'}-experimental.json`;
// Los cruces señal a señal (ver crosses.ts), en su propio fichero.
const CROSSES_FILE = `.crosses-${process.env['MIDNIGHT_NETWORK'] ?? 'local'}-experimental.json`;
const SAVE_EVERY_MS = 60_000;
// Lo de hace más de dos días se guarda compactado por horas (ver compactSnapshots).
const KEEP_EXACT_MS = 2 * DAY_MS;

export function parseRange(value: string | null): TimeRange {
  return value && value in RANGE_DAYS ? value as TimeRange : '7d';
}

let snapshots: Snapshot[] = [];
// Lo que se sabe de cada señal (ver crosses.ts), apuntado al llegar su transacción.
let records: SignalRecord[] = [];
let newRecords: SignalRecord[] = [];
// Al reconectar, graphql-ws vuelve a pedir la suscripción con la misma
// variable de inicio, así que pueden repetirse transacciones ya recibidas.
let seen = new Set<string>();
let caughtUp: Promise<void> | null = null;
// true una vez recibido todo el historial anterior: a partir de ahí el
// último snapshot es el estado actual del contrato (ver latestCounters).
let isCaughtUp = false;
let trackedAddress: string | null = null;
// Estado (en hex) de la última transacción procesada, para leer de él las
// unidades por día de compra solo cuando se piden (ver currentDayUnits).
let lastStateHex: string | null = null;
// days null: ese estado no se pudo leer. Se recuerda también, para no volver
// a deshacerlo (ni a avisar en el log) con cada GET /history.
let dayUnitsCache: { stateHex: string; today: number; days: DayUnits | null; counts: LedgerCounts | null } | null = null;
// La lectura en curso del estado actual al indexer (ver ensureLastState).
let lastStateFetch: Promise<void> | null = null;
let disposeClient: (() => void) | null = null;

const SUBSCRIPTION = `
  subscription ($address: HexEncoded!, $offset: BlockOffset) {
    contractActions(address: $address, offset: $offset) {
      state
      transaction { block { height timestamp } }
    }
  }`;

/**
 * Lee los contadores de un estado del contrato y libera enseguida la
 * memoria del estado. ContractState vive en WebAssembly, fuera del heap de
 * JavaScript: el recolector de basura no ve lo que ocupa y casi nunca lo
 * libera por su cuenta. Sin el free(), unas mil transacciones superan 1 GB.
 */
// Lo que lee el catálogo de ofertas y no son contadores de /state: ofertas,
// cupones emitidos y canjeados, reseñas y tiendas registradas. Se apunta al
// leer cada estado; en directo, solo si cambia se avisa con 'action'.
let catalogMark = '';

function readCounters(stateHex: string): AegisState {
  const toFree: unknown[] = [];
  try {
    const contractState = ContractState.deserialize(new Uint8Array(Buffer.from(stateHex, 'hex')));
    toFree.push(contractState);
    const data = contractState.data;
    toFree.push(data);
    const l = ledger(data);
    const counters: Record<string, bigint> = {};
    for (const field of COUNTER_FIELDS) counters[field] = l[field];
    catalogMark = [
      l.campaignCount, l.coupons.size(), l.redeemedCoupons.size(), l.reviewed.size(), l.registeredStores.firstFree(),
    ].join(':');
    return counters as AegisState;
  } finally {
    // free() existe en tiempo de ejecución (lo genera wasm-bindgen), pero no
    // aparece en los tipos del paquete.
    for (const o of toFree) (o as { free?: () => void }).free?.();
  }
}

type ActionMessage = {
  contractActions: { state: string; transaction: { block: { height: number; timestamp: number } } };
};

/** Estado del contrato al conectarse a /events, con las últimas transacciones que cambiaron algo. */
export type LiveSnapshot = { contractAddress: string; height: number; timestamp: number; state: Counts; recent: Change[] };
/** Una transacción nueva que ha cambiado algún contador. */
export type LiveChange = Change & { contractAddress: string; state: Counts };
/** Una transacción nueva del contrato que cambia lo que lee el catálogo de ofertas (sin bloque ni hora). */
export type LiveAction = { contractAddress: string };
export type LiveEvent =
  | { type: 'snapshot'; data: LiveSnapshot }
  | { type: 'change'; data: LiveChange }
  | { type: 'action'; data: LiveAction };

const listeners = new Set<(event: LiveEvent) => void>();

/**
 * Avisa de cada transacción nueva que cambie algún contador ('change'), de
 * cada transacción que cambie lo que lee el catálogo de ofertas ('action':
 * aplicar a una oferta, canjear o reseñar no tocan los contadores de
 * /events) y de cuándo termina de cargarse el historial ('snapshot').
 * Devuelve cómo dejar de escuchar.
 */
export function onLiveEvent(listener: (event: LiveEvent) => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function emit(event: LiveEvent): void {
  for (const listener of listeners) {
    try {
      listener(event);
    } catch (err) {
      console.error('[history] live listener failed:', err);
    }
  }
}

const actionListeners = new Set<() => void>();

/**
 * Avisa de cada transacción del contrato que llega por la suscripción, cambie
 * o no algún contador (dar de alta una tienda o publicar una oferta no toca
 * ninguno). Sirve para olvidar lo que se guardó del estado anterior.
 * Devuelve cómo dejar de escuchar.
 */
export function onContractAction(listener: () => void): () => void {
  actionListeners.add(listener);
  return () => { actionListeners.delete(listener); };
}

function emitAction(): void {
  for (const listener of actionListeners) {
    try {
      listener();
    } catch (err) {
      console.error('[history] action listener failed:', err);
    }
  }
}

/** Lo que manda /events al conectarse, o null mientras se carga el historial. */
export function liveSnapshot(contractAddress: string): LiveSnapshot | null {
  const last = snapshots.at(-1);
  if (!isCaughtUp || trackedAddress !== contractAddress || !last) return null;
  return {
    contractAddress,
    height: last.height,
    timestamp: last.timestamp,
    state: toCounts(last.state),
    recent: recentChanges(snapshots, RECENT_LIMIT),
  };
}

/**
 * El historial guardado de este contrato, sin las transacciones de su último
 * bloque: así la suscripción vuelve a pedir ese bloque entero (puede tener
 * más de una) y sigue desde ahí. Vacío si no hay fichero o es de otro contrato.
 */
function loadSnapshots(contractAddress: string): Snapshot[] {
  try {
    const saved = parseSnapshots(readFileSync(HISTORY_FILE, 'utf8'));
    if (!saved || saved.contractAddress !== contractAddress || saved.snapshots.length === 0) return [];
    const lastHeight = saved.snapshots.at(-1)!.height;
    const loaded = saved.snapshots.filter((s) => s.height < lastHeight);
    console.log(`[history] ${loaded.length} snapshots read from ${HISTORY_FILE}, resuming at block ${lastHeight}`);
    return loaded;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`[history] cannot read ${HISTORY_FILE}, loading everything:`, err);
    return [];
  }
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

/** Compacta lo antiguo y guarda el historial en disco (de golpe, para no dejar nunca un fichero a medias). */
function saveSnapshots(contractAddress: string): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (trackedAddress !== contractAddress) return;
  snapshots = compactSnapshots(snapshots, Date.now() - KEEP_EXACT_MS);
  try {
    writeFileSync(`${HISTORY_FILE}.tmp`, serializeSnapshots(contractAddress, snapshots));
    renameSync(`${HISTORY_FILE}.tmp`, HISTORY_FILE);
  } catch (err) {
    console.error(`[history] cannot save ${HISTORY_FILE}:`, err);
  }
  flushRecords();
  try {
    writeFileSync(`${CROSSES_FILE}.tmp`, serializeRecords(contractAddress, records));
    renameSync(`${CROSSES_FILE}.tmp`, CROSSES_FILE);
  } catch (err) {
    console.error(`[history] cannot save ${CROSSES_FILE}:`, err);
  }
}

/** Junta las señales apuntadas desde la última vez (sin repetidas) con las de antes. */
function flushRecords(): void {
  if (newRecords.length === 0) return;
  records = mergeRecords(records, newRecords, Date.now());
  newRecords = [];
}

/** Las señales apuntadas de este contrato que se guardaron; vacío si no hay fichero o es de otro. */
function loadRecords(contractAddress: string): SignalRecord[] {
  try {
    return parseRecords(readFileSync(CROSSES_FILE, 'utf8'), contractAddress);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`[history] cannot read ${CROSSES_FILE}:`, err);
    return [];
  }
}

/** Guarda como mucho una vez por minuto, también mientras se carga el historial. */
function scheduleSave(contractAddress: string): void {
  saveTimer ??= setTimeout(() => saveSnapshots(contractAddress), SAVE_EVERY_MS);
}

const LATEST_ACTION = `
  query ($address: HexEncoded!) {
    contractAction(address: $address) {
      transaction { block { height } }
    }
  }`;

/** Bloque de la última transacción del contrato, preguntado al indexer por HTTP. */
async function latestActionHeight(indexer: string, contractAddress: string): Promise<number> {
  const res = await fetch(indexer, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: LATEST_ACTION, variables: { address: contractAddress } }),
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

const LATEST_STATE = `
  query ($address: HexEncoded!) {
    contractAction(address: $address) { state }
  }`;

/** Estado actual del contrato (en hex), preguntado al indexer por HTTP. */
export async function latestContractState(indexer: string, contractAddress: string): Promise<string> {
  const res = await fetch(indexer, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: LATEST_STATE, variables: { address: contractAddress } }),
    signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json() as { data?: { contractAction?: { state: string } | null }; errors?: { message: string }[] };
  const state = body.data?.contractAction?.state;
  if (!state) throw new Error(body.errors?.[0]?.message ?? `indexer answered ${res.status}`);
  return state;
}

/**
 * Asegura que hay un estado del que leer las fechas de compra. Lo normal es
 * que lo deje la suscripción: tras un reinicio vuelve a pedir el último
 * bloque guardado. Pero si el historial se da por cargado sin recibir
 * ninguna transacción (el indexer va por detrás del fichero guardado),
 * lastStateHex sigue en null hasta la próxima transacción, y sin esto
 * GET /history daría dates: null todo ese rato. Se pide una sola vez; si
 * falla, se vuelve a intentar en la siguiente petición.
 */
async function ensureLastState(indexer: string, contractAddress: string): Promise<void> {
  if (lastStateHex || trackedAddress !== contractAddress) return;
  lastStateFetch ??= latestContractState(indexer, contractAddress)
    .then((state) => {
      // Una transacción recibida mientras tanto es más reciente: no se pisa.
      if (trackedAddress === contractAddress) lastStateHex ??= state;
    })
    .catch((err) => {
      console.error('[history] cannot read the current contract state:', err instanceof Error ? err.message : err);
    })
    .finally(() => { lastStateFetch = null; });
  await lastStateFetch;
}

const TX_BY_IDENTIFIER = `
  query ($identifier: HexEncoded!) {
    transactions(offset: { identifier: $identifier }) { hash }
  }`;

/**
 * Hash de una transacción a partir de uno de sus identificadores. Al enviar,
 * la wallet devuelve un identificador (33 bytes, estable aunque la
 * transacción se combine con otras), pero los exploradores buscan por el
 * hash (32 bytes). El indexer puede ir unos segundos por detrás de la
 * confirmación, así que se reintenta un poco; si no aparece, null.
 */
export async function txHashByIdentifier(indexer: string, identifier: string, tries = 5): Promise<string | null> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(indexer, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: TX_BY_IDENTIFIER, variables: { identifier } }),
        signal: AbortSignal.timeout(10_000),
      });
      const body = await res.json() as { data?: { transactions?: { hash: string }[] } };
      const hash = body.data?.transactions?.[0]?.hash;
      if (hash) return hash;
    } catch {
      // Fallo puntual del indexer: se vuelve a intentar.
    }
    if (i < tries - 1) await new Promise((r) => setTimeout(r, 2000));
  }
  return null;
}

/**
 * Empieza a seguir el historial del contrato. La promesa se resuelve cuando
 * ya ha llegado todo el historial anterior. La suscripción no avisa de
 * cuándo termina de ponerse al día, así que al empezar se pregunta al
 * indexer cuál es la última transacción del contrato y se espera a recibir
 * hasta ella (un rato sin recibir nada no basta: Blockfrost puede tardar más
 * entre envíos). Se puede llamar varias veces, solo se suscribe una por
 * contrato: si cambia la dirección (se desplegó uno nuevo), se descarta el
 * historial anterior y se empieza de cero.
 */
export function trackContractHistory(
  indexer: Pick<NetworkConfig, 'indexer' | 'indexerWS'>,
  contractAddress: ContractAddress,
): Promise<void> {
  if (caughtUp && trackedAddress === contractAddress) return caughtUp;

  disposeClient?.();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  trackedAddress = contractAddress;
  snapshots = loadSnapshots(contractAddress);
  records = loadRecords(contractAddress);
  newRecords = [];
  lastStateHex = null;
  dayUnitsCache = null;
  lastStateFetch = null;
  seen = new Set();
  isCaughtUp = false;

  caughtUp = new Promise((resolve) => {
    let targetHeight: number | null = null;
    // Al cargar el historial anterior, deserializar el estado de cada
    // transacción bloquea el proceso varios minutos (son miles y el estado
    // crece con cada recibo). Para los informes por periodos basta con el
    // estado al final de cada hora, así que se guarda la última recibida
    // (`pending`) y solo se procesa cuando llega una de otra hora. Las de la
    // última media hora (RECENT_MS) y, una vez al día, cada transacción
    // nueva se procesan al momento.
    let pending: ActionMessage['contractActions'] | null = null;
    // Si se ha descartado alguna transacción desde la última guardada: la
    // siguiente que se guarde no es la justo posterior (ver Snapshot.exact).
    let dropped = false;
    const processPending = (): Snapshot | null => {
      if (!pending) return null;
      const { state, transaction: { block } } = pending;
      const counters = readCounters(state);
      lastStateHex = state;
      // Si se sabe qué hizo esta transacción sola (la anterior es la justo
      // anterior en la cadena), se apunta la señal para los cruces.
      const prev = snapshots.at(-1);
      if (!dropped && prev) {
        const id = `${block.height}:${createHash('sha256').update(state).digest('hex').slice(0, 16)}`;
        const record = signalRecordOf(id, block.timestamp, counters, prev.state);
        if (record) newRecords.push(record);
      }
      const snapshot: Snapshot = {
        height: block.height,
        timestamp: block.timestamp,
        state: counters,
        seeded: seededAfter(snapshots.at(-1), counters),
        exact: !dropped,
      };
      snapshots.push(snapshot);
      pending = null;
      dropped = false;
      scheduleSave(contractAddress);
      return snapshot;
    };
    const checkCaughtUp = () => {
      if (isCaughtUp || targetHeight === null || trackedAddress !== contractAddress) return;
      const lastHeight = pending?.transaction.block.height ?? snapshots.at(-1)?.height;
      if (lastHeight === undefined || lastHeight < targetHeight) return;
      processPending();
      isCaughtUp = true;
      saveSnapshots(contractAddress);
      console.log(`[history] caught up: ${snapshots.length} snapshots loaded`);
      const snapshot = liveSnapshot(contractAddress);
      if (snapshot) emit({ type: 'snapshot', data: snapshot });
      resolve();
    };
    const fetchTarget = () => {
      if (trackedAddress !== contractAddress) return;
      latestActionHeight(indexer.indexer, contractAddress)
        .then((height) => { targetHeight = height; checkCaughtUp(); })
        .catch((err) => {
          console.error('[history] cannot read the latest contract transaction, retrying in 5s:', err instanceof Error ? err.message : err);
          setTimeout(fetchTarget, 5000);
        });
    };

    // Si se corta la conexión, graphql-ws reintenta solo. Al reconectar se
    // pide desde el bloque siguiente al último recibido, para no duplicar.
    const client = createClient({ url: indexer.indexerWS, webSocketImpl: WebSocket, retryAttempts: Infinity, lazy: false });
    disposeClient = () => { void client.dispose(); };
    let resubscribing = false;
    const subscribe = () => {
      if (trackedAddress !== contractAddress) return;
      // Al volver a suscribirse se sigue desde el bloque siguiente al último
      // guardado: si ese bloque tenía más transacciones, la siguiente ya no es
      // la justo posterior (no se apunta como señal sola para los cruces).
      if (resubscribing && snapshots.length > 0) dropped = true;
      resubscribing = true;
      const last = snapshots.at(-1);
      client.subscribe<ActionMessage>(
        { query: SUBSCRIPTION, variables: { address: contractAddress, offset: { height: last ? last.height + 1 : 0 } } },
        {
          next: ({ data }) => {
            if (!data || trackedAddress !== contractAddress) return;
            const action = data.contractActions;
            const { state, transaction: { block } } = action;
            const key = `${block.height}:${createHash('sha256').update(state).digest('hex')}`;
            if (seen.has(key)) return;
            seen.add(key);
            emitAction();
            if (isCaughtUp) {
              // En directo: cada transacción nueva, al momento, y se avisa si
              // ha cambiado algo (sellar un recibo o dar de alta una tienda no
              // toca ningún contador).
              pending = action;
              const markBefore = catalogMark;
              const snapshot = processPending()!;
              const delta = deltaCounts(snapshot.state, snapshots.at(-2)?.state ?? snapshot.state);
              if (Object.keys(delta).length > 0) {
                emit({ type: 'change', data: { contractAddress, height: snapshot.height, timestamp: snapshot.timestamp, state: toCounts(snapshot.state), delta } });
              }
              // Solo lo que cambia el catálogo (solicitud, canje, reseña, oferta,
              // alta de tienda): un aviso por cada sellado o señal serviría para
              // clasificar todas las transacciones al segundo y enlazar la caja
              // con lo que viene después.
              if (catalogMark !== markBefore) emit({ type: 'action', data: { contractAddress } });
              return;
            }
            if (block.timestamp >= Date.now() - RECENT_MS) {
              processPending();
              pending = action;
              processPending();
            } else {
              const hourOf = (ts: number) => Math.floor(ts / HOUR_MS);
              if (pending && hourOf(pending.transaction.block.timestamp) !== hourOf(block.timestamp)) processPending();
              else if (pending) dropped = true;
              pending = action;
            }
            checkCaughtUp();
          },
          error: (err) => {
            console.error('[history] subscription error, retrying in 5s', err);
            setTimeout(subscribe, 5000);
          },
          complete: () => setTimeout(subscribe, 5000),
        },
      );
    };
    subscribe();
    fetchTarget();
  });
  return caughtUp;
}

/**
 * Cuándo se publicó cada oferta (ver campaignPublishedAt), con las
 * instantáneas de la memoria. Mientras el historial se carga, ninguna.
 */
export function campaignDates(contractAddress: string, count: number): (number | null)[] {
  if (trackedAddress !== contractAddress || !isCaughtUp) return Array.from({ length: count }, () => null);
  return campaignPublishedAt(snapshots, count);
}

/**
 * Contadores actuales del contrato, sacados de la memoria: la suscripción
 * recibe cada transacción nueva al momento, así que el último snapshot es
 * el estado actual sin tener que pedirlo al indexer y deserializarlo (que
 * es pesado y bloquea el proceso). null mientras aún se está cargando el
 * historial anterior: entonces quien llama debe leerlo del indexer.
 */
export function latestCounters(contractAddress: string): AegisState | null {
  if (!isCaughtUp || trackedAddress !== contractAddress) return null;
  return snapshots.at(-1)?.state ?? null;
}

/**
 * Unidades por día de compra del estado actual (unitsByDay), con los días
 * que se sirven (ver dayUnitsFrom). No hace falta historial: el mapa ya es
 * acumulado y va por día de compra, así que basta el último estado. Se lee
 * solo cuando cambia el estado o el día, no con cada transacción: deshacer
 * el estado entero para cada una frenaría la carga del historial.
 */
function currentDayUnits(now: number): { days: DayUnits | null; counts: LedgerCounts | null } {
  if (!lastStateHex) return { days: null, counts: null };
  const today = purchaseDayOf(now);
  if (dayUnitsCache?.stateHex === lastStateHex && (dayUnitsCache.today === today || !dayUnitsCache.days)) return dayUnitsCache;
  const toFree: unknown[] = [];
  try {
    const contractState = ContractState.deserialize(new Uint8Array(Buffer.from(lastStateHex, 'hex')));
    toFree.push(contractState);
    const data = contractState.data;
    toFree.push(data);
    // Los recuentos (señales publicadas, cupones...) salen del mismo estado ya deshecho.
    let counts: LedgerCounts | null = null;
    try {
      counts = ledgerCounts(ledger(data));
    } catch (err) {
      console.error('[history] cannot read the ledger counts:', err instanceof Error ? err.message : err);
    }
    const days = dayUnitsFrom(unitsByDayEntries(data), today);
    dayUnitsCache = { stateHex: lastStateHex, today, days, counts };
    return dayUnitsCache;
  } catch (err) {
    // Un contrato recompilado con otro orden de campos: mejor sin fechas que sin historial.
    console.error('[history] cannot read unitsByDay:', err instanceof Error ? err.message : err);
    dayUnitsCache = { stateHex: lastStateHex, today, days: null, counts: null };
    return dayUnitsCache;
  } finally {
    for (const o of toFree) (o as { free?: () => void }).free?.();
  }
}

export type PeriodStates = {
  range: TimeRange;
  /** Compras dentro del periodo elegido, las mismas que cuenta el mercado (ver buildHistory). */
  current: AegisState;
  /**
   * Las del periodo anterior de la misma duración, para comparar, o null si no
   * se puede: el contrato aún no existía en todo ese periodo, o en alguno de
   * los dos hay una carga de datos de demo, que falsearía la comparación (la
   * misma regla que la web, ver periodFigures).
   */
  previous: AegisState | null;
  /**
   * Unidades por fecha de compra en el periodo y en el anterior, solo de
   * quien compartió la fecha; null si no se pudieron leer.
   */
  dates: PurchaseDates | null;
};

/**
 * true cuando el historial está cargado; false si no termina en `waitMs`:
 * tras un reinicio puede tardar mucho (cada transacción del bot lo alarga) y
 * quien llama no debe quedarse esperando todo ese rato.
 */
async function waitForHistory(
  indexer: Pick<NetworkConfig, 'indexer' | 'indexerWS'>,
  contractAddress: ContractAddress,
  waitMs: number,
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const ready = await Promise.race([
    trackContractHistory(indexer, contractAddress).then(() => true),
    new Promise<false>((resolve) => { timer = setTimeout(() => resolve(false), waitMs); }),
  ]);
  clearTimeout(timer);
  return ready;
}

/** null si el historial no termina de cargarse en `waitMs` (ver waitForHistory). */
export async function readPeriodStates(
  indexer: Pick<NetworkConfig, 'indexer' | 'indexerWS'>,
  contractAddress: ContractAddress,
  range: TimeRange,
  waitMs: number,
): Promise<PeriodStates | null> {
  const history = await readHistory(indexer, contractAddress, range, waitMs);
  if (!history) return null;
  const { totals, demo } = history;
  return {
    range,
    current: fromCounts(totals.current),
    previous: totals.previous && demo.current === '0' && demo.previous === '0' ? fromCounts(totals.previous) : null,
    dates: history.dates,
  };
}

/**
 * GET /history: la serie del periodo y, aparte, lo comprado por fecha de
 * compra y los recuentos del estado actual (null si no se pudieron leer).
 * Los recuentos van aquí y no en /state porque el directo (/events)
 * sustituye el estado del navegador con solo los contadores.
 */
export type HistoryResponse = History & { dates: PurchaseDates | null; ledger: LedgerCounts | null };

/**
 * Serie del periodo para las gráficas (ver buildHistory) y las unidades por
 * fecha de compra del periodo y del anterior (ver purchaseDates), o null si
 * el historial aún se carga.
 */
export async function readHistory(
  indexer: Pick<NetworkConfig, 'indexer' | 'indexerWS'>,
  contractAddress: ContractAddress,
  range: TimeRange,
  waitMs: number,
): Promise<HistoryResponse | null> {
  if (!await waitForHistory(indexer, contractAddress, waitMs)) return null;
  await ensureLastState(indexer.indexer, contractAddress);
  const now = Date.now();
  const { days, counts } = currentDayUnits(now);
  return { ...buildHistory(snapshots, range, now), dates: days ? purchaseDates(days, range, now) : null, ledger: counts };
}

/**
 * GET /crosses: el cruce de dos dimensiones (o el reparto de una) en el
 * periodo, contado señal a señal (ver crosses.ts), o null si el historial
 * aún se carga.
 */
export async function readCrosses(
  indexer: Pick<NetworkConfig, 'indexer' | 'indexerWS'>,
  contractAddress: ContractAddress,
  query: CrossQuery,
  waitMs: number,
): Promise<CrossTable | null> {
  if (!await waitForHistory(indexer, contractAddress, waitMs)) return null;
  flushRecords();
  const now = Date.now();
  // El principio, en un día entero (UTC): así una señal no entra ni sale del
  // periodo en un instante exacto que permita aislarla comparando respuestas.
  const from = Math.floor((now - RANGE_DAYS[query.range] * DAY_MS) / DAY_MS) * DAY_MS;
  return crossTable(records, query, from, now);
}
