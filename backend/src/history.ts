// Compras por periodo de tiempo. El contrato solo guarda contadores
// acumulados, pero cada transacción que lo toca queda en la cadena con su
// fecha y el estado en que dejó el contrato. Así que lo que hizo cada una es
// la resta entre sus contadores y los de la anterior, sin tocar el contrato;
// series.ts lo lleva a su día de compra (ver addContribution).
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
import { getStorePublicKey, ledgerCounts, unitsByDayEntries, type AegisState, type LedgerCounts, type StoreId } from './contract.js';
import { isRetiredOffer } from './retiredOffers.js';
import { toHex } from '../../contract/receipt.js';
import { legacyContract, type NetworkConfig } from './config.js';
import {
  BAND_COUNTERS, COUNTER_FIELDS, DAY_MS, HOUR_MS, RANGE_DAYS,
  buildHistory, campaignPublishedAt, compactSnapshots, couponMarks, laterThan, datedDelta, dayMapOf, deltaCounts, fromCounts, mergeTables, ownDayTables, parseSnapshots,
  periodDays, previousAsOf, purchaseDates, purchaseDayStart, recentChanges, seededAfter, serializeSnapshots, toCounts, ZERO_COUNTERS,
  type Change, type Counts, type DatedUnits, type DayTable, type History, type HistorySource, type Published, type PurchaseDates, type Snapshot, type TimeRange,
} from './series.js';
import { MIN_SIGNALS, crossTable, mergeRecords, parseRecordsFile, serializeRecords, signalRecordOf, type CrossQuery, type CrossTable, type SignalRecord } from './crosses.js';
import { addLedgerCounts, isSeedChange, recordContribution, mergeRecent, mergeSnapshots, overLegacy, type LegacyData } from './legacy.js';
import { legacyData, legacyLoaded, startLegacy } from './legacyChain.js';
import { marketDays, marketNow, marketPeriod, signalDays, withChain, type ChainCoupons, type Market, type MarketDays, type RealOffer, type SignalDays } from './legacyMarket.js';
import type { CampaignJSON } from '../../contract/offer.js';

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
// Estado (en hex) de la última transacción procesada, para leer de él los
// recuentos del ledger solo cuando se piden (ver currentLedgerCounts).
let lastStateHex: string | null = null;
// counts null: ese estado no se pudo leer. Se recuerda también, para no volver
// a deshacerlo (ni a avisar en el log) con cada GET /history.
let ledgerCountsCache: { stateHex: string; counts: LedgerCounts | null } | null = null;
// unitsByDay tras la última transacción procesada (clave día * 32 +
// subcategoría): lo que suma cada una es la diferencia (ver Snapshot.dated).
let lastDayMap = new Map<bigint, bigint>();
// La lectura en curso del estado actual al indexer (ver ensureLastState).
let lastStateFetch: Promise<void> | null = null;
let disposeClient: (() => void) | null = null;

// --- La base: el historial del contrato anterior (ver legacy.ts) ---
//
// En preprod, las señales del contrato anterior hacen de base de este: sus
// contadores se suman a los de este (sin sus cargas de datos de demo, que la
// base sustituye), sus instantáneas van delante en las series y sus señales
// entran en los cruces. Todo lo que sirve este módulo (/state, /events,
// /history, /crosses y lo que lee el agente) sale del mismo conjunto. Sin
// base (en local, o con LEGACY_HISTORY=off), todo queda como estaba.

/**
 * La base de un contrato: null si no lleva (ver legacyContract; tampoco si
 * el contrato es el propio anterior) y 'loading' mientras se lee de la
 * cadena por primera vez, sin nada guardado.
 */
function legacyFor(contractAddress: string): LegacyData | 'loading' | null {
  const address = legacyContract();
  if (!address || address === contractAddress) return null;
  return legacyData() ?? 'loading';
}

// Las instantáneas y las señales de la base y las propias ya juntas: se
// rehacen solo cuando cambia alguna de las dos listas.
let mergedSnapshots: { own: Snapshot[]; length: number; base: LegacyData; merged: Snapshot[] } | null = null;
let mergedRecords: { own: SignalRecord[]; base: LegacyData; merged: SignalRecord[] } | null = null;

