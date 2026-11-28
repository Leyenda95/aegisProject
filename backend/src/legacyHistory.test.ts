// El historial con la base del contrato anterior (ver legacy.ts): lo que
// sirven /state, /events, /history y /crosses es lo del contrato propio, sin
// sus cargas de datos de demo, sobre las señales de la base. Con el indexer
// de mentira de history.test.ts y la base ya guardada en disco.
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { ContractState } from '@midnight-ntwrk/compact-runtime';
import { Color, SizeScale, Subcategory } from '../../contract/managed/aegis/contract/index.js';
import { AegisSimulator } from '../../contract/simulator.js';
import { getAdminKey, getStoreKey, getStorePublicKey, newReceipt } from './contract.js';
import { latestCounters, liveSnapshot, onLiveEvent, overLegacyBase, readCrosses, readHistory, type LiveEvent } from './history.js';
import { buildLegacy, serializeLegacyRead, type LegacySignal } from './legacy.js';
import { legacyData, legacyLoaded, startLegacy, stopLegacy } from './legacyChain.js';
import { DAY_MS, HOUR_MS, SUBCATEGORY_FIELDS, ZERO_COUNTERS } from './series.js';

const LEGACY = 'aa'.repeat(32);

// La base solo se usa en preprod: aquí se enciende sin cambiar de red.
vi.mock('./config.js', async (original) => ({ ...(await original<typeof import('./config.js')>()), legacyContract: () => 'aa'.repeat(32) }));

const indexer = vi.hoisted(() => ({
  actions: [] as { state: string; transaction: { block: { height: number; timestamp: number } } }[],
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

const LEGACY_FILE = `.history-legacy-${process.env['MIDNIGHT_NETWORK'] ?? 'local'}.json`;
const INDEXER = { indexer: 'http://indexer.test/graphql', indexerWS: 'ws://indexer.test/graphql' };
const ANA = new Uint8Array(32).fill(10);
const FOOTWEAR = SUBCATEGORY_FIELDS.indexOf('signalsFootwear');
const CAFES = SUBCATEGORY_FIELDS.indexOf('signalsCafes');

/** Seis señales del contrato anterior, de hace tres días y de la misma hora: 8 unidades de calzado deportivo y 4 cafés. */
function legacySignals(now: number): LegacySignal[] {
  const hour = Math.floor((now - 3 * DAY_MS) / HOUR_MS) * HOUR_MS;
  return Array.from({ length: 6 }, (_, n): LegacySignal => ({
    id: `${500 + n}:legacy${n}`,
    h: 500 + n,
    t: hour + n * 60_000,
    units: n % 3 === 0 ? [[FOOTWEAR, 2], [CAFES, 2]] : [[FOOTWEAR, 1]],
  }));
}

function stateOf(sim: AegisSimulator): string {
  const contractState = new ContractState();
  contractState.data = (sim as unknown as { state: ContractState['data'] }).state;
  return Buffer.from(contractState.serialize()).toString('hex');
}

/** El indexer por HTTP: el último bloque de cada contrato y el estado del propio. */
function stubIndexerHttp(latestHeight: number, legacyHeight: number, state: string): void {
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init: { body: string }) => {
    if (init.body.includes('{ state }')) return new Response(JSON.stringify({ data: { contractAction: { state } } }));
    const height = init.body.includes(LEGACY) ? legacyHeight : latestHeight;
    return new Response(JSON.stringify({ data: { contractAction: { transaction: { block: { height } } } } }));
  }));
}

beforeAll(() => {
  process.chdir(mkdtempSync(path.join(tmpdir(), 'aegis-legacy-history-test-')));
});

afterEach(() => {
  stopLegacy();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  indexer.actions = [];
  indexer.sinks = [];
});

