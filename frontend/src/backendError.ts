// Errores del backend. Además del mensaje (en inglés), algunos llevan un
// código fijo (ver los TOO_MANY_* e INSIGHTS_FAILED de backend/src/api.ts):
// con él se elige su texto traducido en i18n.ts. Los que no lo traen se
// enseñan como hasta ahora, con su mensaje tal cual.
import type { Lang } from './api.ts';
import { T } from './i18n.ts';

/** Error de una petición al backend, con su código HTTP y, si lo trae, su código fijo. */
export class RequestError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string) {
    super(message);
  }
}

/** El cuerpo de una respuesta de error: `{ error, code }` si es ese JSON, o nada. */
export function parseErrorBody(text: string): { error?: string; code?: string } {
  try {
    const body: unknown = JSON.parse(text);
    if (typeof body !== 'object' || body === null) return {};
    const { error, code } = body as Record<string, unknown>;
    return {
      ...(typeof error === 'string' ? { error } : {}),
      ...(typeof code === 'string' ? { code } : {}),
    };
  } catch {
    return {};
  }
}

/**
 * El error de una respuesta que no fue bien. El mensaje es el `error` del
 * JSON; si no lo trae, `fallback` o, sin él, el cuerpo tal cual.
 */
export async function requestError(r: Response, fallback?: string): Promise<RequestError> {
  const text = await r.text().catch(() => '');
  const { error, code } = parseErrorBody(text);
  return new RequestError(error || fallback || text || r.statusText || `Request failed (${r.status})`, r.status, code);
}

/** El texto traducido de un error del backend con código conocido, o undefined. */
export function backendErrorText(e: unknown, lang: Lang): string | undefined {
  const code = e instanceof RequestError ? e.code : undefined;
  // RETRY_SIGNAL no tiene texto propio: normalmente se reintenta sin avisar
  // (ver retryIfOvertaken), y si aun así llega aquí, el error de envío de siempre.
  const texts: Record<string, string> = { ...T[lang].backendErrors, RETRY_SIGNAL: T[lang].sendSignalError };
  return code !== undefined && Object.prototype.hasOwnProperty.call(texts, code) ? texts[code] : undefined;
}

/**
 * El patrocinio rechazó una transacción probada en este equipo (señal,
 * aplicar a una oferta o reseña) porque otra cambió antes el estado del
 * contrato: hay que volver a probarla.
 */
export function isRetrySignal(e: unknown): boolean {
  return e instanceof RequestError && e.code === 'RETRY_SIGNAL';
}

// Antes de volver a probar, lo que tarda un bloque: así el estado que se
// pide ya trae la transacción que se adelantó (lo mismo espera el backend).
export const RETRY_SIGNAL_DELAY_MS = 6_000;

/**
 * Prueba y envía (`attempt`, que pide de nuevo el estado del contrato cada
 * vez) y, si otra transacción se adelantó, lo repite una vez sin avisar. Si
 * vuelve a pasar, falla con `failText`, el error de siempre de esa acción.
 */
export async function retryIfOvertaken<R>(
  attempt: () => Promise<R>,
  failText: string,
  delayMs = RETRY_SIGNAL_DELAY_MS,
): Promise<R> {
  try {
    return await attempt();
  } catch (e) {
    if (!isRetrySignal(e)) throw e;
  }
  await new Promise(resolve => setTimeout(resolve, delayMs));
  try {
    return await attempt();
  } catch (again) {
    if (isRetrySignal(again)) throw new Error(failText);
    throw again;
  }
}
