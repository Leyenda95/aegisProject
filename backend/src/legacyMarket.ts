// Mercado generado: tiendas registradas, ofertas, solicitudes y canjes con
// historia, colgados de las señales de la base (legacy.ts). Con la misma
// receta que las señales generadas: todo sale de una semilla y de un
// identificador, es igual en cada arranque, crece solo con el paso de las
// horas y nunca baja entre dos peticiones; lo de un día ya terminado no
// cambia (ver docs/grafico-comportamiento.md, sección 7).
//
// - Tiendas: una por cada STORE_EVERY señales al día de la curva en S del
//   volumen (sin la onda ni el ruido), así que solo suben. Cada una con su
//   categoría, con el peso que tiene cada categoría en las compras.
// - Ofertas: a ritmo estable, ligado a la curva del volumen (ver
//   offerSlots): cada hueco del tablón lo ocupa una oferta de una semana o de
//   un mes y, al caducar, otra de otra tienda registrada que vende lo que
//   pide. Solo hasta MARKET_HANDOVER_DAY: desde
//   entonces las ofertas que se pueden pedir son las reales del catálogo
//   (todo lo que se ve se puede pedir), más o menos tantas como huecos había.
// - Solicitudes: por oferta y día, del 1 al 3 % de las señales de ese día
//   que llevan la subcategoría que pide (más al principio y con más
//   descuento), algo menos cuantas más ofertas hay a la vez. Las ofertas
//   reales suman igual un extra, desde que se publicaron. Cada solicitud
//   emite un cupón, como en el contrato.
// - Canjes: el 40 % de los cupones de cada día, de 0 a 10 días después, más
//   en viernes y sábado.
// Lo real de la cadena se suma encima (ver withChain): las solicitudes y los
// canjes, cada uno en el día en que entró en la cadena; las tiendas, a todos
// los días. Puro, sin estado.
import { BACKFILL_FIRST_DAY, HOUR_WEIGHTS, SUBCATEGORY_WEIGHTS, baseVolume, categoryOf, hash32, pick, rng, subcategoryFactor, volumeCurve } from './legacy.js';
import { CATEGORY_RANGES, DAY_MS, HOUR_MS, purchaseDayOf, purchaseDayStart, weekdayOfDay } from './series.js';

/** Semilla de todo lo generado aquí. Cambiarla cambia todas las cifras del mercado generado. */
const SEED = 'aegis-market-1';
/**
 * Primer día de compra con solo ofertas reales: las de muestra se
 * publicaron el 28 de noviembre de 2026. Las generadas se publican antes y
 * caducan como muy tarde al empezar este día. Fijo, para que el pasado no cambie.
 */
export const MARKET_HANDOVER_DAY = purchaseDayOf(Date.UTC(2026, 10, 28, 12));
/** Señales al día por cada tienda registrada (unas 135 tiendas con 270). */
const STORE_EVERY = 2;
/**
 * Huecos del tablón (ofertas a la vez) la víspera del relevo. Elegido para
 * que las activas se queden en el nivel de las reales: las de muestra de
 * /setup son 53 (42 de mes y 11 de semana), y entre que caducan las de la
 * semana y se vuelven a publicar quedan unas 42, así que lo normal son unas
 * 50 a la vez. Sin caída ni salto el día del relevo.
 */
const SLOTS_AT_HANDOVER = 50;
/** Días entre que caduca una oferta y su hueco lo ocupa otra: de 0 a 2. */
const OFFER_GAP_DAYS = 2;
/** Días que llevaba publicada, como mucho, la oferta de cada hueco el primer día de la base. */
const RUNNING_DAYS = 30;
/** Ventanas de las ofertas, en días, y su peso: una semana o un mes, como las de muestra. */
const WINDOWS = [[7, 0.3], [30, 0.7]] as const;
/** Descuentos posibles, de 5 a 20 en pasos de 5. */
const DISCOUNTS = [5, 10, 15, 20] as const;
/**
 * Parte de las señales que cumplen una oferta que la piden un día: del 1 al
 * 3 %. Con unas 50 ofertas a la vez salen unas 4 solicitudes por cada 100 señales.
 */
