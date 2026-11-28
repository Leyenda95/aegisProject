// Límites de lo que un cliente puede ocupar en el servidor: el tamaño del
// cuerpo de una petición y las conexiones abiertas a GET /events.
import type { Readable } from 'node:stream';

/**
 * Entero de una variable de entorno: sin ella o vacía, `fallback`; un entero
 * no negativo, ese número (0 quiere decir sin límite); cualquier otra cosa,
 * `fallback`, y se avisa en el log (sin repetir el valor).
 */
export function intFromEnv(name: string, fallback: number, value = process.env[name]): number {
  const text = value?.trim() ?? '';
  if (text === '') return fallback;
  if (!/^\d+$/.test(text)) {
    console.warn(`[limits] ${name} is not a whole number, using ${fallback}`);
    return fallback;
  }
  return Number(text);
}

// Cuerpo más grande de una petición normal. Lo más grande que llega es un
// recibo de 8 líneas con el secreto del cliente (POST /build-tx/apply y
// /build-tx/review), que no pasa de 2-3 KB: 64 KiB deja margen de sobra.
export const DEFAULT_MAX_BODY_BYTES = 64 * 1024;
// POST /sponsor-signal trae una transacción ya probada en el navegador, en
// hexadecimal, y POST /submit-tx, una ya pagada y sellada por la wallet. Una llamada a contrato de coste medio ronda los 7-8 KB (el nodo
// le da 2 µs por byte y un mínimo de 15 ms, y la señal queda justo por encima,
// ver aegis-signal-bot/src/dustWallet.ts), unos 16 KB en hexadecimal. 1 MiB
// cubre de sobra una transacción mucho mayor y queda por debajo de los 2 MiB
// que acepta el bot de patrocinio, al que se reenvía.
export const DEFAULT_MAX_TX_BODY_BYTES = 1024 * 1024;

export type BodyLimits = { body: number; tx: number };

export function bodyLimitsFromEnv(env: NodeJS.ProcessEnv = process.env): BodyLimits {
  return {
    body: intFromEnv('MAX_BODY_BYTES', DEFAULT_MAX_BODY_BYTES, env['MAX_BODY_BYTES']),
    tx: intFromEnv('MAX_TX_BODY_BYTES', DEFAULT_MAX_TX_BODY_BYTES, env['MAX_TX_BODY_BYTES']),
  };
}

/** Rutas que reciben una transacción ya probada: las únicas con el límite grande. */
const TX_ROUTES = new Set(['/sponsor-signal', '/submit-tx']);

/** Bytes que admite el cuerpo de una petición a `path` (sin la query). 0: sin límite. */
export function bodyLimitFor(path: string, limits: BodyLimits): number {
  return TX_ROUTES.has(path) ? limits.tx : limits.body;
}

/** El cuerpo pasa del límite: se responde 413. El mensaje no dice nada de lo recibido. */
export class BodyTooLargeError extends Error {
  constructor() {
    super('Request body too large');
    this.name = 'BodyTooLargeError';
  }
}

/**
 * Lee el cuerpo entero como texto, sin pasar de `limit` bytes (0: sin
 * límite). Si la petición anuncia en Content-Length más de lo admitido, falla
 * sin leer nada; si no, en cuanto lo recibido lo pasa: deja de guardarlo y
 * falla con BodyTooLargeError. Quien llama responde 413 y cierra la conexión.
 */
export function readBody(req: Readable, limit: number, contentLength?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const announced = contentLength === undefined ? NaN : Number(contentLength);
    if (limit > 0 && Number.isFinite(announced) && announced > limit) {
      reject(new BodyTooLargeError());
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    const onData = (chunk: Buffer | string) => {
      const buf = typeof chunk === 'string' ? Buffer.from(chunk) : chunk;
      size += buf.length;
      if (limit > 0 && size > limit) {
        req.off('data', onData);
        req.off('end', onEnd);
        chunks.length = 0;
        reject(new BodyTooLargeError());
        return;
      }
      chunks.push(buf);
    };
    const onEnd = () => resolve(Buffer.concat(chunks).toString('utf8'));
    req.on('data', onData);
    req.on('end', onEnd);
    req.on('error', reject);
  });
}

// Conexiones abiertas a GET /events. Cada una es un socket abierto todo el
// rato que la web está abierta, con un ping cada 25 s. Por IP: una pestaña
// abre una, y en una misma red (una oficina, la wifi de un evento) muchas
// personas comparten IP, así que 20 deja abrir varias pestañas a varias
// personas. En total, 1000 sockets casi parados caben de sobra en el
// contenedor de Railway.
export const DEFAULT_MAX_SSE_CONNECTIONS = 1000;
export const DEFAULT_MAX_SSE_PER_IP = 20;

/** Un hueco ocupado. release lo libera; llamarlo más de una vez no hace nada. */
export type Slot = { release(): void };

/**
 * Cuenta conexiones abiertas, en total y por clave (una IP). `acquire` ocupa
 * un hueco o dice por qué no queda: 'total' (el servidor está lleno, 503) o
 * 'key' (esa IP tiene demasiadas, 429). Un límite 0 no limita.
 */
export class ConnectionLimiter {
  private readonly perKey = new Map<string, number>();
  private total = 0;

  constructor(readonly maxTotal: number, readonly maxPerKey: number) {}

  acquire(key: string): Slot | 'total' | 'key' {
    if (this.maxTotal > 0 && this.total >= this.maxTotal) return 'total';
    const mine = this.perKey.get(key) ?? 0;
    if (this.maxPerKey > 0 && mine >= this.maxPerKey) return 'key';
    this.total++;
    this.perKey.set(key, mine + 1);
    let released = false;
    return {
      release: () => {
        if (released) return;
        released = true;
        this.total--;
        const left = (this.perKey.get(key) ?? 1) - 1;
        if (left <= 0) this.perKey.delete(key);
        else this.perKey.set(key, left);
      },
    };
  }

  /** Conexiones abiertas: en total, o de una clave. */
  count(key?: string): number {
    return key === undefined ? this.total : (this.perKey.get(key) ?? 0);
  }

  /** Cuántas claves tienen alguna conexión (para los tests: no se quedan claves vacías). */
  get keys(): number {
    return this.perKey.size;
  }
}
