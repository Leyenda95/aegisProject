/**
 * Lo que el cliente elige compartir al publicar la señal de una compra,
 * además de los productos: tramo del importe, fecha de la compra (unidades
 * por día y subcategoría, y día de la semana), el tramo de edad que declara
 * y el tramo de su ticket medio, que calcula su móvil con sus recibos.
 *
 * Aquí viven los cortes de cada tramo y las funciones que los calculan tal y
 * como lo hace el contrato (amountBand, ticketBucket y el bloque de fecha de
 * submitPurchase); los tests los comparan con los circuitos puros.
 *
 * Solo importa TIPOS del contrato compilado (ver receipt.ts).
 */
import type { Receipt } from './managed/aegis/contract/index.js';
import { activeLines } from './receipt.js';

/** Tramo 0: "no se comparte". Vale para las cuatro familias. */
export const NOT_SHARED = 0n;

/**
 * Cortes del importe en céntimos: <20, 20-50, 50-100, 100-300 y 300 o más
 * euros, tramos 1 a 5. Los mismos para el ticket medio.
 */
export const AMOUNT_BAND_LIMITS = [2000n, 5000n, 10000n, 30000n] as const;
export const AMOUNT_BANDS = AMOUNT_BAND_LIMITS.length + 1;

/** Edad con la que empieza cada tramo: 18-24, 25-34, ..., 65+, tramos 1 a 6. */
export const AGE_BAND_STARTS = [18, 25, 35, 45, 55, 65] as const;
export const AGE_BANDS = AGE_BAND_STARTS.length;

/** Hora fija de España, UTC+1, todo el año (el contrato no sabe de horarios de verano). */
export const TIME_OFFSET_MS = 3_600_000n;
export const DAY_MS = 86_400_000n;

/** Días de la semana como los cuenta el contrato: 0 domingo ... 6 sábado. */
export const WEEKDAYS = 7;

/**
 * Paso entre días en las claves de unitsByDay: clave = día * 32 +
 * subcategoría. No colisionan mientras haya menos de 32 subcategorías.
 */
export const DAY_KEY_STRIDE = 32n;

/** Tramo (1..5) de un importe en céntimos. */
export function amountBand(cents: bigint): bigint {
  const below = AMOUNT_BAND_LIMITS.findIndex(limit => cents < limit);
  return BigInt(below === -1 ? AMOUNT_BANDS : below + 1);
}

/** Importe total de un recibo: solo cuentan las líneas activas. */
export function receiptTotal(receipt: Receipt): bigint {
  return activeLines(receipt).reduce((sum, line) => sum + line.amount, 0n);
}

/** Tramo del importe total de un recibo. */
export function ticketBucket(receipt: Receipt): bigint {
  return amountBand(receiptTotal(receipt));
}

/** Media de unas compras (importes en céntimos, redondeada hacia abajo); sin compras, null. */
export function averageTotal(totals: readonly bigint[]): bigint | null {
  if (totals.length === 0) return null;
  return totals.reduce((a, b) => a + b, 0n) / BigInt(totals.length);
}

/** Tramo del ticket medio de unas compras (importes en céntimos); sin compras, no se comparte. */
export function averageBand(totals: readonly bigint[]): bigint {
  const average = averageTotal(totals);
  return average === null ? NOT_SHARED : amountBand(average);
}

/** Tramo de una edad en años; un menor de 18 no comparte edad. */
export function ageBand(age: number): bigint {
  if (!Number.isFinite(age)) return NOT_SHARED;
  let band = 0;
  AGE_BAND_STARTS.forEach((start, i) => { if (age >= start) band = i + 1; });
  return BigInt(band);
}

/** Días desde el 1-1-1970 en hora UTC+1: el testigo getPurchaseDay. */
export function purchaseDay(timestamp: bigint): bigint {
  return (timestamp + TIME_OFFSET_MS) / DAY_MS;
}

/** Semanas (de domingo a sábado) desde el 1-1-1970, que fue jueves: el testigo getPurchaseWeek. */
export function purchaseWeek(day: bigint): bigint {
  return (day + 4n) / 7n;
}

/** Día de la semana de una compra, 0 domingo ... 6 sábado. */
export function weekdayOf(timestamp: bigint): bigint {
  return (purchaseDay(timestamp) + 4n) % 7n;
}

/** Clave de unitsByDay para un día de compra (ver purchaseDay) y una subcategoría. */
export function dayKey(day: bigint, subcategory: number | bigint): bigint {
  const sub = BigInt(subcategory);
  if (sub < 0n || sub >= DAY_KEY_STRIDE) throw new Error('subcategory out of range');
  return day * DAY_KEY_STRIDE + sub;
}

/** Lo contrario de dayKey: el día y la subcategoría de una clave de unitsByDay. */
export function splitDayKey(key: bigint): { day: bigint; subcategory: number } {
  return { day: key / DAY_KEY_STRIDE, subcategory: Number(key % DAY_KEY_STRIDE) };
}

/** Lo que el cliente decide compartir en una señal: los argumentos de submitPurchase. */
export type SignalArgs = {
  shareAmount: boolean;
  shareDate: boolean;
  /** 0 = no se comparte, 1..6 (ver AGE_BAND_STARTS). */
  ageBand: bigint;
  /** 0 = no se comparte, 1..5 (ver AMOUNT_BAND_LIMITS). */
  avgBand: bigint;
};

export const NOTHING_SHARED: SignalArgs = { shareAmount: false, shareDate: false, ageBand: 0n, avgBand: 0n };

/** Argumentos en el orden del circuito submitPurchase. */
export function submitPurchaseArgs(a: SignalArgs): [boolean, boolean, bigint, bigint] {
  return [a.shareAmount, a.shareDate, a.ageBand, a.avgBand];
}

/** Versión en JSON (entre navegador y backend). */
export type SignalArgsJSON = {
  shareAmount: boolean;
  shareDate: boolean;
  ageBand: number;
  avgBand: number;
};

export function signalArgsToJSON(a: SignalArgs): SignalArgsJSON {
  return { shareAmount: a.shareAmount, shareDate: a.shareDate, ageBand: Number(a.ageBand), avgBand: Number(a.avgBand) };
}

const isBand = (v: unknown, max: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= max;

/** Lee y valida; el error nombra el campo, nunca el valor. */
export function signalArgsFromJSON(j: unknown): SignalArgs {
  const o = (typeof j === 'object' && j !== null ? j : {}) as Record<string, unknown>;
  if (typeof o.shareAmount !== 'boolean') throw new Error('shareAmount must be a boolean');
  if (typeof o.shareDate !== 'boolean') throw new Error('shareDate must be a boolean');
  if (!isBand(o.ageBand, AGE_BANDS)) throw new Error(`ageBand must be an integer from 0 to ${AGE_BANDS}`);
  if (!isBand(o.avgBand, AMOUNT_BANDS)) throw new Error(`avgBand must be an integer from 0 to ${AMOUNT_BANDS}`);
  return { shareAmount: o.shareAmount, shareDate: o.shareDate, ageBand: BigInt(o.ageBand), avgBand: BigInt(o.avgBand) };
}