const APPLY_RATE = { min: 0.01, max: 0.03 } as const;
/** Parte de las compras con la subcategoría de una oferta con la que se pide como dice APPLY_RATE (ver reach). */
const REACH_SHARE = 0.08;
/** Días en que una oferta deja de ser nueva: el primero se pide más, y luego cada vez menos. */
const FRESH_DAYS = 14;
/**
 * Lo que pesa el descuento frente a lo nueva que es la oferta. Más el
 * descuento: las reales se publican todas a la vez y envejecen juntas, y con
 * mucho peso de lo nuevo sus solicitudes irían a escalones.
 */
const DISCOUNT_WEIGHT = 0.75;
/** Cupones que se canjean, días de retraso como mucho y cuánto pesa cada día más de espera. */
const REDEEM = { rate: 0.4, maxDelay: 10, decay: 4 } as const;
/** Peso de cada día de la semana al canjear (0 domingo ... 6 sábado): más en viernes y sábado. */
const REDEEM_WEEKDAY = [0.5, 0.9, 0.9, 0.95, 1, 1.5, 1.6] as const;
/** De cada 100 señales, los recibos sellados de más que no llegan a publicarse (como UNPUBLISHED_PER_100 en legacy.ts). */
const UNPUBLISHED_PER_100 = 3;
/**
 * Parte de las señales con la subcategoría que también cumple cada otra
 * condición de una oferta real (color, talla, importe mínimo, tienda).
 * Estimación: solo afina el extra de solicitudes.
 */
const CONDITION_SHARE = { color: 0.3, size: 0.4, minAmount: 0.5, store: 0.25 } as const;
/**
 * Parte de las señales con su subcategoría que cumple el resto de la
 * condición de una oferta generada: la media de las de muestra
 * (sampleOffers.ts en el frontend, casi todas con un importe mínimo o un
 * color). Así las generadas se piden tanto como las reales y no hay caída
 * el día del relevo. La misma en todas: con una al azar por oferta, las
 * solicitudes de cada día dependerían de qué ofertas tocan ese día.
 */
const GENERATED_SHARE = 0.5;

// --- Lo que entra: las señales de la base por día ---

/** Una señal de la base: cuándo se publicó y qué productos llevaba. */
export type MarketSignal = { t: number; units: readonly (readonly [number, number])[] };

type DaySignals = {
  /** Hora de cada señal (ordenadas) y sus subcategorías como máscara de bits. */
  t: number[];
  masks: number[];
  /** Señales del día entero con cada subcategoría, y todas. */
  bySub: number[];
  total: number;
};

/** Las señales de la base por día de compra (el de su publicación), para contar las que cumplen una oferta. */
export type SignalDays = Map<number, DaySignals>;

export function signalDays(signals: readonly MarketSignal[]): SignalDays {
  const rows = new Map<number, [number, number][]>();
  for (const s of signals) {
    let mask = 0;
    for (const [sub] of s.units) mask |= 1 << sub;
    const day = purchaseDayOf(s.t);
    let list = rows.get(day);
    if (!list) rows.set(day, list = []);
    list.push([s.t, mask]);
  }
  const out: SignalDays = new Map();
  rows.forEach((list, day) => {
    list.sort((a, b) => a[0] - b[0]);
    const bySub = SUBCATEGORY_WEIGHTS.map(() => 0);
    for (const [, mask] of list) for (let sub = 0; sub < bySub.length; sub++) if (mask & (1 << sub)) bySub[sub]!++;
    out.set(day, { t: list.map((r) => r[0]), masks: list.map((r) => r[1]), bySub, total: list.length });
  });
  return out;
}

/** Señales de un día publicadas de `from` a `to` (sin incluirlo) que llevan la subcategoría (o todas con null). */
function eligible(days: SignalDays, day: number, sub: number | null, from: number, to: number): number {
  const row = days.get(day);
  if (!row || to <= from) return 0;
  if (from <= purchaseDayStart(day) && (row.t.length === 0 || row.t[row.t.length - 1]! < to)) {
    return sub === null ? row.total : row.bySub[sub]!;
  }
  let n = 0;
  for (let i = 0; i < row.t.length; i++) {
    const t = row.t[i]!;
    if (t < from) continue;
    if (t >= to) break;
    if (sub === null || row.masks[i]! & (1 << sub)) n++;
  }
  return n;
}

// --- Tiendas y ofertas ---

