import type { ReceiptJSON } from './lace.ts';

// El recibo que viaja en el QR puede crecer bastante (una linea por producto
// distinto, con nombre y precio). Para que el QR no se vuelva ilegible se
// codifica asi: se reestructura a arrays posicionales (sin claves repetidas),
// se comprime con deflate-raw (nativo del navegador, sin dependencias) y se
// pasa a base64. El prefijo marca formato y version.
//
// Formato compacto v2: [timestamp, nonce, store, lines, items]
//   lines: [[subcategory, qty, amount, color, sizeScale, size], ...]
//   items: [[name, qty, unitCents], ...]   (puede ir vacio)
//
// El v1 (sin tienda, color ni talla) era el del contrato anterior: sus
// recibos no se pueden publicar en este, asi que ya no se leen.

const PREFIX = 'AEG2:';

type CompactLine = [number, number, string, number, number, number];
type CompactItem = [string, number, number];
type Compact = [string, string, string, CompactLine[], CompactItem[]];

function toCompact(r: ReceiptJSON): Compact {
  return [
    r.timestamp,
    r.nonce,
    r.store,
    r.lines.map((l): CompactLine => [l.subcategory, l.qty, l.amount, l.color, l.sizeScale, l.size]),
    (r.items ?? []).map((i): CompactItem => [i.name, i.qty, i.unitCents]),
  ];
}

function fromCompact(c: Compact): ReceiptJSON {
  const [timestamp, nonce, store, lines, items] = c;
  const receipt: ReceiptJSON = {
    store,
    timestamp,
    nonce,
    lines: lines.map(([subcategory, qty, amount, color, sizeScale, size]) => ({ subcategory, color, sizeScale, size, qty, amount })),
  };
  if (items && items.length > 0) {
    receipt.items = items.map(([name, qty, unitCents]) => ({ name, qty, unitCents }));
  }
  return receipt;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function pipe(bytes: Uint8Array, transform: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const writer = transform.writable.getWriter();
  void writer.write(new Uint8Array(bytes)); // copia respaldada por ArrayBuffer (lo que espera la API)
  void writer.close();

  const reader = transform.readable.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) { chunks.push(value as Uint8Array); total += (value as Uint8Array).length; }
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
  return out;
}

/** Lo leído tiene forma de recibo de Aegis (del escáner o de un enlace /r#). */
export function isReceiptJSON(v: any): v is ReceiptJSON {
  const isNumber = (x: unknown) => typeof x === 'number';
  return Boolean(v) && Array.isArray(v.lines) && v.lines.length > 0
    && v.lines.every((l: any) => l && typeof l.amount === 'string'
      && [l.subcategory, l.qty, l.color, l.sizeScale, l.size].every(isNumber))
    && typeof v.store === 'string' && typeof v.timestamp === 'string' && typeof v.nonce === 'string';
}

/** ReceiptJSON -> texto para el QR (compacto + deflate + base64). */
export async function encodeReceiptForQr(receipt: ReceiptJSON): Promise<string> {
  const json = JSON.stringify(toCompact(receipt));
  const deflated = await pipe(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  return PREFIX + bytesToBase64(deflated);
}

/**
 * El enlace que lleva el QR: la cámara normal del móvil abre la web con el
 * ticket ya cargado (ver ImportReceiptPage). Lo que va detrás de # nunca se
 * manda al servidor, así que el recibo no sale del móvil.
 */
export function receiptLink(code: string): string {
  return `${window.location.origin}/r#${code}`;
}

/** Texto del QR -> ReceiptJSON. Acepta el enlace, el formato comprimido y, por tolerancia, JSON plano. */
export async function decodeReceiptFromQr(data: string): Promise<ReceiptJSON> {
  let trimmed = data.trim();
  const inLink = trimmed.indexOf(`#${PREFIX}`);
  if (inLink >= 0) trimmed = decodeURIComponent(trimmed.slice(inLink + 1));
  if (trimmed.startsWith(PREFIX)) {
    const inflated = await pipe(base64ToBytes(trimmed.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    return fromCompact(JSON.parse(new TextDecoder().decode(inflated)) as Compact);
  }
  return JSON.parse(trimmed) as ReceiptJSON;
}
