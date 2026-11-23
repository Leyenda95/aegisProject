// Patrocinio de transacciones: en vez de devolver la transacción para que
// la pague la wallet del usuario (Lace), el backend se la pasa al bot de
// señales (repo aegis-signal-bot, src/sponsor.ts), que la paga con su DUST
// y la envía. Así se puede usar Aegis sin wallet y sin DUST.
//
// El bot solo recibe transacciones que este backend acaba de construir y
// probar, por la red privada de Railway, con un token compartido. Para que
// nadie vacíe el DUST del bot lanzando transacciones sin parar, cada IP
// puede tener un límite de transacciones patrocinadas por hora.
//
// Variables de entorno (si falta alguna de las dos primeras, el patrocinio
// está desactivado y paga la wallet conectada):
//   SPONSOR_URL    p. ej. http://aegis-signal-bot.railway.internal:8080
//   SPONSOR_TOKEN  el mismo secreto que en el bot
//   RATE_LIMIT_SPONSOR_PER_HOUR  patrocinadas por IP y hora; sin ella o a 0, sin límite
import type http from 'node:http';
import { clientIp, perIpLimit } from './rateLimit.js';

const SPONSOR_URL = process.env['SPONSOR_URL']?.replace(/\/$/, '');
const SPONSOR_TOKEN = process.env['SPONSOR_TOKEN'];

const sponsoredPerIp = perIpLimit('RATE_LIMIT_SPONSOR_PER_HOUR', 60 * 60 * 1000);

export function sponsorConfigured(): boolean {
  return Boolean(SPONSOR_URL && SPONSOR_TOKEN);
}

async function callSponsor(route: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  return fetch(`${SPONSOR_URL}${route}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${SPONSOR_TOKEN}` },
    signal: AbortSignal.timeout(timeoutMs),
  });
}

// Último motivo registrado, para escribir en el log solo cuando cambia.
let lastStatus = '';

function logStatus(status: string): void {
  if (status === lastStatus) return;
  lastStatus = status;
  console.log(`[sponsor] ${status}`);
}

/** Pregunta al bot si su wallet está lista para pagar. */
async function checkBotReady(): Promise<boolean> {
  try {
    // Margen amplio: el bot está a ratos ocupado (procesando bloques,
    // reconectando con el indexer) y tarda varios segundos en contestar.
    const res = await callSponsor('/health', {}, 10_000);
    if (res.status === 401) { logStatus('unavailable: the bot rejected SPONSOR_TOKEN (not the same in both services?)'); return false; }
    if (!res.ok) { logStatus(`unavailable: ${SPONSOR_URL}/health answered ${res.status}`); return false; }
    const { ready } = await res.json() as { ready?: boolean };
    logStatus(ready === true ? `available at ${SPONSOR_URL}` : 'unavailable: the bot wallet is still syncing');
    return ready === true;
  } catch (err) {
    const cause = (err as { cause?: { code?: string } }).cause?.code;
    logStatus(`unavailable: cannot reach ${SPONSOR_URL} (${cause ?? (err instanceof Error ? err.message : String(err))})`);
    return false;
  }
}

// El estado se comprueba en segundo plano y se guarda: así /sponsor-status
// responde al instante, y un fallo suelto (el bot tardó en contestar) no
// lo marca como caído mientras haya respondido bien hace poco.
const CHECK_EVERY_MS = 20_000;
const GRACE_MS = 60_000;
let lastReadyAt = 0;

if (sponsorConfigured()) {
  const check = async () => { if (await checkBotReady()) lastReadyAt = Date.now(); };
  void check();
  setInterval(() => { void check(); }, CHECK_EVERY_MS).unref();
} else {
  logStatus(`disabled: ${!SPONSOR_URL ? 'SPONSOR_URL' : 'SPONSOR_TOKEN'} is not set`);
}

/** Si el bot ha estado listo para pagar en el último minuto. */
export function sponsorAvailable(): boolean {
  return sponsorConfigured() && Date.now() - lastReadyAt < GRACE_MS;
}

/** Cuenta un envío patrocinado para esa IP. Devuelve false si ya agotó su cupo de la última hora. */
export function takeSponsorQuota(req: http.IncomingMessage): boolean {
  return sponsoredPerIp.take(clientIp(req));
}

/** Pide al bot que pague y envíe la transacción. Devuelve su id. */
export async function sponsorTx(txHex: string): Promise<string> {
  // Generoso: el bot paga de una en una y puede haber otras en cola.
  const res = await callSponsor('/sponsor', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tx: txHex }),
  }, 5 * 60_000);
  const data = await res.json().catch(() => ({})) as { txId?: string; error?: string };
  if (!res.ok || !data.txId) throw new Error(`Sponsor failed: ${data.error ?? res.statusText}`);
  return data.txId;
}

/**
 * ¿Ha rechazado la red la transacción patrocinada al enviarla? Pasa cuando
 * otra transacción cambió antes el estado que esta leyó al probarse: p. ej.
 * dos señales que comparten la fecha y estrenan a la vez la misma clave de
 * unitsByDay (día y subcategoría); la segunda se probó viendo la clave sin
 * crear y el nodo la rechaza (Custom error 104, transcript rechazado, o 100,
 * efectos distintos). El bot solo devuelve el mensaje de fuera ("Transaction
 * submission error"), sin el código, así que cuenta cualquier rechazo del
 * envío; uno que no sea de estado volverá a fallar igual al reintentar. No
 * cuenta que el bot no responda o no esté listo.
 */
export function isSubmissionRejected(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current; depth++) {
    const message = (current as { message?: unknown }).message;
    if (typeof message === 'string' && /Custom error:\s*10[04]\b|Transaction submission (error|failed)/.test(message)) return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