/** Una tienda generada: cuándo se dio de alta y su categoría (posición en CATEGORY_RANGES). */
export type MarketStore = { id: string; t: number; category: number };

/** Una oferta, generada o real: lo que hace falta para contar sus solicitudes. */
export type MarketOffer = {
  id: string;
  store: string;
  /** Subcategoría que pide, o null si vale cualquier compra. */
  sub: number | null;
  discount: number;
  /** Cuándo se publicó (null: no se sabe aún, solo cuenta como activa ahora) y cuándo caduca (Infinity: nunca). */
  from: number | null;
  to: number;
  /** Parte de las señales con su subcategoría que cumplen el resto de la condición. */
  share: number;
  /** true en las reales: sus solicitudes generadas se suman a las de la cadena en el catálogo. */
  real: boolean;
};

/** Una oferta real como la da GET /campaigns (lo que se usa de ella). */
export type RealOffer = {
  id: string;
  store: string;
  condition: { subcategory?: number; color?: number; size?: unknown; minAmount?: string; store?: number };
  discount: number;
  expiry: string;
  publishedAt: number | null;
};

export function realOffer(o: RealOffer): MarketOffer {
  const c = o.condition;
  let share = 1;
  if (c.color !== undefined) share *= CONDITION_SHARE.color;
  if (c.size !== undefined) share *= CONDITION_SHARE.size;
  if (c.minAmount !== undefined && c.minAmount !== '0') share *= CONDITION_SHARE.minAmount;
  if (c.store !== undefined) share *= CONDITION_SHARE.store;
  return {
    id: `real:${o.id}`, store: o.store, sub: c.subcategory ?? null, discount: o.discount,
    from: o.publishedAt, to: o.expiry === '0' ? Infinity : Number(o.expiry), share, real: true,
  };
}

/**
 * Peso de cada subcategoría al elegir qué pide una oferta: más donde más se
 * compra, pero sin que el súper se lleve casi todas (raíz cuadrada del peso
 * de sus compras): las tiendas de la demo son pequeño comercio de todo tipo.
 */
const OFFER_WEIGHTS = SUBCATEGORY_WEIGHTS.map(Math.sqrt);
/** Peso de cada categoría al dar de alta una tienda: lo que suman sus subcategorías. */
const CATEGORY_WEIGHTS = CATEGORY_RANGES.map(([, lo, hi]) => {
  let w = 0;
  for (let sub = lo; sub <= hi; sub++) w += OFFER_WEIGHTS[sub]!;
  return w;
});

/** Tiendas registradas al acabar un día (sin las reales): una por cada STORE_EVERY señales de la curva, que solo sube. */
const storesOn = (day: number) => Math.floor(volumeCurve(day) / STORE_EVERY);

/**
 * Las tiendas generadas dadas de alta hasta el final de `lastDay`. Las del
 * primer día ya estaban: se dieron de alta en los meses de antes. Cada una
 * sale de su propia semilla: la n-ésima es siempre la misma.
 */
export function generatedStores(lastDay: number): MarketStore[] {
  const out: MarketStore[] = [];
  for (let day = BACKFILL_FIRST_DAY; day <= lastDay; day++) {
    for (let n = out.length; n < storesOn(day); n++) {
      const rand = rng(hash32(`${SEED}:store:${n}`));
      const t = day === BACKFILL_FIRST_DAY
        ? purchaseDayStart(day) - (1 + Math.floor(rand() * 90)) * DAY_MS
        : purchaseDayStart(day) + Math.floor(rand() * DAY_MS);
      out.push({ id: `syn:${n}`, t, category: pick(CATEGORY_WEIGHTS, rand()) });
    }
  }
  return out;
}

/**
 * Cuánto mercado hay un día frente a la víspera del relevo: la raíz del
 * volumen (con su onda), así que sube con él pero más despacio. Las ofertas
 * a la vez crecen así y, como compiten entre ellas, cada una se lleva menos
 * (ver applyRate): las solicitudes siguen a las señales, no a las dos cosas.
 */
const crowd = (day: number) => Math.sqrt(baseVolume(day) / volumeCurve(MARKET_HANDOVER_DAY - 1));

/** Huecos del tablón un día: ofertas generadas a la vez (ver SLOTS_AT_HANDOVER). */
const offerSlots = (day: number) => Math.round(SLOTS_AT_HANDOVER * crowd(day));

