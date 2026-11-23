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
  const texts: Record<string, string> = T[lang].backendErrors;
  return code !== undefined && Object.prototype.hasOwnProperty.call(texts, code) ? texts[code] : undefined;
}