/** Las instantáneas que se sirven: las propias sobre la base, si la hay. */
function servedSnapshots(base: LegacyData | null): readonly Snapshot[] {
  if (!base) return snapshots;
  if (mergedSnapshots?.own !== snapshots || mergedSnapshots.length !== snapshots.length || mergedSnapshots.base !== base) {
    mergedSnapshots = { own: snapshots, length: snapshots.length, base, merged: mergeSnapshots(base.snapshots, snapshots) };
  }
  return mergedSnapshots.merged;
}

// Lo comprado por día de compra (ver series.ts): el del contrato propio sale
// de sus instantáneas, y se rehace solo cuando cambian; lo que se sirve
// junta el propio con la base.
let ownTables: { own: Snapshot[]; length: number; tables: { table: DayTable; demo: DayTable; log: Published[] } } | null = null;
let servedTables: { own: { table: DayTable; demo: DayTable; log: Published[] }; base: LegacyData | null; source: HistorySource } | null = null;

/**
 * Lo que se cuenta por día de compra: con base, la base más lo propio sin sus
 * cargas de demo (la base las sustituye); sin ella, lo propio con las cargas,
 * que se dicen aparte (History.demo). Lo publicado después de un instante
 * (para comparar periodos a igual madurez) sale de las mismas aportaciones.
 */
function servedSource(base: LegacyData | null): HistorySource {
  if (ownTables?.own !== snapshots || ownTables.length !== snapshots.length) {
    ownTables = { own: snapshots, length: snapshots.length, tables: ownDayTables(snapshots) };
  }
  const own = ownTables.tables;
  if (servedTables?.own !== own || servedTables.base !== base) {
    const since = servedSnapshots(base)[0]?.timestamp ?? null;
    const ownLog = base ? own.log.filter((p) => !p.contribution.seed) : own.log;
    const ownAfter = (time: number) => laterThan(ownLog, time).map((p) => p.contribution);
    const source: HistorySource = base
      ? {
        table: mergeTables(base.table, own.table), demo: null, since,
        publishedAfter: (time) => [...laterThan(base.records, time).map(recordContribution), ...ownAfter(time)],
      }
      : { table: mergeTables(own.table, own.demo), demo: own.demo, since, publishedAfter: ownAfter };
    servedTables = { own, base, source };
  }
  return servedTables.source;
}

/** Las señales que se cruzan: las de la base y las propias, por orden de tiempo. */
function servedRecords(base: LegacyData | null): readonly SignalRecord[] {
  if (!base) return records;
  if (mergedRecords?.own !== records || mergedRecords.base !== base) {
    mergedRecords = { own: records, base, merged: [...base.records, ...records].sort((a, b) => a.t - b.t) };
  }
  return mergedRecords.merged;
}

/** Al terminar de leer la base (o lo nuevo de ella): quien esté en /events recibe el estado otra vez. */
function onLegacyUpdate(): void {
  if (!trackedAddress) return;
  const snapshot = liveSnapshot(trackedAddress);
  if (snapshot) emit({ type: 'snapshot', data: snapshot });
}

/**
 * Contadores leídos del indexer (lo que sirve /state mientras el historial
 * propio aún se carga) puestos sobre la base, si la hay. null mientras la
 * base se lee por primera vez: aún no hay nada coherente que servir.
 */
export function overLegacyBase(contractAddress: string, state: AegisState): AegisState | null {
  const base = legacyFor(contractAddress);
  if (base === 'loading') return null;
  if (!base) return state;
  // Lo que sumaron las cargas de demo, si el historial guardado ya lo sabe.
  const seeded = trackedAddress === contractAddress ? snapshots.at(-1)?.seeded ?? ZERO_COUNTERS : ZERO_COUNTERS;
  return overLegacy(base.totals, state, seeded);
}

// --- El mercado generado (ver legacyMarket.ts) ---
//
// Solo con base: tiendas, ofertas, solicitudes y canjes colgados de sus
// señales. Lo sirven /history (bloque `market`) y /campaigns (el extra de
// solicitudes de cada oferta real), del mismo cálculo.

