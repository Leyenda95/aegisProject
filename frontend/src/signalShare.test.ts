import { describe, expect, it } from 'vitest';
import type { ReceiptJSON } from '../../contract/receipt.ts';
import { averageTicket, averageTicketBand, onChainPreview, purchaseDateText, purchaseDayOf, shareArgs, ticketDateText, ticketTotal } from './signalShare.ts';
import { parseAge } from './account.ts';

const STORE = 'a1'.repeat(32);
let next = 0;
/** Un recibo con líneas de los importes dados (céntimos, el de la línea entera). */
function receipt(amounts: [cents: number, qty?: number][], timestamp = Date.UTC(2026, 10, 23, 10)): ReceiptJSON {
  next += 1;
  return {
    store: STORE,
    lines: amounts.map(([cents, qty = 1]) => ({ subcategory: 6, color: 0, sizeScale: 0, size: 0, qty, amount: String(cents) })),
    timestamp: String(timestamp),
    nonce: next.toString(16).padStart(64, '0'),
  };
}

describe('importe y ticket medio', () => {
  it('el total suma las líneas del recibo, no el relleno hasta 8', () => {
    expect(ticketTotal(receipt([[1500], [2500], [9900, 3]]))).toBe(13900n);
  });

  it('la media incluye el ticket que se publica aunque no esté guardado', () => {
    const saved = [receipt([[1000]]), receipt([[3000]])];
    // (1000 + 3000 + 50000) / 3 = 18000: tramo 4 (100 a 300 €).
    expect(averageTicketBand(saved, receipt([[50000]]))).toBe(4n);
  });

  it('no cuenta dos veces el ticket que ya está guardado', () => {
    const publishing = receipt([[50000]]);
    const saved = [receipt([[1000]]), publishing];
    // (1000 + 50000) / 2 = 25500: tramo 4; contándolo dos veces saldría 33667, tramo 5.
    expect(averageTicketBand(saved, publishing)).toBe(4n);
    expect(averageTicketBand([], receipt([[1999]]))).toBe(1n);
  });

  it('el ticket medio guardado: importe y tramo, o nada sin recibos', () => {
    // (1000 + 3450) / 2 = 2225: 22,25 €, tramo 2 (20 a 50 €).
    expect(averageTicket([receipt([[1000]]), receipt([[1450], [2000]])])).toEqual({ cents: 2225n, band: 2n });
    expect(averageTicket([])).toBeNull();
  });

  it('el tramo del ticket medio guardado es el que se comparte al publicar uno ya guardado', () => {
    const saved = [receipt([[1000]]), receipt([[50000]])];
    expect(averageTicket(saved)?.band).toBe(averageTicketBand(saved, saved[0]!));
  });
});

describe('lo que se comparte según los interruptores', () => {
  const own = { age: 30, avgBand: 3n };

  it('nada marcado: solo productos', () => {
    expect(shareArgs([], own)).toEqual({ shareAmount: false, shareDate: false, ageBand: 0n, avgBand: 0n });
  });

  it('todo marcado: importe, fecha, edad y ticket medio', () => {
    expect(shareArgs(['amount', 'date', 'age', 'avgTicket'], own))
      .toEqual({ shareAmount: true, shareDate: true, ageBand: 2n, avgBand: 3n });
  });

  it('la edad marcada sin edad escrita no se comparte', () => {
    expect(shareArgs(['age'], { age: null, avgBand: 3n }).ageBand).toBe(0n);
  });

  it('la vista previa enseña lo mismo que se prueba', () => {
    // Domingo 22-11-2026 a las 23:30 UTC: ya es lunes 23 en hora fija UTC+1.
    const r = receipt([[7000], [500]], Date.UTC(2026, 10, 22, 23, 30));
    const preview = onChainPreview(r, shareArgs(['amount', 'date', 'avgTicket'], own));
    expect(preview.amountBand).toBe(3);
    expect(preview.day).toEqual({ weekday: 1, dateMs: Date.UTC(2026, 10, 23) });
    expect(preview.ageBand).toBeNull();
    expect(preview.avgBand).toBe(3);
    expect(purchaseDayOf(r).weekday).toBe(1);
  });

  it('con el día compartido, la fila del ticket dice el mismo día que el bloque on-chain', () => {
    // 00:30 del 24 de junio en hora de verano (UTC+2) es el 23 a las 22:30 UTC:
    // en hora fija UTC+1, aún martes 23.
    const r = receipt([[500]], Date.UTC(2026, 5, 23, 22, 30));
    const day = onChainPreview(r, shareArgs(['date'], own)).day!;
    expect(day.weekday).toBe(2);
    expect(purchaseDateText(day, 'es-ES')).toBe('23/6/2026');
    expect(ticketDateText(r, day, 'es-ES')).toBe(purchaseDateText(day, 'es-ES'));
    // Sin compartirlo, la fecha del dispositivo, como un ticket de papel.
    expect(ticketDateText(r, null, 'es-ES')).toBe(new Date(Date.UTC(2026, 5, 23, 22, 30)).toLocaleDateString('es-ES'));
  });

  it('sin censura, la fecha real cuadra con la hora en verano (00:30 en Madrid)', () => {
    // 24-6-2026 a las 00:30 en Madrid (UTC+2) = 23-6 a las 22:30 UTC.
    const r = receipt([[500]], Date.UTC(2026, 5, 23, 22, 30));
    const day = purchaseDayOf(r);
    const madrid = { timeZone: 'Europe/Madrid' };
    expect(ticketDateText(r, day, 'es-ES', { ...madrid, plain: true })).toBe('24/6/2026');
    expect(ticketDateText(r, null, 'es-ES', madrid)).toBe('24/6/2026');
    // Con censura sigue el día que cuenta on-chain (hora fija UTC+1).
    expect(ticketDateText(r, day, 'es-ES', madrid)).toBe('23/6/2026');
  });

  it('sin censura en invierno (00:30 en Madrid), fecha real y día on-chain coinciden', () => {
    // 24-11-2026 a las 00:30 en Madrid (UTC+1) = 23-11 a las 23:30 UTC.
    const r = receipt([[500]], Date.UTC(2026, 10, 23, 23, 30));
    const day = purchaseDayOf(r);
    const madrid = { timeZone: 'Europe/Madrid' };
    expect(ticketDateText(r, day, 'es-ES', { ...madrid, plain: true })).toBe('24/11/2026');
    expect(ticketDateText(r, day, 'es-ES', madrid)).toBe('24/11/2026');
  });
});

describe('edad de la cuenta', () => {
  it('solo vale un entero de 18 a 120', () => {
    expect(parseAge(' 18 ')).toBe(18);
    expect(parseAge('120')).toBe(120);
    expect(parseAge('17')).toBeNull();
    expect(parseAge('121')).toBeNull();
    expect(parseAge('30.5')).toBeNull();
    expect(parseAge('')).toBeNull();
  });
});