/** Un momento del día `day`, con más peso en las horas de más compras. */
const timeOfDay = (day: number, rand: () => number) => purchaseDayStart(day) + Math.floor((pick(HOUR_WEIGHTS, rand()) + rand()) * HOUR_MS);

let offersMemo: MarketOffer[] | null = null;

/**
 * Las ofertas generadas, todas publicadas antes de MARKET_HANDOVER_DAY y
 * caducadas como muy tarde al empezar ese día. Cada hueco del tablón (ver
 * offerSlots) va encadenando ofertas: al caducar una, de 0 a OFFER_GAP_DAYS
 * días después se publica otra, de una tienda ya registrada elegida al azar
 * entre las que venden lo que pide. Un hueco que sobra (el volumen
 * baja con su onda) espera a volver a hacer falta. Así el número de ofertas
 * activas sigue al volumen, con algo de vaivén y sin escalones. No dependen
 * de la hora: se calculan una vez.
 */
export function generatedOffers(): readonly MarketOffer[] {
  if (offersMemo) return offersMemo;
  const first = BACKFILL_FIRST_DAY;
  const handover = purchaseDayStart(MARKET_HANDOVER_DAY);
  const stores = generatedStores(MARKET_HANDOVER_DAY - 1);
  const windowWeights = WINDOWS.map(([, w]) => w);
  let maxSlots = 0;
  for (let day = first; day < MARKET_HANDOVER_DAY; day++) maxSlots = Math.max(maxSlots, offerSlots(day));
  const out: MarketOffer[] = [];
  for (let slot = 0; slot < maxSlots; slot++) {
    const rand = rng(hash32(`${SEED}:slot:${slot}`));
    // El primer día del hueco a partir de `day` (null: ya no vuelve a hacer falta).
    const openFrom = (day: number) => {
      for (let d = Math.max(first, day); d < MARKET_HANDOVER_DAY; d++) if (offerSlots(d) > slot) return d;
      return null;
    };
    const start = openFrom(first);
    if (start === null) continue;
    // Los huecos del primer día ya tenían una oferta publicada de antes.
    let t = start === first ? purchaseDayStart(first) - Math.floor(rand() * RUNNING_DAYS * DAY_MS) : timeOfDay(start, rand);
    for (let k = 0; t < handover; k++) {
      const day = purchaseDayOf(t);
      if (day >= first && offerSlots(day) <= slot) {
        const back = openFrom(day + 1);
        if (back === null) break;
        t = timeOfDay(back, rand);
        continue;
      }
      // Una tienda ya registrada al publicar.
      const from = Math.floor(t);
      const open = stores.filter((s) => s.t <= from);
      const days = WINDOWS[pick(windowWeights, rand())]![0];
      if (open.length === 0) {
        t = timeOfDay(day + 1, rand);
        continue;
      }
      // Primero lo que pide (con el mismo reparto siempre, para que las
      // solicitudes por señal no dependan de qué tiendas había, salvo la
      // temporada: más ofertas de lo que más se compra en esas fechas, así
      // que las solicitudes por señal no bajan en verano) y luego una
      // tienda de esa categoría; si aún no hay ninguna, otra cualquiera y una
      // subcategoría de la suya.
      let sub = pick(OFFER_WEIGHTS.map((w, x) => w * Math.sqrt(subcategoryFactor(x, day))), rand());
      const fits = open.filter((s) => s.category === categoryOf(sub));
      const pool = fits.length > 0 ? fits : open;
      const store = pool[Math.floor(rand() * pool.length)]!;
      if (fits.length === 0) sub = pick(OFFER_WEIGHTS.map((w, x) => (categoryOf(x) === store.category ? w : 0)), rand());
      const to = Math.min(from + days * DAY_MS, handover);
      out.push({
        id: `slot:${slot}:${k}`, store: store.id, sub, discount: DISCOUNTS[Math.floor(rand() * DISCOUNTS.length)]!,
        from, to, share: GENERATED_SHARE, real: false,
      });
      t = to + Math.floor(rand() * OFFER_GAP_DAYS * DAY_MS);
    }
  }
  return offersMemo = out;
}

// --- Solicitudes y canjes ---

const WEIGHT_TOTAL = SUBCATEGORY_WEIGHTS.reduce((a, b) => a + b, 0);

