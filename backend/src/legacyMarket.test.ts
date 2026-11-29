// El mercado generado (legacyMarket.ts): las cinco reglas de la sección 7.3
// de docs/grafico-comportamiento.md, cada una con su test, y el relevo a las
// ofertas reales.
import { describe, expect, it } from 'vitest';
import { BACKFILL_FIRST_DAY, daySignals, dayTarget } from './legacy.js';
import {
  MARKET_HANDOVER_DAY, generatedOffers, generatedStores, marketDays, marketNow, marketPeriod, offerDayApplications, realOffer, signalDays,
  type MarketDays, type MarketSignal, type RealOffer,
} from './legacyMarket.js';
import { DAY_MS, HOUR_MS, RANGE_DAYS, periodDays, previousAsOf, purchaseDayOf, purchaseDayStart, type TimeRange } from './series.js';

const GROCERIES = 11;
const SHOES = 6;

// Señales generadas como las de la base, de los 40 días antes del relevo a
// dos días después (más días haría el test lento sin probar nada más).
const FIRST = MARKET_HANDOVER_DAY - 40;
const LAST = MARKET_HANDOVER_DAY + 2;
const ALL: MarketSignal[] = [];
for (let day = FIRST; day <= LAST; day++) ALL.push(...daySignals(day, dayTarget(day)));
ALL.sort((a, b) => a.t - b.t);
const until = (time: number) => signalDays(ALL.filter((s) => s.t < time));

/** A media tarde del día siguiente al relevo. */
const NOW = purchaseDayStart(MARKET_HANDOVER_DAY + 1) + 17 * HOUR_MS;
const SIGNALS = until(NOW);

/** Una oferta real publicada el día del relevo. */
const real = (id: string, condition: RealOffer['condition'], publishedAt: number | null = purchaseDayStart(MARKET_HANDOVER_DAY) + 10 * HOUR_MS, days = 30): RealOffer => ({
  id, store: `store-${id}`, condition, discount: 15, expiry: publishedAt === null ? '0' : String(publishedAt + days * DAY_MS), publishedAt,
});
const REAL = [real('0', { subcategory: GROCERIES }), real('1', { subcategory: SHOES, color: 2 }), real('2', {}, null), real('3', { subcategory: GROCERIES }, purchaseDayStart(MARKET_HANDOVER_DAY - 20), 7)];

const M = marketDays(SIGNALS, REAL, NOW);
const at = (m: MarketDays, day: number) => day - m.first;

/** Señales de la entrada por día, y las que llevan una subcategoría. */
function signalsOn(day: number, sub: number | null = null, before = NOW): number {
  return ALL.filter((s) => purchaseDayOf(s.t) === day && s.t < before && (sub === null || s.units.some(([u]) => u === sub))).length;
}

describe('regla 1: canjeados ≤ emitidos = solicitudes ≤ señales ≤ recibos sellados', () => {
  it('en cada día', () => {
    let issued = 0;
    let redeemed = 0;
    for (let day = FIRST; day <= purchaseDayOf(NOW); day++) {
      const apps = M.applications[at(M, day)]!;
      const signals = signalsOn(day);
      expect(apps).toBeLessThanOrEqual(signals);
      // Un cupón se canjea después de emitirse: lo canjeado hasta un día no pasa de lo emitido hasta ese día.
      issued += apps;
      redeemed += M.redeemed[at(M, day)]!;
      expect(redeemed).toBeLessThanOrEqual(issued);
    }
    const period = marketPeriod(M, FIRST, purchaseDayOf(NOW), Array.from({ length: purchaseDayOf(NOW) - FIRST + 1 }, (_, i) => signalsOn(FIRST + i)));
    period.sealed.forEach((sealed, i) => expect(sealed).toBeGreaterThanOrEqual(signalsOn(FIRST + i)));
  });

  it('en el total', () => {
    const { totals } = marketNow(M);
    expect(totals.redeemed).toBeLessThanOrEqual(totals.applications);
    expect(totals.applications).toBeLessThanOrEqual(ALL.filter((s) => s.t < NOW).length);
    expect(totals.applications).toBeGreaterThan(0);
    expect(totals.redeemed).toBeGreaterThan(0);
  });

  it('canjea en torno al 40 % de los cupones y pide del 1 al 10 % de las señales', () => {
    const issued = M.applications.slice(at(M, FIRST)).reduce((a, b) => a + b, 0);
    const redeemed = M.redeemed.slice(at(M, FIRST)).reduce((a, b) => a + b, 0);
    expect(redeemed / issued).toBeGreaterThan(0.25);
    expect(redeemed / issued).toBeLessThan(0.5);
    const signals = ALL.filter((s) => s.t < NOW).length;
    expect(issued / signals).toBeGreaterThan(0.005);
    expect(issued / signals).toBeLessThan(0.1);
  });
});