describe('el historial sobre la base del contrato anterior', () => {
  it('suma la base, quita la carga de demo propia y lo sirve igual en todas partes', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const now = Date.now();
    const signals = legacySignals(now);
    const base = buildLegacy(signals, 7);
    writeFileSync(LEGACY_FILE, serializeLegacyRead(LEGACY, { coveredTo: 505, seenAtCovered: [], sealed: 7, signals }));

    // El contrato propio: alta de la tienda, carga de demo, y una compra de 3 pares que comparte la fecha.
    const sim = await AegisSimulator.deploy(getAdminKey());
    await sim.asAdmin(getAdminKey()).registerStore(getStorePublicKey('a'));
    const registered = stateOf(sim);
    await sim.asAdmin(getAdminKey()).seed({ initFootwear: 355n, totalSports: 355n, grandTotal: 355n, age25to34: 100n, saturday: 80n });
    const seeded = stateOf(sim);
    const buy = async (qty: bigint) => {
      const receipt = newReceipt('a', [{ subcategory: Subcategory.footwear, qty, amount: 8999n, color: Color.blue, sizeScale: SizeScale.shoe, size: 42n }]);
      await sim.asStore(getStoreKey('a'), receipt).attestReceipt();
      const sealed = stateOf(sim);
      await sim.asBuyer(receipt, ANA).submitPurchase({ shareAmount: false, shareDate: true, ageBand: 2n, avgBand: 0n });
      return [sealed, stateOf(sim)] as const;
    };
    const [sealed, bought] = await buy(3n);
    indexer.actions = [registered, seeded, sealed, bought].map((state, i) => (
      { state, transaction: { block: { height: i + 1, timestamp: now - (40 - i * 10) * 60_000 } } }
    ));
    stubIndexerHttp(4, 505, bought);

    const events: LiveEvent[] = [];
    const stop = onLiveEvent((e) => events.push(e));
    try {
      // Con 30 días entra todo: las señales de la base sin fecha se reparten hasta 6 días antes de publicarse.
      const history = (await readHistory(INDEXER, 'own', '30d', 5_000))!;
      const legacyUnits = base.totals.totalSignals;
      expect(legacyUnits).toBe(12n);

      // /history: la serie empieza donde la base (su primera instantánea, la de esa hora) y no lleva cargas de demo.
      expect(history.since).toBe(signals.at(-1)!.t);
      expect(history.demo.current).toBe('0');
      expect(history.totals.current.totalSignals).toBe('15');
      expect(history.totals.current.signalsFootwear).toBe('11');
      expect(history.totals.current.signalsCafes).toBe('4');
      expect(history.ledger).toMatchObject({ published: '7', sealed: '8', stores: '1' });
      // Las fechas de compra dan lo mismo: todo, por día de compra.
      expect(history.dates!.current.total).toBe('15');
      expect(history.dates!.current.daily.reduce((a, b) => a + b, 0)).toBeCloseTo(15);
      // Con 7 días, lo de la base sin fecha que cae antes del periodo se queda fuera.
      const week = (await readHistory(INDEXER, 'own', '7d', 5_000))!;
      expect(Number(week.totals.current.totalSignals)).toBeLessThanOrEqual(15);
      expect(week.dates!.current.total).toBe(week.totals.current.totalSignals);

      // /state: lo mismo, con isSeeded tal cual (la web lo mira para saber si falta cargar datos).
      const state = latestCounters('own')!;
      expect(state.totalSignals).toBe(15n);
      expect(state.signalsSports).toBe(11n);
      expect(state.isSeeded).toBe(1n);
      // La carga de demo sumó 100 a este tramo de edad y 80 a los sábados: no cuentan.
      expect(state.age25to34).toBe(base.totals.age25to34 + 1n);
      expect(state.buysSaturday + state.buysSunday + state.buysMonday + state.buysTuesday + state.buysWednesday + state.buysThursday + state.buysFriday)
        .toBe(BigInt(base.records.filter((r) => r.day >= 0).length + 1));
      // Y lo leído del indexer mientras el historial propio se carga, igual.
      expect(overLegacyBase('own', { ...ZERO_COUNTERS, totalSignals: 358n, isSeeded: 1n })!.totalSignals).toBe(15n);

      // /events: el estado y las últimas señales de las dos, sin la carga de demo.
      const snapshot = liveSnapshot('own')!;
      expect(snapshot.state.totalSignals).toBe('15');
      expect(snapshot.recent.map((c) => c.height)).toEqual([4, 505, 504, 503, 502, 501, 500]);
      expect(snapshot.recent[0]!.delta).toMatchObject({ signalsFootwear: '3', totalSignals: '3', age25to34: '1' });
      expect(snapshot.recent.some((c) => c.delta.isSeeded !== undefined)).toBe(false);
      expect(events.filter((e) => e.type === 'snapshot').at(-1)!.data).toMatchObject({ state: { totalSignals: '15' } });

      // /crosses: las señales de la base y la propia, juntas.
      const cross = (await readCrosses(INDEXER, 'own', { range: '7d', a: 'sub', b: null, category: null }, 5_000))!;
      expect(cross.signals).toBe(7);
      expect(cross.cells[cross.rows.indexOf('signalsFootwear')]).toEqual([11]);

      // En directo: otra compra llega con el estado ya sobre la base.
      const [sealedAgain, boughtAgain] = await buy(2n);
      const live = (stateHex: string, height: number) =>
        indexer.sinks.at(-1)!.next({ data: { contractActions: { state: stateHex, transaction: { block: { height, timestamp: Date.now() } } } } });
      live(sealedAgain, 5);
      live(boughtAgain, 6);
      const changes = events.filter((e) => e.type === 'change');
      expect(changes).toHaveLength(1);
      expect(changes[0]!.data).toMatchObject({ height: 6, state: { totalSignals: '17', signalsFootwear: '13', isSeeded: '1' }, delta: { signalsFootwear: '2', totalSignals: '2' } });
      expect(latestCounters('own')!.totalSignals).toBe(17n);
      expect((await readHistory(INDEXER, 'own', '30d', 5_000))!.totals.current.totalSignals).toBe('17');
    } finally {
      stop();
    }
  });

  it('el propio contrato anterior no lleva base', async () => {
    expect(overLegacyBase(LEGACY, { ...ZERO_COUNTERS, totalSignals: 358n })!.totalSignals).toBe(358n);
  });

  it('mientras la base se lee por primera vez no hay estado que servir', async () => {
    // Sin nada guardado ni leído: la base está pendiente.
    expect(overLegacyBase('other', { ...ZERO_COUNTERS, totalSignals: 358n })).toBeNull();
  });
});