/**
 * Cuánto se pide una oferta según lo que pide: las de una subcategoría que
 * se compra poco, más (quien la cumple la busca); las del súper, menos (la
 * cumple casi cualquiera sin buscarla). Raíz de REACH_SHARE entre la parte de
 * las compras con esa subcategoría: así las solicitudes de cada día no
 * dependen tanto de qué subcategorías piden las ofertas de ese momento.
 */
const reach = (sub: number | null) => Math.sqrt(REACH_SHARE / (sub === null ? 1 : SUBCATEGORY_WEIGHTS[sub]! / WEIGHT_TOTAL));

/**
 * Parte de las señales que cumplen una oferta que la piden un día de su
 * vida: del 1 al 3 % (ver reach), menos cuantas más ofertas hay a la vez
 * (ver crowd).
 */
function applyRate(offer: MarketOffer, age: number, day: number): number {
  const discount = Math.min(1, Math.max(0, (offer.discount - DISCOUNTS[0]) / (DISCOUNTS[DISCOUNTS.length - 1] - DISCOUNTS[0])));
  const fresh = Math.max(0, 1 - age / FRESH_DAYS);
  return (APPLY_RATE.min + (APPLY_RATE.max - APPLY_RATE.min) * (DISCOUNT_WEIGHT * discount + (1 - DISCOUNT_WEIGHT) * fresh)) * reach(offer.sub) / crowd(day);
}

/**
 * Solicitudes de una oferta un día, con lo publicado hasta `until`: su parte
 * de las señales de ese día que la cumplen, publicadas mientras estaba
 * activa. Redondea con un número fijo por oferta y día, así que con más
 * señales nunca salen menos (lo de hoy solo crece).
 */
export function offerDayApplications(days: SignalDays, offer: MarketOffer, day: number, until: number): number {
  if (offer.from === null) return 0;
  const from = Math.max(offer.from, purchaseDayStart(day));
  const to = Math.min(offer.to, purchaseDayStart(day + 1), until);
  const n = eligible(days, day, offer.sub, from, to);
  if (n === 0) return 0;
  const rate = applyRate(offer, day - purchaseDayOf(offer.from), day) * offer.share;
  return Math.floor(rate * n + rng(hash32(`${SEED}:apply:${offer.id}:${day}`))());
}

/** Peso de cada retraso (0 a REDEEM.maxDelay días) al canjear un cupón emitido un día. */
function delayWeights(day: number): number[] {
  return Array.from({ length: REDEEM.maxDelay + 1 }, (_, k) => Math.exp(-k / REDEEM.decay) * REDEEM_WEEKDAY[weekdayOfDay(day + k)]!);
}

/**
 * De los `issued` cupones emitidos un día, cuántos se canjean con cada
 * retraso (0 a REDEEM.maxDelay días): el REDEEM.rate de ellos (redondeado con
 * un número fijo por día), repartidos según delayWeights con redondeo
 * acumulado. Con más cupones nunca salen menos el mismo día (lo de hoy solo
 * crece); los de los días siguientes ya no cambian cuando se ven, porque el
 * día de emisión ha terminado.
 */
function redeemedFrom(day: number, issued: number): number[] {
  const out = new Array<number>(REDEEM.maxDelay + 1).fill(0);
  if (issued === 0) return out;
  const total = Math.floor(issued * REDEEM.rate + rng(hash32(`${SEED}:redeem:${day}`))());
  const weights = delayWeights(day);
  const sum = weights.reduce((a, b) => a + b, 0);
  let cumulative = 0;
  let placed = 0;
  weights.forEach((w, delay) => {
    cumulative += w;
    const upTo = Math.round((total * cumulative) / sum);
    out[delay] = upTo - placed;
    placed = upTo;
  });
  return out;
}

/** Cupones emitidos (una solicitud cada uno) y canjeados en la cadena hasta `t`, desde la marca anterior (ver couponMarks en series.ts). */
export type ChainCoupons = { t: number; issued: number; redeemed: number };

/**
 * Lo real de la cadena (ver withChain): las tiendas dadas de alta, que no
 * tienen fecha, y los cupones emitidos y canjeados, con su fecha.
 */
export type ChainCounts = { stores: number; coupons: readonly ChainCoupons[] };