describe('regla 2: las solicitudes de una oferta en un día no pasan de las señales de ese día que la cumplen', () => {
  it('ni en las generadas ni en las reales', () => {
    const offers = [...generatedOffers(), ...REAL.map(realOffer)];
    let checked = 0;
    for (const o of offers) {
      if (o.from === null || o.to < purchaseDayStart(FIRST)) continue;
      for (let day = Math.max(FIRST, purchaseDayOf(o.from)); day <= Math.min(purchaseDayOf(NOW), purchaseDayOf(Math.min(o.to, NOW) - 1)); day++) {
        const n = offerDayApplications(SIGNALS, o, day, NOW);
        expect(n).toBeLessThanOrEqual(signalsOn(day, o.sub));
        checked += n;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe('regla 3: toda oferta es de una tienda dada de alta antes de publicarla', () => {
  it('las generadas, después del alta de su tienda', () => {
    const stores = new Map(generatedStores(MARKET_HANDOVER_DAY).map((s) => [s.id, s]));
    expect(stores.size).toBeGreaterThan(100);
    const offers = generatedOffers();
    expect(offers.length).toBeGreaterThan(100);
    for (const o of offers) {
      const store = stores.get(o.store)!;
      expect(store).toBeDefined();
      expect(o.from!).toBeGreaterThanOrEqual(store.t);
    }
  });

  it('las tiendas solo se suman: las de un día son las mismas pidiendo más días', () => {
    const before = generatedStores(MARKET_HANDOVER_DAY - 30);
    const after = generatedStores(MARKET_HANDOVER_DAY);
    expect(after.slice(0, before.length)).toEqual(before);
    for (let i = 1; i < M.stores.length; i++) expect(M.stores[i]!).toBeGreaterThanOrEqual(M.stores[i - 1]!);
  });
});

describe('regla 4: lo de un día terminado no cambia; lo de hoy solo crece', () => {
  const later = NOW + 5 * HOUR_MS;
  const L = marketDays(until(later), REAL, later);
  const today = purchaseDayOf(NOW);

  it('los días terminados, igual', () => {
    for (const key of ['stores', 'published', 'applications', 'redeemed', 'unpublished', 'active'] as const) {
      expect(L[key].slice(0, at(M, today))).toEqual(M[key].slice(0, at(M, today)));
    }
  });

  it('hoy, igual o más', () => {
    for (const key of ['stores', 'published', 'applications', 'redeemed', 'unpublished'] as const) {
      expect(L[key][at(L, today)]!).toBeGreaterThanOrEqual(M[key][at(M, today)]!);
    }
    for (const r of REAL) expect(L.extra.get(r.id)!).toBeGreaterThanOrEqual(M.extra.get(r.id)!);
    // De madrugada aún no había casi nada.
    const early = purchaseDayStart(today) + 3 * HOUR_MS;
    const E = marketDays(until(early), REAL, early);
    expect(E.applications[at(E, today)]!).toBeLessThan(M.applications[at(M, today)]!);
  });

  it('lo que se sabía antes (para comparar a igual madurez) es lo de ahora hasta entonces', () => {
    const asOf = NOW - 7 * DAY_MS;
    const P = marketDays(until(asOf), REAL, asOf);
    const day = purchaseDayOf(asOf);
    expect(P.applications.slice(0, at(P, day))).toEqual(M.applications.slice(0, at(M, day)));
    expect(P.applications[at(P, day)]!).toBeLessThanOrEqual(M.applications[at(M, day)]!);
  });

  it('cada arranque da lo mismo', () => {
    expect(marketDays(until(NOW), REAL, NOW)).toEqual(M);
  });
});

describe('regla 5: las cifras salen de la misma función', () => {
  it('los totales son la suma de los días, y las solicitudes de cada oferta suman las del día', () => {
    const { totals } = marketNow(M);
    const whole = marketPeriod(M, M.first, purchaseDayOf(NOW), []);
    const sum = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);
    expect(sum(whole.applications)).toBe(totals.applications);
    expect(sum(whole.redeemed)).toBe(totals.redeemed);
    expect(whole.stores.at(-1)).toBe(totals.stores);

    const offers = [...generatedOffers(), ...REAL.map(realOffer)];
    let apps = 0;
    for (const o of offers) {
      if (o.from === null) continue;
      for (let day = Math.max(M.first, purchaseDayOf(o.from)); day <= purchaseDayOf(Math.min(o.to, NOW) - 1); day++) apps += offerDayApplications(SIGNALS, o, day, NOW);
    }
    expect(apps).toBe(totals.applications);
  });

  it('el extra de cada oferta real es lo que suma al mercado', () => {
    const without = marketDays(SIGNALS, [], NOW);
    const extra = [...M.extra.values()].reduce((a, b) => a + b, 0);
    expect(marketNow(M).totals.applications - marketNow(without).totals.applications).toBe(extra);
    // Una oferta recién publicada empieza cerca de cero; sin fecha de publicación, sin extra.
    expect(M.extra.get('0')!).toBeGreaterThan(0);
    expect(M.extra.get('2')).toBe(0);
  });
});

describe('el relevo a las ofertas reales', () => {
  it('desde el día del relevo no hay ofertas generadas activas: las activas ahora son las reales', () => {
    for (const o of generatedOffers()) expect(o.to).toBeLessThanOrEqual(purchaseDayStart(MARKET_HANDOVER_DAY));
    // La 3 ya caducó; la 2 no caduca nunca.
    expect(M.active[at(M, purchaseDayOf(NOW))]).toBe(3);
    expect(M.storesWithOffer).toBe(3);
  });

  it('antes del relevo, las activas cada día están en el nivel de las reales', () => {
    const before = M.active.slice(at(M, FIRST), at(M, MARKET_HANDOVER_DAY));
    const mean = before.reduce((a, b) => a + b, 0) / before.length;
    expect(mean).toBeGreaterThan(40);
    expect(mean).toBeLessThan(60);
  });

  it('lo real de la cadena: solicitudes y canjes, cada uno en su día; las tiendas, a todos', () => {
    const coupons = [
      { t: purchaseDayStart(M.first - 40) + HOUR_MS, issued: 1, redeemed: 0 },
      { t: purchaseDayStart(MARKET_HANDOVER_DAY) + 12 * HOUR_MS, issued: 3, redeemed: 1 },
      { t: NOW - HOUR_MS, issued: 4, redeemed: 2 },
    ];
    const chain = marketDays(SIGNALS, REAL, NOW, { stores: 10, coupons });
    const last = at(M, purchaseDayOf(NOW));
    const handover = at(M, MARKET_HANDOVER_DAY);
    expect(chain.applications[last]! - M.applications[last]!).toBe(4);
    expect(chain.redeemed[last]! - M.redeemed[last]!).toBe(2);
    expect(chain.applications[handover]! - M.applications[handover]!).toBe(3);
    expect(chain.redeemed[handover]! - M.redeemed[handover]!).toBe(1);
    // Lo de antes del primer día, al primero.
    expect(chain.applications[0]! - M.applications[0]!).toBe(1);
    expect(marketNow(chain).totals.applications - marketNow(M).totals.applications).toBe(8);
    // Un nivel: sin salto al final y, al cambiar de día, el de ayer no baja.
    expect(chain.stores).toEqual(M.stores.map((n) => n + 10));
    const tomorrow = purchaseDayStart(purchaseDayOf(NOW) + 1) + HOUR_MS;
    const next = marketDays(until(tomorrow), REAL, tomorrow, { stores: 10, coupons });
    expect(next.stores[last]).toBe(chain.stores[last]);
    // Lo de un día pasado no cambia al cambiar de día.
    expect(next.applications.slice(0, last)).toEqual(chain.applications.slice(0, last));
    expect(next.redeemed.slice(0, last)).toEqual(chain.redeemed.slice(0, last));
    // Las tiendas nuevas del periodo son solo las generadas.
    const p = marketPeriod(chain, purchaseDayOf(NOW) - 6, purchaseDayOf(NOW), []);
    const q = marketPeriod(M, purchaseDayOf(NOW) - 6, purchaseDayOf(NOW), []);
    expect(p.stores.at(-1)! - p.storesBefore).toBe(q.stores.at(-1)! - q.storesBefore);
  });

  it('el periodo: tiendas y ofertas activas al empezar, y días fuera de la lista a cero', () => {
    const p = marketPeriod(M, MARKET_HANDOVER_DAY - 6, MARKET_HANDOVER_DAY + 1, []);
    expect(p.stores).toHaveLength(8);
    expect(p.storesBefore).toBe(M.stores[at(M, MARKET_HANDOVER_DAY - 7)]);
    expect(p.activeBefore).toBe(M.active[at(M, MARKET_HANDOVER_DAY - 7)]);
    const early = marketPeriod(M, M.first - 3, M.first, []);
    expect(early.applications.slice(0, 3)).toEqual([0, 0, 0]);
    expect(early.storesBefore).toBe(0);
  });
});

describe('variaciones creíbles con la semilla fija', () => {
  // Toda la base, como la sirve /history, por la noche del día después del
  // relevo, con 53 ofertas reales publicadas el día del relevo (tantas como
  // las de muestra de /setup: 42 de mes y 11 de semana).
  const now = NOW + 3 * HOUR_MS;
  const all: MarketSignal[] = [];
  for (let day = BACKFILL_FIRST_DAY; day <= purchaseDayOf(now); day++) all.push(...daySignals(day, dayTarget(day)));
  const upTo = (time: number) => signalDays(all.filter((s) => s.t < time));
  const subs = [17, 6, 13, 21, 22, 18, 19, 20, 14, 15, 16, 12, 7, 11, 1, 2, 3, 4, 23, 0, 8, 24, 10];
  const published = purchaseDayStart(MARKET_HANDOVER_DAY) + 10 * HOUR_MS;
  const real: RealOffer[] = Array.from({ length: 53 }, (_, i) => {
    const sub = subs[i % subs.length]!;
    return {
      id: String(i), store: `real-${i % 17}`, discount: [5, 10, 15, 20][i % 4]!, expiry: String(published + (i < 42 ? 30 : 7) * DAY_MS), publishedAt: published,
      condition: i % 3 === 0 ? { subcategory: sub, minAmount: '3000' } : i % 3 === 1 ? { subcategory: sub, color: 1 } : { subcategory: sub },
    };
  });
  const days = upTo(now);
  const market = marketDays(days, real, now);
  const signalsOf = (d: ReturnType<typeof signalDays>, first: number, last: number) =>
    Array.from({ length: last - first + 1 }, (_, i) => d.get(first + i)?.total ?? 0);
  const sum = (l: readonly number[]) => l.reduce((a, b) => a + b, 0);
  const change = (a: number, b: number) => (a - b) / b;
  /** Unidades compradas de `first` a `last` (días de compra) publicadas antes de `before`. */
  const unitsOf = (first: number, last: number, before: number) => sum(all
    .filter((s) => s.t < before && purchaseDayOf(s.t) >= first && purchaseDayOf(s.t) <= last)
    .map((s) => sum(s.units.map(([, q]) => q))));

  /** Las cifras de las tarjetas de un periodo y su variación (null sin periodo anterior), como activityFigures en el frontend. */
  function figures(range: TimeRange) {
    const { firstDay, lastDay, previousFirstDay } = periodDays(purchaseDayStart(BACKFILL_FIRST_DAY), range, now);
    const current = marketPeriod(market, firstDay, lastDay, signalsOf(days, firstDay, lastDay));
    const offers = change(current.active.at(-1)!, current.activeBefore);
    const stores = change(current.stores.at(-1)!, current.storesBefore);
    if (previousFirstDay === null) return { current, units: null, signals: null, stores, offers, applications: null, redeemed: null };
    const asOf = previousAsOf(now, lastDay - firstDay + 1);
    const before = upTo(asOf);
    const previous = marketPeriod(marketDays(before, real, asOf), previousFirstDay, firstDay - 1, signalsOf(before, previousFirstDay, firstDay - 1));
    return {
      current,
      units: change(unitsOf(firstDay, lastDay, now), unitsOf(previousFirstDay, firstDay - 1, asOf)),
      signals: change(sum(signalsOf(days, firstDay, lastDay)), sum(signalsOf(before, previousFirstDay, firstDay - 1))),
      stores,
      offers,
      applications: change(sum(current.applications), sum(previous.applications)),
      redeemed: change(sum(current.redeemed), sum(previous.redeemed)),
    };
  }

  it('1S y 1M: ofertas activas, solicitudes y canjes sin saltos', () => {
    for (const range of ['7d', '30d'] as const) {
      const f = figures(range);
      expect(f.offers).toBeGreaterThanOrEqual(-0.15);
      expect(f.offers).toBeLessThanOrEqual(0.2);
      for (const key of ['applications', 'redeemed'] as const) {
        expect(f[key]!).toBeGreaterThanOrEqual(-0.25);
        expect(f[key]!).toBeLessThanOrEqual(0.45);
      }
      // Tiendas: nuevas en el periodo, unas pocas.
      expect(f.current.stores.at(-1)! - f.current.storesBefore).toBeLessThanOrEqual(RANGE_DAYS[range]);
    }
  });

  it('3M: un mercado ya hecho que crece despacio; las solicitudes y los canjes, como las señales', () => {
    const f = figures('90d');
    for (const key of ['units', 'signals', 'stores', 'offers', 'applications', 'redeemed'] as const) {
      expect(f[key]!).toBeGreaterThanOrEqual(-0.1);
      expect(f[key]!).toBeLessThanOrEqual(0.4);
    }
    for (const key of ['applications', 'redeemed'] as const) {
      const ratio = (1 + f[key]!) / (1 + f.signals!);
      expect(ratio).toBeGreaterThan(0.8);
      expect(ratio).toBeLessThan(1.3);
    }
  });

  it('1A: sin periodo anterior con el que comparar', () => {
    const f = figures('365d');
    expect(f.applications).toBeNull();
    expect(sum(f.current.applications)).toBeGreaterThan(0);
  });

  it('las ofertas activas cada día no van a escalones, tampoco el día del relevo', () => {
    for (let i = at(market, MARKET_HANDOVER_DAY - 60) + 1; i <= at(market, purchaseDayOf(now)); i++) {
      // Con unas 50 activas, de un día a otro se mueven unas pocas: no más de un 10 %.
      expect(Math.abs(market.active[i]! - market.active[i - 1]!)).toBeLessThanOrEqual(0.1 * market.active[i - 1]!);
    }
  });
});