/** Una oferta como la sirve /campaigns: la del contrato y, si el historial la sabe, cuándo se publicó. */
export type CampaignWithDate = CampaignJSON & { publishedAt?: number };

/** Clave pública (hex) de una tienda de demo; vacía si este servidor no tiene su clave. */
function demoStoreKey(id: StoreId): string {
  try {
    return toHex(getStorePublicKey(id));
  } catch {
    return '';
  }
}

/** Las ofertas reales que cuenta el mercado: las que enseña el catálogo (sin las de muestra de antes, ver retiredOffers.ts). */
const toReal = (campaigns: readonly CampaignWithDate[]): RealOffer[] => campaigns
  .filter((c) => !isRetiredOffer(c, demoStoreKey))
  .map((c) => ({ id: c.id, store: c.store, condition: c.condition, discount: c.discount, expiry: c.expiry, publishedAt: c.publishedAt ?? null }));

// Las señales de la base por día se montan una vez por base; el mercado de
// ahora, una vez por minuto (y cuando cambian las ofertas reales). Con el
// minuto hacia abajo: entre dos peticiones nunca sale menos.
const MARKET_STEP_MS = 60_000;
const baseSignals = new WeakMap<LegacyData, SignalDays>();
let marketCache: { base: LegacyData; offers: string; until: number; days: MarketDays } | null = null;

function signalDaysOf(base: LegacyData): SignalDays {
  let days = baseSignals.get(base);
  if (!days) baseSignals.set(base, days = signalDays(base.records));
  return days;
}

/** El mercado hasta ahora (sin lo real sin fecha) con esas ofertas reales. */
function marketNowFor(base: LegacyData, campaigns: readonly CampaignWithDate[], now: number): MarketDays {
  const real = toReal(campaigns);
  const offers = JSON.stringify(real);
  const until = Math.floor(now / MARKET_STEP_MS) * MARKET_STEP_MS;
  if (marketCache?.base !== base || marketCache.offers !== offers || marketCache.until !== until) {
    marketCache = { base, offers, until, days: marketDays(signalDaysOf(base), real, until) };
  }
  return marketCache.days;
}

/**
 * Las ofertas de /campaigns con su extra de solicitudes generadas sumado a
 * las de la cadena (`applicationsOnChain`, las de la cadena solas). Sin base,
 * como vienen.
 */
export function campaignsWithMarket<T extends CampaignWithDate>(contractAddress: string, campaigns: readonly T[]): (T & { applicationsOnChain?: number })[] {
  const base = legacyFor(contractAddress);
  if (!base || base === 'loading') return [...campaigns];
  const { extra } = marketNowFor(base, campaigns, Date.now());
  return campaigns.map((c) => ({ ...c, applications: c.applications + (extra.get(c.id) ?? 0), applicationsOnChain: c.applications }));
}

// Las marcas de cupones de las instantáneas propias, rehechas solo cuando cambia la lista.
let couponMarksCache: { own: Snapshot[]; length: number; marks: ChainCoupons[] } | null = null;

/**
 * Cuándo se emitieron y canjearon los cupones de la cadena (ver
 * couponMarks). Si el estado actual cuenta más de los que saben las
 * instantáneas (un historial guardado por una versión anterior que no ha
 * recibido ninguna transacción desde entonces), lo que falta va a la hora de
 * la última instantánea: el estado actual es el que dejó esa transacción.
 */
function chainCoupons(counts: LedgerCounts | null, now: number): ChainCoupons[] {
  if (couponMarksCache?.own !== snapshots || couponMarksCache.length !== snapshots.length) {
    couponMarksCache = { own: snapshots, length: snapshots.length, marks: couponMarks(snapshots) };
  }
  const marks = couponMarksCache.marks;
  if (!counts) return marks;
  const known = marks.reduce((s, m) => [s[0]! + m.issued, s[1]! + m.redeemed], [0, 0]);
  const issued = Number(counts.couponsIssued) - known[0]!;
  const redeemed = Number(counts.couponsRedeemed) - known[1]!;
  if (issued <= 0 && redeemed <= 0) return marks;
  return [...marks, { t: snapshots.at(-1)?.timestamp ?? now, issued: Math.max(0, issued), redeemed: Math.max(0, redeemed) }];
}

