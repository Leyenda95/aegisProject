// Las seis cifras de arriba de Actividad (y el embudo de la pestaña Ofertas,
// que usa las mismas): cada una con su valor del periodo, su variación frente
// al periodo anterior, su minigráfica y el número de su segunda línea. Con el
// mercado generado (History.market, solo en Preprod) todo va por periodo;
// sin él (en local), tiendas, solicitudes y canjes son los del estado actual,
// sin variación ni minigráfica. Las ofertas activas son siempre las del
// catálogo (la misma lista y la misma regla). Pura, sin React.
import type { History, MarketPeriod } from './api.ts';
import type { CampaignJSON } from './rewards.ts';
import { bucketDays } from './periodFigures.ts';
import { comparable } from './sectors.ts';

/**
 * Una cifra: valor, variación (null: no se compara), valores de la
 * minigráfica y el número de su segunda línea (null: sin ella). `added`, en
 * vez de la variación, lo que se ha sumado en el periodo (las tiendas nuevas).
 */
export type Figure = { value: number; change: number | null; spark: number[]; foot: number | null; added?: number | null };

export type ActivityFigures = {
  signals: Figure;
  /** Tiendas y canjes: null si no se saben (sin mercado generado ni recuentos del estado). */
  stores: Figure | null;
  offers: Figure;
  applications: Figure;
  redeemed: Figure | null;
  /** Para el embudo: recibos sellados y cupones emitidos del periodo (null sin ellos). */
  sealed: number | null;
  issued: number | null;
};

const sum = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);

/** Variación de `now` frente a `before`, o null si antes no había nada. */
const changeOf = (now: number, before: number | null | undefined) => (before !== null && before !== undefined && before > 0 ? (now - before) / before : null);

/** Tramos de `size` días desde el primero (el último puede quedar a medias), como perBucket. */
function buckets(daily: readonly number[], size: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < daily.length; i += size) out.push(daily.slice(i, i + size));
  return out;
}
/** Minigráfica de algo que pasa cada día (señales, solicitudes...): lo de cada tramo. */
export const flowSpark = (daily: readonly number[], size: number) => buckets(daily, size).map(sum);
/** Minigráfica de algo que se tiene (tiendas, ofertas activas): lo del final de cada tramo. */
export const levelSpark = (daily: readonly number[], size: number) => buckets(daily, size).map((b) => b[b.length - 1]!);

/** Ofertas que se pueden pedir ahora: las del catálogo sin caducar. */
export function activeOffers(campaigns: readonly CampaignJSON[], now: number): CampaignJSON[] {
  return campaigns.filter((c) => c.expiry === '0' || Number(c.expiry) > now);
}

/**
 * Las cifras de Actividad. `campaigns` es la lista del catálogo (sin las
 * ofertas de muestra de antes); `compare` es el interruptor de comparar.
 */
export function activityFigures(data: History, campaigns: readonly CampaignJSON[], now: number, compare: boolean): ActivityFigures {
  const size = bucketDays(data.range);
  const canCompare = compare && comparable(data);
  const market = data.market ?? null;
  const ledger = data.ledger ?? null;

  const signalDays = data.signals?.current ?? null;
  const signals = signalDays ? Math.round(sum(signalDays)) : Number(ledger?.published ?? 0);
  const previousSignals = data.signals?.previous ? Math.round(sum(data.signals.previous)) : null;

  const active = activeOffers(campaigns, now);
  const withOffer = new Set(active.map((c) => c.store.toLowerCase())).size;

  if (!market) {
    // Sin mercado generado: lo del estado actual (en local).
    const applications = campaigns.reduce((s, c) => s + c.applications, 0);
    const published = Number(ledger?.published ?? 0);
    const issued = Number(ledger?.couponsIssued ?? 0);
    const redeemed = Number(ledger?.couponsRedeemed ?? 0);
    const inPeriod = campaigns.filter((c) => c.publishedAt !== undefined && c.publishedAt >= data.from && c.publishedAt <= data.to).length;
    return {
      signals: { value: signals, change: canCompare ? changeOf(signals, previousSignals) : null, spark: signalDays ? flowSpark(signalDays, size) : [], foot: null },
      stores: ledger ? { value: Number(ledger.stores), change: null, spark: [], foot: withOffer } : null,
      offers: { value: active.length, change: null, spark: [], foot: inPeriod },
      applications: { value: applications, change: null, spark: [], foot: published > 0 ? (applications / published) * 100 : null },
      redeemed: ledger ? { value: redeemed, change: null, spark: [], foot: issued > 0 ? (redeemed / issued) * 100 : null } : null,
      sealed: ledger ? Number(ledger.sealed) : null,
      issued: ledger ? issued : null,
    };
  }

  const { current, previous } = market;
  const period = (p: MarketPeriod | null, key: 'applications' | 'redeemed') => (p ? sum(p[key]) : null);
  const applications = sum(current.applications);
  const redeemed = sum(current.redeemed);
  const sealed = Math.round(sum(current.sealed));
  const stores = current.stores.at(-1) ?? current.storesBefore;
  // Las activas de hoy son las del catálogo; las de antes, las del mercado.
  const activeDays = [...current.active.slice(0, -1), active.length];
  return {
    signals: {
      value: signals, change: canCompare ? changeOf(signals, previousSignals) : null,
      spark: signalDays ? flowSpark(signalDays, size) : [], foot: sealed > 0 ? (signals / sealed) * 100 : null,
    },
    // Las tiendas, como pide la tarjeta: las nuevas del periodo, con su signo, no un porcentaje.
    stores: { value: stores, change: null, added: compare ? stores - current.storesBefore : null, spark: levelSpark(current.stores, size), foot: withOffer },
    offers: { value: active.length, change: compare ? changeOf(active.length, current.activeBefore) : null, spark: levelSpark(activeDays, size), foot: sum(current.published) },
    applications: {
      value: applications, change: compare ? changeOf(applications, period(previous, 'applications')) : null,
      spark: flowSpark(current.applications, size), foot: signals > 0 ? (applications / signals) * 100 : null,
    },
    redeemed: {
      value: redeemed, change: compare ? changeOf(redeemed, period(previous, 'redeemed')) : null,
      spark: flowSpark(current.redeemed, size), foot: applications > 0 ? (redeemed / applications) * 100 : null,
    },
    sealed,
    issued: applications,
  };
}
