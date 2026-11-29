// Lo que el cliente comparte en la señal de una compra, calculado en el
// dispositivo con las mismas funciones que usa el contrato
// (contract/signal.ts): de los interruptores marcados a los argumentos de
// submitPurchase, y lo que esos argumentos dejan ver on-chain (para la vista
// previa de la ventana de publicar).
import {
  DAY_MS, NOT_SHARED, ageBand, amountBand, averageBand, averageTotal, purchaseDay, receiptTotal, ticketBucket, weekdayOf, type SignalArgs,
} from '../../contract/signal.ts';
import { receiptFromJSON, type ReceiptJSON } from '../../contract/receipt.ts';
import type { ShareField } from './sharePrefs.ts';

/** Importe total (céntimos) de un recibo: solo cuentan sus líneas activas, como en el contrato. */
export function ticketTotal(receipt: ReceiptJSON): bigint {
  return receiptTotal(receiptFromJSON(receipt));
}

/**
 * Tramo del ticket medio del cliente: la media de los tickets guardados en el
 * dispositivo, incluido el que se publica (aunque no esté guardado). Lo
 * calcula el móvil con sus recibos; el contrato no puede comprobarlo, porque
 * el recibo de la señal solo prueba esa compra.
 */
export function averageTicketBand(saved: readonly ReceiptJSON[], publishing: ReceiptJSON): bigint {
  const receipts = saved.some(r => r.nonce === publishing.nonce) ? saved : [...saved, publishing];
  return averageBand(receipts.map(ticketTotal));
}

/** El ticket medio de los recibos guardados en el dispositivo y su tramo; sin recibos, null. */
export type AverageTicket = { cents: bigint; band: bigint };

export function averageTicket(saved: readonly ReceiptJSON[]): AverageTicket | null {
  const cents = averageTotal(saved.map(ticketTotal));
  return cents === null ? null : { cents, band: amountBand(cents) };
}

/** Lo que el cliente aporta aparte del recibo: su edad declarada (null si no la ha escrito) y el tramo de su ticket medio. */
export type OwnData = { age: number | null; avgBand: bigint };

/** Los argumentos de submitPurchase según los interruptores marcados. Sin edad, la edad no se comparte. */
export function shareArgs(fields: Iterable<ShareField>, own: OwnData): SignalArgs {
  const on = new Set(fields);
  return {
    shareAmount: on.has('amount'),
    shareDate: on.has('date'),
    ageBand: on.has('age') && own.age !== null ? ageBand(own.age) : NOT_SHARED,
    avgBand: on.has('avgTicket') ? own.avgBand : NOT_SHARED,
  };
}

/** El día de compra que suma una señal con la fecha: el día (hora fija UTC+1) y su día de la semana. */
export type PurchaseDayView = {
  /** 0 domingo ... 6 sábado, como el contrato. */
  weekday: number;
  /** Medianoche UTC de ese día: con timeZone 'UTC' se escribe su fecha. */
  dateMs: number;
};

export function purchaseDayOf(receipt: ReceiptJSON): PurchaseDayView {
  const timestamp = BigInt(receipt.timestamp);
  return { weekday: Number(weekdayOf(timestamp)), dateMs: Number(purchaseDay(timestamp) * DAY_MS) };
}

/** La fecha de un día de compra (ver PurchaseDayView), en el formato de `locale`. */
export function purchaseDateText(day: PurchaseDayView, locale: string): string {
  return new Date(day.dateMs).toLocaleDateString(locale, { timeZone: 'UTC' });
}

/** Cómo se pinta la fila de la fecha del ticket (ver ticketDateText). */
export type TicketDateOptions = {
  /** Vista propia sin censura: la fecha real, junto a la hora sin censurar. */
  plain?: boolean;
  /** Zona horaria de la fecha real; sin ella, la del dispositivo (la misma que usa la hora). */
  timeZone?: string;
};

/**
 * La fecha que enseña la fila del ticket. Con censura y el día compartido, el
 * mismo día (hora fija UTC+1) que el bloque "va on-chain": a las 00:30 del 24
 * de junio en verano, los dos dicen 23. En la vista sin censura, o sin
 * compartir el día, la fecha real en la zona del dispositivo, como un ticket
 * de papel: al lado va la hora sin censurar y tienen que cuadrar (00:30 del 24).
 */
export function ticketDateText(receipt: ReceiptJSON, day: PurchaseDayView | null, locale: string, options: TicketDateOptions = {}): string {
  if (day && !options.plain) return purchaseDateText(day, locale);
  return new Date(Number(receipt.timestamp)).toLocaleDateString(locale, options.timeZone ? { timeZone: options.timeZone } : undefined);
}

/** Lo que va on-chain además de los productos: tramos 1..n, o null lo que no se comparte. */
export type OnChainPreview = {
  amountBand: number | null;
  day: PurchaseDayView | null;
  ageBand: number | null;
  avgBand: number | null;
};

export function onChainPreview(receipt: ReceiptJSON, share: SignalArgs): OnChainPreview {
  const band = (b: bigint) => (b === NOT_SHARED ? null : Number(b));
  return {
    amountBand: share.shareAmount ? Number(ticketBucket(receiptFromJSON(receipt))) : null,
    day: share.shareDate ? purchaseDayOf(receipt) : null,
    ageBand: band(share.ageBand),
    avgBand: band(share.avgBand),
  };
}