/**
 * El bloque `market` de /history: el periodo (los mismos días que las
 * cifras, ver periodDays) con lo real de la cadena encima, cada cupón en su
 * día, y el anterior con lo que se sabía hace un periodo (ver previousAsOf).
 */
function servedMarket(base: LegacyData, history: History, campaigns: readonly CampaignWithDate[], counts: LedgerCounts | null, now: number): Market {
  const { firstDay, lastDay, previousFirstDay } = periodDays(history.since, history.range, now);
  const stores = Number(counts?.stores ?? 0);
  const coupons = chainCoupons(counts, now);
  const days = withChain(marketNowFor(base, campaigns, now), { stores, coupons });
  const count = lastDay - firstDay + 1;
  const asOf = previousAsOf(now, count);
  const before = () => withChain(marketDays(signalDaysOf(base), toReal(campaigns), asOf), { stores, coupons: coupons.filter((c) => c.t < asOf) });
  return {
    current: marketPeriod(days, firstDay, lastDay, history.signals.current),
    previous: previousFirstDay !== null && history.signals.previous
      ? marketPeriod(before(), previousFirstDay, firstDay - 1, history.signals.previous)
      : null,
    ...marketNow(days),
  };
}

/**
 * Si /history sirve el mercado generado para este contrato (solo con base,
 * ver legacyFor): si no, no hace falta leer las ofertas para él.
 */
export function servesMarket(contractAddress: string): boolean {
  return legacyFor(contractAddress) !== null;
}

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
// leer cada estado; en directo, solo si cambia se avisa con 'action'. Vacía
// mientras no se sabe (tras un reinicio sin recibir ninguna transacción, hasta
// leer el estado actual): entonces no se compara con nada ni se avisa.
let catalogMark = '';
// Recibos ya usados (usedReceipts) tras la última transacción procesada, o
// null si no se sabe: cada señal usa exactamente uno (ver signalRecordOf).
let lastUsedReceipts: bigint | null = null;

/**
 * Lo que se lee de un estado: contadores, la marca del catálogo, los recibos
 * usados y, si se pidió, las entradas de unitsByDay (null si no se pudieron leer).
 */
type LedgerRead = {
  counters: AegisState;
  catalog: string;
  usedReceipts: bigint;
  /** Cupones emitidos y canjeados (ver Snapshot.coupons). */
  coupons: [number, number];
  days?: [bigint, bigint][] | null;
};

/**
 * `wantDays`: si, a la vista de los contadores, hace falta leer también
 * unitsByDay (es leer el mapa entero, así que solo cuando ha cambiado).
 */
function readLedger(stateHex: string, wantDays?: (counters: AegisState) => boolean): LedgerRead {
  const toFree: unknown[] = [];
  try {
    const contractState = ContractState.deserialize(new Uint8Array(Buffer.from(stateHex, 'hex')));
    toFree.push(contractState);
    const data = contractState.data;
    toFree.push(data);
    const l = ledger(data);
    const counters: Record<string, bigint> = {};
    for (const field of COUNTER_FIELDS) counters[field] = l[field];
    const catalog = [
      l.campaignCount, l.coupons.size(), l.redeemedCoupons.size(), l.reviewed.size(), l.registeredStores.firstFree(),
    ].join(':');
    const read: LedgerRead = {
      counters: counters as AegisState, catalog, usedReceipts: l.usedReceipts.size(), coupons: [Number(l.coupons.size()), Number(l.redeemedCoupons.size())],
    };
    if (wantDays?.(read.counters)) {
      try {
        read.days = unitsByDayEntries(data);
      } catch (err) {
        // Un contrato recompilado con otro orden de campos: esas unidades cuentan como sin fecha.
        console.error('[history] cannot read unitsByDay:', err instanceof Error ? err.message : err);
        read.days = null;
      }
    }
    return read;
  } finally {
    // free() existe en tiempo de ejecución (lo genera wasm-bindgen), pero no
    // aparece en los tipos del paquete.
    for (const o of toFree) (o as { free?: () => void }).free?.();
  }
}