/** El mercado día a día, desde BACKFILL_FIRST_DAY hasta el día de `until` (incluido). */
export type MarketDays = {
  /** Día de la primera posición de cada lista. */
  first: number;
  /** Tiendas registradas al acabar cada día (el último, ahora). */
  stores: number[];
  /** Ofertas activas en algún momento de cada día; el último, las activas ahora (las del catálogo). */
  active: number[];
  /** Ofertas publicadas, solicitudes (= cupones emitidos) y canjes de cada día. */
  published: number[];
  applications: number[];
  redeemed: number[];
  /** Recibos sellados de cada día que no se han publicado como señal. */
  unpublished: number[];
  /** Tiendas distintas con alguna oferta activa ahora. */
  storesWithOffer: number;
  /** Solicitudes generadas de cada oferta real (por su id del contrato), que se suman a las de la cadena. */
  extra: Map<string, number>;
};

/**
 * Todo el mercado hasta `until` a partir de las señales de la base y de las
 * ofertas reales, con `chain` (lo real de la cadena, ver withChain). Con un
 * `until` anterior sale lo que se sabía entonces (para comparar periodos a
 * igual madurez): lo de los días ya terminados es lo mismo.
 */
export function marketDays(days: SignalDays, real: readonly RealOffer[], until: number, chain: ChainCounts | null = null): MarketDays {
  const first = BACKFILL_FIRST_DAY;
  const last = purchaseDayOf(until);
  const length = Math.max(0, last - first + 1);
  const zeros = () => new Array<number>(length).fill(0);
  const at = (day: number) => day - first;
  const out: MarketDays = {
    first, stores: zeros(), active: zeros(), published: zeros(), applications: zeros(), redeemed: zeros(), unpublished: zeros(),
    storesWithOffer: 0, extra: new Map(),
  };
  if (length === 0) return out;

  // Tiendas: las de cada día, acumuladas.
  const stores = generatedStores(last).filter((s) => s.t < until);
  for (const s of stores) out.stores[Math.max(0, at(purchaseDayOf(s.t)))]!++;
  for (let i = 1; i < length; i++) out.stores[i]! += out.stores[i - 1]!;

  const offers = [...generatedOffers(), ...real.map(realOffer)].filter((o) => o.from === null || o.from < until);
  const withOffer = new Set<string>();
  for (const o of offers) {
    // Activa ahora: lo que enseña el catálogo.
    if ((o.from === null || o.from <= until) && o.to > until) {
      out.active[length - 1]!++;
      withOffer.add(o.store);
    }
    if (o.from === null) {
      if (o.real) out.extra.set(o.id.slice('real:'.length), 0);
      continue;
    }
    const firstDay = purchaseDayOf(o.from);
    if (firstDay >= first) out.published[at(firstDay)]!++;
    // Activa en algún momento de cada día anterior a hoy.
    const lastDay = Math.min(last - 1, purchaseDayOf(Math.min(o.to, until) - 1));
    for (let day = Math.max(first, firstDay); day <= lastDay; day++) out.active[at(day)]!++;

    // Solicitudes de cada día de su vida.
    let total = 0;
    for (let day = Math.max(first, firstDay); day <= Math.min(last, purchaseDayOf(Math.min(o.to, until) - 1)); day++) {
      const n = offerDayApplications(days, o, day, until);
      out.applications[at(day)]! += n;
      total += n;
    }
    if (o.real) out.extra.set(o.id.slice('real:'.length), total);
  }
  out.storesWithOffer = withOffer.size;

  // Canjes: los cupones de cada día (de todas las ofertas juntas, para que no
  // vayan a saltos de un puñado), repartidos en los días siguientes.
  for (let day = first; day <= last; day++) {
    for (const [delay, count] of redeemedFrom(day, out.applications[at(day)]!).entries()) {
      for (let i = 0; i < count; i++) {
        const t = timeOfDay(day + delay, rng(hash32(`${SEED}:redeem:${day}:${delay}:${i}`)));
        if (t < until) out.redeemed[at(day + delay)]!++;
      }
    }
  }

  // Recibos sellados sin publicar: unos pocos por cada cien señales del día.
  for (let day = first; day <= last; day++) {
    const n = eligible(days, day, null, purchaseDayStart(day), until);
    if (n > 0) out.unpublished[at(day)] = Math.floor((n * UNPUBLISHED_PER_100) / 100 + rng(hash32(`${SEED}:sealed:${day}`))());
  }

  return chain ? withChain(out, chain) : out;
}