describe('la base con el paso del tiempo', () => {
  it('cada hora entran las señales generadas que ya tocaba publicar, sin reiniciar ni cambiar las de antes', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const start = Date.now();
    // Tres días con actividad regular, hace una semana: desde ahí todo lo que sigue es generado.
    const day0 = Math.floor((start - 7 * DAY_MS) / DAY_MS) * DAY_MS;
    const signals = Array.from({ length: 180 }, (_, n): LegacySignal => ({
      id: `${900 + n}:dense${n}`, h: 900 + n, t: day0 + Math.floor(n / 60) * DAY_MS + (n % 60) * 60_000, units: [[CAFES, 1]],
    }));
    writeFileSync(LEGACY_FILE, serializeLegacyRead(LEGACY, { coveredTo: 1079, seenAtCovered: [], sealed: 180, signals }));
    stubIndexerHttp(1, 1079, '');
    let now = start;
    vi.spyOn(Date, 'now').mockImplementation(() => now);

    startLegacy(INDEXER, LEGACY, () => {});
    await legacyLoaded();
    const first = legacyData()!;
    expect(first.records.filter((r) => r.h !== 0)).toHaveLength(180);
    expect(first.records.at(-1)!.t).toBeLessThan(Math.floor(start / HOUR_MS) * HOUR_MS);
    // Lo de los últimos días es generado, unas 100 o más al día.
    expect(first.records.filter((r) => r.h === 0 && r.t > start - 3 * DAY_MS).length).toBeGreaterThan(300);
    // En la misma hora, la misma base (las cachés de history.ts dependen de ello).
    now = start + 1000;
    if (Math.floor(now / HOUR_MS) === Math.floor(start / HOUR_MS)) expect(legacyData()).toBe(first);

    now = start + 3 * HOUR_MS;
    const later = legacyData()!;
    expect(later).not.toBe(first);
    expect(later.records.slice(0, first.records.length)).toEqual(first.records);
    expect(later.records.length).toBeGreaterThan(first.records.length);
    expect(later.published).toBeGreaterThan(first.published);
    expect(later.totals.totalSignals).toBeGreaterThan(first.totals.totalSignals);
  });
});