/** Identificador de una transacción para los cruces: bloque y huella del estado en que dejó el contrato. */
function recordId(height: number, stateHex: string): string {
  return `${height}:${createHash('sha256').update(stateHex).digest('hex').slice(0, 16)}`;
}

// Hasta qué bloque se han mirado todas las transacciones para apuntar las
// señales de los cruces (null: ninguno). Se guarda con ellas.
let coveredTo: number | null = null;
// Si ya terminó el relleno de este arranque (ver backfillCrosses), y si en
// directo se ha perdido alguna transacción desde entonces.
let backfillDone = false;
let liveGap = false;
let stopBackfill: (() => void) | null = null;

/**
 * Relleno de los cruces. Al ponerse al día, el historial solo procesa la
 * última transacción de cada hora (ver trackContractHistory), así que las
 * señales de horas con varias transacciones no se apuntan. Esto vuelve a
 * pedir al indexer todas las transacciones desde `coveredTo` hasta `target`
 * (el bloque con el que se dio por cargado el historial) y las procesa todas,
 * una a una, solo para apuntar señales: no guarda instantáneas. Una vez por
 * arranque y en segundo plano: tras cada transacción se pausa la conexión y
 * se cede el turno, para no dejar al servidor sin atender peticiones (y sin
 * acumular en memoria estados que llegan más deprisa de lo que se leen).
 * Habla el protocolo graphql-transport-ws directamente (graphql-ws no deja
 * pausar). Si se corta, sigue desde la última procesada a los 30 s.
 */
