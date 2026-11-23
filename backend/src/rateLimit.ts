// Límites por IP de las rutas públicas (patrocinio, ofertas de las tiendas
// abiertas a las visitas, informes del agente) y la IP real de quien llama,
// que es con lo que se cuentan.
import type http from 'node:http';

/**
 * Cuenta cuántas veces ha usado algo cada clave (una IP) en la última
 * ventana de tiempo y dice si le queda cupo. Ventana deslizante: se guardan
 * las horas de cada uso y se olvidan las que ya han salido de la ventana.
 * Con límite 0 no limita nada (ni guarda nada).
 */
export class RateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(readonly limit: number, readonly windowMs: number) {}

  /** Cuenta un uso para esa clave. Devuelve false, sin contarlo, si ya agotó su cupo. */
  take(key: string, now = Date.now()): boolean {
    return this.reserve(key, now) !== null;
  }

  /**
   * Como take, pero el uso se puede devolver: para lo que solo debe contar
   * si sale bien. Mientras dura, el uso reservado ocupa cupo, así que varias
   * peticiones a la vez no se cuelan todas por el mismo hueco. Devuelve null
   * si ya no queda cupo.
   */
  reserve(key: string, now = Date.now()): Reservation | null {
    if (this.unlimited) return NOTHING_RESERVED;
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return null;
    }
    recent.push(now);
    this.hits.set(key, recent);
    let released = false;
    return {
      release: () => {
        if (released) return;
        released = true;
        // Quita ese uso, si sigue ahí (sweep puede haber olvidado ya la clave).
        const times = this.hits.get(key);
        const at = times?.indexOf(now) ?? -1;
        if (at < 0) return;
        times!.splice(at, 1);
        if (times!.length === 0) this.hits.delete(key);
      },
    };
  }

  /** Sin límite: todo pasa y no se cuenta nada. */
  get unlimited(): boolean {
    return this.limit <= 0;
  }

  /** Olvida las claves sin usos en la ventana, para que el mapa no crezca sin fin. */
  sweep(now = Date.now()): void {
    for (const [key, times] of this.hits) {
      if (times.every((t) => now - t >= this.windowMs)) this.hits.delete(key);
    }
  }

  /** Cuántas claves recuerda (para los tests). */
  get size(): number {
    return this.hits.size;
  }
}

/** Un uso reservado con RateLimiter.reserve. release lo devuelve; llamarlo más de una vez no hace nada. */
export type Reservation = { release(): void };

const NOTHING_RESERVED: Reservation = { release: () => {} };

/**
 * Límite que dice una variable de entorno: un entero positivo es el número
 * de usos por ventana; sin la variable, vacía o a 0, sin límite. Un valor que
 * no es un entero no negativo también deja sin límite, y se avisa en el log.
 */
export function limitFromEnv(name: string, value = process.env[name]): number {
  const text = value?.trim() ?? '';
  if (text === '') return 0;
  if (!/^\d+$/.test(text)) {
    console.warn(`[rateLimit] ${name} is not a whole number, so there is no limit`);
    return 0;
  }
  return Number(text);
}

/**
 * Un límite por IP con el cupo de la variable de entorno `envName` (ver
 * limitFromEnv; por defecto, sin límite), que se limpia solo cada ventana.
 */
export function perIpLimit(envName: string, windowMs: number): RateLimiter {
  const limiter = new RateLimiter(limitFromEnv(envName), windowMs);
  if (!limiter.unlimited) setInterval(() => limiter.sweep(), windowMs).unref();
  return limiter;
}

/**
 * Railway pone delante de la app un proxy que escribe en X-Real-IP la IP
 * de quien se conecta. La primera entrada de X-Forwarded-For no sirve: la
 * puede escribir el propio cliente en su petición. Las variables RAILWAY_*
 * las pone Railway en cada servicio.
 */
const BEHIND_RAILWAY_PROXY = Boolean(process.env['RAILWAY_ENVIRONMENT_ID'] ?? process.env['RAILWAY_ENVIRONMENT']);

/**
 * IP de quien llama. Detrás del proxy de Railway, la de X-Real-IP, y si no
 * viene, la de la conexión. Una llamada por la red privada de Railway no pasa
 * por el proxy: cuenta con la IP de la conexión solo si no trae X-Real-IP; si
 * la trae, se usa la que diga, porque aquí no se distingue quién la escribió.
 * En local (fuera de Railway) no se mira ninguna cabecera: cualquiera podría
 * escribirla.
 */
export function clientIpFrom(
  headers: http.IncomingHttpHeaders, remoteAddress: string | undefined, behindProxy: boolean,
): string {
  if (behindProxy) {
    // Node junta en un solo texto las cabeceras repetidas que no conoce, así
    // que X-Real-IP nunca llega como lista.
    const ip = (headers['x-real-ip'] as string | undefined)?.trim();
    if (ip) return ip;
  }
  return remoteAddress || 'unknown';
}

export function clientIp(req: http.IncomingMessage): string {
  return clientIpFrom(req.headers, req.socket.remoteAddress, BEHIND_RAILWAY_PROXY);
}