/**
 * El mercado con lo real de la cadena (ver ChainCounts), en una copia. Las
 * solicitudes (cupones emitidos) y los canjes reales se suman al día en que
 * entraron en la cadena (los de antes del primer día, al primero; los de
 * después del último, al último), así que lo de un día pasado no cambia y
 * cuentan en el periodo anterior como en el actual. Las tiendas reales son un
 * nivel, no algo que pasa un día: se suman a todos los días. Sumadas solo al
 * último, cada día parecerían recién dadas de alta (un salto al final de la
 * minigráfica y una variación inflada) y el valor de ayer bajaría al cambiar
 * de día.
 */
export function withChain(m: MarketDays, chain: ChainCounts): MarketDays {
  const applications = [...m.applications];
  const redeemed = [...m.redeemed];
  if (applications.length > 0) {
    for (const c of chain.coupons) {
      const i = Math.min(applications.length - 1, Math.max(0, purchaseDayOf(c.t) - m.first));
      applications[i]! += c.issued;
      redeemed[i]! += c.redeemed;
    }
  }
  return { ...m, stores: m.stores.map((n) => n + chain.stores), applications, redeemed };
}

// --- Lo que se sirve en /history ---

/** El mercado de un tramo de días de compra, día a día. */
export type MarketPeriod = {
  firstDay: number;
  lastDay: number;
  /** Recibos sellados cada día: las señales del día (las de /history) más los que no se publicaron. */
  sealed: number[];
  /** Tiendas registradas al acabar cada día, y las que había al empezar el periodo. */
  stores: number[];
  storesBefore: number;
  /** Ofertas activas cada día (el último, las de ahora), y las del día antes del periodo. */
  active: number[];
  activeBefore: number;
  published: number[];
  /** Solicitudes, que son también los cupones emitidos (uno por solicitud). */
  applications: number[];
  redeemed: number[];
};

/** El bloque `market` de GET /history: el periodo, el anterior (a igual madurez) y lo de ahora. */
export type Market = {
  current: MarketPeriod;
  previous: MarketPeriod | null;
  /** Tiendas distintas con alguna oferta activa ahora. */
  storesWithOffer: number;
  /** Desde el principio hasta ahora: tiendas registradas, solicitudes (cupones emitidos) y canjes. */
  totals: { stores: number; applications: number; redeemed: number };
};

const fine = (n: number) => Math.round(n * 1000) / 1000;

/**
 * Los días de `firstDay` a `lastDay` del mercado, con `signals` las señales
 * de cada uno de esos días (las mismas que sirve /history).
 */
export function marketPeriod(m: MarketDays, firstDay: number, lastDay: number, signals: readonly number[]): MarketPeriod {
  const value = (list: readonly number[], day: number) => (day >= m.first && day - m.first < list.length ? list[day - m.first]! : 0);
  // Las acumuladas antes del primer día valen 0; después del último, lo del último.
  const held = (list: readonly number[], day: number) => (day < m.first ? 0 : value(list, Math.min(day, m.first + list.length - 1)));
  const span = (list: readonly number[]) => Array.from({ length: lastDay - firstDay + 1 }, (_, i) => value(list, firstDay + i));
  return {
    firstDay,
    lastDay,
    sealed: span(m.unpublished).map((n, i) => fine(n + (signals[i] ?? 0))),
    stores: Array.from({ length: lastDay - firstDay + 1 }, (_, i) => held(m.stores, firstDay + i)),
    storesBefore: held(m.stores, firstDay - 1),
    active: span(m.active),
    activeBefore: value(m.active, firstDay - 1),
    published: span(m.published),
    applications: span(m.applications),
    redeemed: span(m.redeemed),
  };
}

const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

/** Lo de ahora y los totales desde el principio (ver Market). */
export function marketNow(m: MarketDays): Pick<Market, 'storesWithOffer' | 'totals'> {
  return {
    storesWithOffer: m.storesWithOffer,
    totals: { stores: m.stores.at(-1) ?? 0, applications: sum(m.applications), redeemed: sum(m.redeemed) },
  };
}