function backfillCrosses(indexerWS: string, contractAddress: string, target: number): void {
  if (coveredTo !== null && coveredTo >= target) {
    backfillDone = true;
    return;
  }
  let stopped = false;
  let socket: WebSocket | null = null;
  let retry: ReturnType<typeof setTimeout> | null = null;
  stopBackfill = () => {
    stopped = true;
    if (retry) clearTimeout(retry);
    socket?.terminate();
  };
  // La última procesada: sus contadores y recibos usados, su bloque y las
  // transacciones ya vistas de ese bloque (al reanudar se vuelve a pedir).
  let prev: LedgerRead | null = null;
  let height = coveredTo ?? 0;
  let seenInBlock = new Set<string>();
  const startedAt = Date.now();
  let processed = 0;

  const finish = () => {
    stopBackfill?.();
    stopBackfill = null;
    if (trackedAddress !== contractAddress) return;
    backfillDone = true;
    coveredTo = Math.max(coveredTo ?? 0, target);
    crossesDirty = true;
    saveSnapshots(contractAddress);
    console.log(`[history] crosses backfilled up to block ${target}: ${processed} transactions in ${Math.round((Date.now() - startedAt) / 1000)} s`);
  };

  const connect = () => {
    if (stopped || trackedAddress !== contractAddress) return;
    const ws = socket = new WebSocket(indexerWS, 'graphql-transport-ws');
    const fail = (why: unknown) => {
      if (stopped || socket !== ws) return;
      socket = null;
      ws.terminate();
      console.error('[history] crosses backfill interrupted, resuming in 30s:', why instanceof Error ? why.message : why);
      retry = setTimeout(connect, 30_000);
    };
    ws.on('open', () => ws.send(JSON.stringify({ type: 'connection_init' })));
    ws.on('error', fail);
    ws.on('close', () => fail('connection closed'));
    ws.on('message', (raw) => {
      let message: { type?: string; payload?: { data?: ActionMessage; message?: string } | { message?: string }[] };
      try {
        message = JSON.parse(String(raw));
      } catch (err) {
        return fail(err);
      }
      if (message.type === 'ping') return ws.send(JSON.stringify({ type: 'pong' }));
      if (message.type === 'connection_ack') {
        return ws.send(JSON.stringify({
          id: '1', type: 'subscribe', payload: { query: SUBSCRIPTION, variables: { address: contractAddress, offset: { height } } },
        }));
      }
      if (message.type === 'error' || message.type === 'complete') return fail(message.type);
      if (message.type !== 'next') return;
      const action = (message.payload as { data?: ActionMessage }).data?.contractActions;
      if (!action) return;
      const { state, transaction: { block } } = action;
      const id = recordId(block.height, state);
      if (block.height === height && seenInBlock.has(id)) return;
      ws.pause();
      try {
        const read = readLedger(state);
        if (prev) {
          const record = signalRecordOf(id, block.timestamp, read.counters, prev.counters, read.usedReceipts - prev.usedReceipts);
          if (record) newRecords.push(record);
        }
        prev = read;
        processed++;
      } catch (err) {
        // Un estado que no se puede leer: la siguiente no sería seguida.
        console.error('[history] crosses backfill cannot read a state:', err instanceof Error ? err.message : err);
        prev = null;
      }
      if (block.height !== height) seenInBlock = new Set();
      height = block.height;
      seenInBlock.add(id);
      if (height >= target) return finish();
      setImmediate(() => { if (!stopped) ws.resume(); });
    });
  };
  console.log(`[history] backfilling crosses from block ${height} to ${target}`);
  connect();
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
  const base = legacyFor(contractAddress);
  if (base === 'loading') return null;
  const recent = recentChanges(snapshots, RECENT_LIMIT);
  return {
    contractAddress,
    height: last.height,
    timestamp: last.timestamp,
    state: toCounts(base ? overLegacy(base.totals, last.state, last.seeded) : last.state),
    // Con base, también sus últimas señales, y sin las cargas de demo propias.
    recent: base ? mergeRecent(recent, base.recent, RECENT_LIMIT) : recent,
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
// Si ha cambiado algo desde la última vez que se guardó cada fichero: así
// no se reescriben enteros si no hay nada nuevo.
let snapshotsDirty = false;
let crossesDirty = false;

/** Compacta lo antiguo y guarda el historial en disco (de golpe, para no dejar nunca un fichero a medias). */
function saveSnapshots(contractAddress: string): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (trackedAddress !== contractAddress) return;
  if (snapshotsDirty) {
    snapshotsDirty = false;
    snapshots = compactSnapshots(snapshots, Date.now() - KEEP_EXACT_MS);
    try {
      writeFileSync(`${HISTORY_FILE}.tmp`, serializeSnapshots(contractAddress, snapshots));
      renameSync(`${HISTORY_FILE}.tmp`, HISTORY_FILE);
    } catch (err) {
      console.error(`[history] cannot save ${HISTORY_FILE}:`, err);
    }
  }
  flushRecords();
  if (crossesDirty) {
    crossesDirty = false;
    try {
      writeFileSync(`${CROSSES_FILE}.tmp`, serializeRecords(contractAddress, records, coveredTo));
      renameSync(`${CROSSES_FILE}.tmp`, CROSSES_FILE);
    } catch (err) {
      console.error(`[history] cannot save ${CROSSES_FILE}:`, err);
    }
  }
}

/** Junta las señales apuntadas desde la última vez (sin repetidas) con las de antes. */
function flushRecords(): void {
  if (newRecords.length === 0) return;
  records = mergeRecords(records, newRecords, Date.now());
  newRecords = [];
  crossesDirty = true;
}

/** Las señales apuntadas de este contrato que se guardaron; vacío si no hay fichero o es de otro. */
function loadRecords(contractAddress: string): { records: SignalRecord[]; coveredTo: number | null } {
  try {
    return parseRecordsFile(readFileSync(CROSSES_FILE, 'utf8'), contractAddress);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`[history] cannot read ${CROSSES_FILE}:`, err);
    return { records: [], coveredTo: null };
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
      if (trackedAddress !== contractAddress) return;
      lastStateHex ??= state;
      // De paso, la marca del catálogo, para que la primera transacción en
      // directo solo avise si de verdad cambia el catálogo.
      if (!catalogMark) {
        try {
          catalogMark = readLedger(lastStateHex).catalog;
        } catch {
          // Un estado sin los campos de Aegis: la marca sigue sin saberse.
        }
      }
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
  // unitsByDay tal como quedó tras la última guardada: lo suman todas desde el despliegue.
  lastDayMap = dayMapOf(snapshots);
  ({ records, coveredTo } = loadRecords(contractAddress));
  newRecords = [];
  snapshotsDirty = false;
  crossesDirty = false;
  lastUsedReceipts = null;
  backfillDone = false;
  liveGap = false;
  stopBackfill?.();
  stopBackfill = null;
  lastStateHex = null;
  catalogMark = '';
  ledgerCountsCache = null;
  lastStateFetch = null;
  seen = new Set();
  isCaughtUp = false;
  mergedSnapshots = null;
  mergedRecords = null;
  ownTables = null;
  servedTables = null;
  // La base se lee una vez por proceso, por detrás (ver legacyChain.ts).
  const legacyAddress = legacyContract();
  if (legacyAddress && legacyAddress !== contractAddress) startLegacy(indexer, legacyAddress, onLegacyUpdate);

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
      // unitsByDay solo cambia si hay alguna señal con fecha, y cada una sube
      // un día de la semana (buys*): sin eso no hace falta leerlo.
      const before = snapshots.at(-1)?.state ?? ZERO_COUNTERS;
      const read = readLedger(state, (after) => BAND_COUNTERS.some((f) => f.startsWith('buys') && after[f] > before[f]));
      const counters = read.counters;
      let dated: DatedUnits | undefined;
      if (read.days) {
        dated = datedDelta(lastDayMap, read.days);
        lastDayMap = new Map(read.days);
      }
      catalogMark = read.catalog;
      lastStateHex = state;
      // Si se sabe qué hizo esta transacción sola (la anterior es la justo
      // anterior en la cadena), se apunta la señal para los cruces.
      const prev = snapshots.at(-1);
      const contiguous = !dropped && prev !== undefined && lastUsedReceipts !== null;
      if (contiguous) {
        const record = signalRecordOf(recordId(block.height, state), block.timestamp, counters, prev.state, read.usedReceipts - lastUsedReceipts!);
        if (record) newRecords.push(record);
      }
      lastUsedReceipts = read.usedReceipts;
      // En directo, una vez rellenado lo anterior (ver backfillCrosses), cada
      // transacción seguida amplía lo que ya está mirado. Tras un hueco
      // (reconexión) se deja de ampliar: el siguiente arranque lo rellena.
      if (isCaughtUp && !liveGap) {
        if (!contiguous) liveGap = true;
        else if (backfillDone) { coveredTo = block.height; crossesDirty = true; }
      }
      const snapshot: Snapshot = {
        height: block.height,
        timestamp: block.timestamp,
        state: counters,
        seeded: seededAfter(snapshots.at(-1), counters),
        exact: !dropped,
        receipts: read.usedReceipts,
        coupons: read.coupons,
      };
      if (dated?.length) snapshot.dated = dated;
      snapshots.push(snapshot);
      snapshotsDirty = true;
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
      // Sin ninguna transacción recibida al cargar (tras un reinicio) no hay
      // marca del catálogo: se lee del estado actual.
      if (!catalogMark) void ensureLastState(indexer.indexer, contractAddress);
      saveSnapshots(contractAddress);
      console.log(`[history] caught up: ${snapshots.length} snapshots loaded`);
      const snapshot = liveSnapshot(contractAddress);
      if (snapshot) emit({ type: 'snapshot', data: snapshot });
      const last = snapshots.at(-1);
      if (last) backfillCrosses(indexer.indexerWS, contractAddress, last.height);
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
              const base = legacyFor(contractAddress);
              // Mientras la base se lee por primera vez no se avisa: al acabar se manda el estado entero.
              if (Object.keys(delta).length > 0 && base !== 'loading') {
                emit({
                  type: 'change',
                  data: {
                    contractAddress,
                    height: snapshot.height,
                    timestamp: snapshot.timestamp,
                    state: toCounts(base ? overLegacy(base.totals, snapshot.state, snapshot.seeded) : snapshot.state),
                    // Con base, una carga de demo no suma nada a lo que se sirve.
                    delta: base && isSeedChange({ delta }) ? {} : delta,
                  },
                });
              }
              // Solo lo que cambia el catálogo (solicitud, canje, reseña, oferta,
              // alta de tienda): un aviso por cada sellado o señal serviría para
              // clasificar todas las transacciones al segundo y enlazar la caja
              // con lo que viene después.
              // Sin marca de antes (aún no leída) no se sabe si ha cambiado: no se avisa.
              if (markBefore && catalogMark !== markBefore) emit({ type: 'action', data: { contractAddress } });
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
  const last = snapshots.at(-1);
  const base = legacyFor(contractAddress);
  if (!last || base === 'loading') return null;
  return base ? overLegacy(base.totals, last.state, last.seeded) : last.state;
}

/**
 * Recuentos del ledger del estado actual (señales publicadas, cupones...).
 * Se leen solo cuando cambia el estado, no con cada transacción: deshacer el
 * estado entero para cada una frenaría la carga del historial.
 */
function currentLedgerCounts(): LedgerCounts | null {
  if (!lastStateHex) return null;
  if (ledgerCountsCache?.stateHex === lastStateHex) return ledgerCountsCache.counts;
  const toFree: unknown[] = [];
  let counts: LedgerCounts | null = null;
  try {
    const contractState = ContractState.deserialize(new Uint8Array(Buffer.from(lastStateHex, 'hex')));
    toFree.push(contractState);
    const data = contractState.data;
    toFree.push(data);
    counts = ledgerCounts(ledger(data));
  } catch (err) {
    console.error('[history] cannot read the ledger counts:', err instanceof Error ? err.message : err);
  } finally {
    for (const o of toFree) (o as { free?: () => void }).free?.();
  }
  ledgerCountsCache = { stateHex: lastStateHex, counts };
  return counts;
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
   * Unidades por día de compra en el periodo y en el anterior (las mismas
   * cifras que `current`, ver purchaseDates).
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
    // Con base, también hace falta que esté leída (ver legacyFor).
    trackContractHistory(indexer, contractAddress).then(() => (legacyFor(contractAddress) ? legacyLoaded() : undefined)).then(() => true),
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
  // Sin ofertas: el agente no usa el mercado, y así no se calcula ni pisa su caché.
  const history = await readHistory(indexer, contractAddress, range, waitMs, null);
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
export type HistoryResponse = History & {
  dates: PurchaseDates | null;
  ledger: LedgerCounts | null;
  /** El mercado generado con lo real encima (ver legacyMarket.ts); null sin base (en local o con LEGACY_HISTORY=off). */
  market: Market | null;
};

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
  /** Las ofertas reales, para el mercado generado; null: sin mercado (market: null). */
  campaigns: readonly CampaignWithDate[] | null = [],
): Promise<HistoryResponse | null> {
  if (!await waitForHistory(indexer, contractAddress, waitMs)) return null;
  await ensureLastState(indexer.indexer, contractAddress);
  const now = Date.now();
  const counts = currentLedgerCounts();
  const legacy = legacyFor(contractAddress);
  const base = legacy === 'loading' ? null : legacy;
  // Con base, lo suyo por día de compra y sus señales y recibos sellados se suman a lo propio.
  const source = servedSource(base);
  const history = buildHistory(source, range, now);
  return {
    ...history,
    dates: purchaseDates(source, range, now),
    ledger: base && counts ? addLedgerCounts(counts, base) : counts,
    market: base && campaigns ? servedMarket(base, history, campaigns, counts, now) : null,
  };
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
  // El primer día de compra del periodo, el mismo que las cifras de
  // /history (ver periodDays), desde su principio (UTC+1): así una señal no
  // entra ni sale del periodo en un instante exacto que permita aislarla
  // comparando respuestas. Aquí cada señal entra por la hora en que se
  // publicó (ver crosses.ts).
  const legacy = legacyFor(contractAddress);
  const base = legacy === 'loading' ? null : legacy;
  const since = servedSnapshots(base)[0]?.timestamp ?? null;
  const fromOf = (range: TimeRange) => purchaseDayStart(periodDays(since, range, now).firstDay);
  // Los periodos más cortos también se sirven: se tienen en cuenta para que
  // restando dos periodos no se vean las señales de entre sus principios.
  const shorter = (Object.keys(RANGE_DAYS) as TimeRange[]).filter(r => RANGE_DAYS[r] < RANGE_DAYS[query.range]).map(fromOf);
  return crossTable(servedRecords(base), query, fromOf(query.range), now, MIN_SIGNALS, shorter);
}
