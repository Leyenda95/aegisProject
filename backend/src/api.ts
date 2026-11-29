import http from 'node:http';
import { writeFileSync } from 'node:fs';
import type { ContractAddress } from '@midnight-ntwrk/compact-runtime';
import { receiptToJSON } from '../../contract/receipt.js';
import {
  readState, buildDeployTx, buildSignalTx, buildSeedTx, buildSetupDataTx,
  buildRegisterStoreTx, buildRegisterStoresTx, buildAttestReceiptTx, areStoresRegistered, newReceipt, readStores,
  buildCreateCampaignTx, buildApplyOfferTx, buildRedeemCouponTx, buildReviewTx, campaignStore, readCampaigns,
  getCouponStatus, getReceiptStatus, getContractStatesHex, readPublicSets, invalidateLedgerCache, isCustomerTx, OPEN_STORE_IDS,
} from './contract.js';
import { generateInsights, insightsCache, insightsCacheKey } from './agent.js';
import {
  COUNTER_FIELDS, campaignDates, campaignsWithMarket, latestCounters, liveSnapshot, onContractAction, onLiveEvent, overLegacyBase, parseRange, readCrosses, readHistory, readPeriodStates, servesMarket, trackContractHistory,
  txHashByIdentifier, type CampaignWithDate,
} from './history.js';
import {
  RequestError,
  parseApplyRequest, parseAttestRequest, parseCrossesQuery, parseCampaignRequest, parseCouponStatusQuery, parseInsightsQuery, parseRedeemRequest,
  parseReceiptStatusQuery, parseRegisterStoreRequest, parseRegisterStoresRequest, parseReviewRequest, parseSeedRequest, parseSetupDataRequest, parseSignalRequest,
  parseSubmitTxRequest,
} from './requests.js';
import { SubmitTxError, finalizedTx, submitFinalizedTx, type SubmitFailure } from './submitTx.js';
import { checkSetupToken, type SetupAccess } from './setupToken.js';
import { isSubmissionRejected, sponsorAvailable, sponsorConfigured, sponsorTx, takeSponsorQuota } from './sponsor.js';
import { clientIp, perIpLimit, type Reservation } from './rateLimit.js';
import {
  BodyTooLargeError, ConnectionLimiter, DEFAULT_MAX_SSE_CONNECTIONS, DEFAULT_MAX_SSE_PER_IP,
  bodyLimitFor, bodyLimitsFromEnv, intFromEnv, readBody,
} from './requestLimits.js';
import type { AegisProviders } from './providers.js';
import type { NetworkConfig } from './config.js';

const NETWORK = process.env['MIDNIGHT_NETWORK'] ?? 'local';
// Rama experimental: su contrato va en su propio archivo, y el de main no se toca.
const ADDRESS_FILE = `.contract-address-${NETWORK}-experimental`;
// Ver MOCK_CHAIN en contract.ts, aquí solo se usa para no exigir un
// contrato desplegado en las rutas que en modo mock no lo necesitan, y para
// rechazar las que en ese modo no están.
const MOCK_CHAIN = process.env['MOCK_CHAIN'] === 'true';
const NOT_DEPLOYED = 'Contract not deployed yet';
const NOT_WITH_MOCK_CHAIN = 'Not available with MOCK_CHAIN';
const SETUP_DISABLED = 'Setup is disabled on this server (SETUP_TOKEN not set)';
const BAD_SETUP_TOKEN = 'Missing or invalid setup token';
// Errores que la web enseña a quien usa la demo: además del mensaje en
// inglés llevan un código fijo, con el que la web elige su texto traducido.
// Cambiar un código obliga a cambiarlo también en frontend/src/backendError.ts.
const TOO_MANY_SPONSORED = {
  error: 'Too many sponsored transactions from this connection, try again later', code: 'TOO_MANY_SPONSORED',
};
const TOO_MANY_CAMPAIGNS = { error: 'Too many offers from this connection, try again later', code: 'TOO_MANY_CAMPAIGNS' };
const TOO_MANY_INSIGHTS = { error: 'Too many reports from this connection, try again later', code: 'TOO_MANY_INSIGHTS' };
const INSIGHTS_FAILED = { error: 'The report could not be generated, try again later', code: 'INSIGHTS_FAILED' };
const TOO_MANY_CROSSES = { error: 'Too many lab queries from this connection, try again later', code: 'TOO_MANY_CROSSES' };
const TOO_MANY_SUBMITS = { error: 'Too many transactions from this connection, try again later', code: 'TOO_MANY_SUBMITS' };
// POST /submit-tx: el código HTTP y el código fijo de cada forma de no enviar
// una transacción (ver SubmitFailure en submitTx.ts). El mensaje lo da el error.
const SUBMIT_FAILURES: Record<SubmitFailure, { status: number; code: string }> = {
  unreachable: { status: 502, code: 'NODE_UNREACHABLE' },
  timeout: { status: 504, code: 'NODE_TIMEOUT' },
  rejected: { status: 422, code: 'TX_REJECTED' },
  failed: { status: 500, code: 'SUBMIT_FAILED' },
};
// La red rechazó una llamada probada en el navegador porque otra cambió antes
// el estado que leyó (ver isSubmissionRejected): hay que volver a probarla.
const RETRY_SIGNAL = {
  error: 'Another transaction changed the contract first, prove this one again', code: 'RETRY_SIGNAL',
};
// Antes de volver a probar una señal rechazada, lo que tarda un bloque: así
// el indexer ya enseña la transacción que se adelantó.
const CLASH_RETRY_DELAY_MS = 6_000;

const HOUR_MS = 60 * 60 * 1000;
// Los límites por IP salen de variables de entorno (ver perIpLimit y
// backend/.env.example); sin ellas, o a 0, no hay límite.
// Ofertas por IP y hora con las tiendas abiertas a las visitas (a y b). Sin
// tope global: el paso `offer` del tour publica una, y un tope común lo
// bloquearía para todos en cuanto alguien lo agotara.
const campaignsPerIp = perIpLimit('RATE_LIMIT_CAMPAIGNS_PER_HOUR', HOUR_MS);
// Informes del agente por IP y hora. Solo cuentan los que llaman al modelo:
// uno servido de la caché (ver insightsCache en agent.ts) no cuesta nada.
const insightsPerIp = perIpLimit('RATE_LIMIT_INSIGHTS_PER_HOUR', HOUR_MS);
// Transacciones firmadas por una wallet que el backend envía al nodo, por IP
// y hora: cada una gasta una llamada al RPC del backend (Blockfrost en preprod).
const submitsPerIp = perIpLimit('RATE_LIMIT_SUBMIT_PER_HOUR', HOUR_MS);
// Consultas del laboratorio (GET /crosses) por IP y hora: cada una puede
// recalcular las tablas del periodo, y muchas seguidas sirven para buscar
// combinaciones que dejen ver celdas ocultas.
const crossesPerIp = perIpLimit('RATE_LIMIT_CROSSES_PER_HOUR', HOUR_MS);

type AppContext = {
  providers: AegisProviders;
  contractAddress: ContractAddress | null;
  networkId: string;
  config: NetworkConfig;
};

/**
 * Las ofertas publicadas en el contrato, de la más nueva a la más antigua,
 * con la fecha de publicación de cada una si el historial ya la sabe (ver
 * campaignDates).
 */
async function campaignsWithDates(ctx: AppContext & { contractAddress: ContractAddress }): Promise<CampaignWithDate[]> {
  const campaigns = await readCampaigns(ctx.providers, ctx.contractAddress);
  const dates = campaignDates(ctx.contractAddress, campaigns.reduce((max, c) => Math.max(max, Number(c.id) + 1), 0));
  return campaigns.map((c) => (dates[Number(c.id)] ? { ...c, publishedAt: dates[Number(c.id)]! } : c));
}

// Las últimas ofertas leídas para el mercado de /history, por contrato.
let lastMarketCampaigns: { contractAddress: string; campaigns: CampaignWithDate[] } | null = null;

/** Las ofertas para el mercado de /history; si falla la lectura, las últimas leídas de ese contrato (o ninguna). */
async function marketCampaigns(ctx: AppContext & { contractAddress: ContractAddress }): Promise<CampaignWithDate[]> {
  try {
    const campaigns = await campaignsWithDates(ctx);
    lastMarketCampaigns = { contractAddress: ctx.contractAddress, campaigns };
    return campaigns;
  } catch (err) {
    console.error('[api] /history: cannot read the offers, using the last ones read:', err instanceof Error ? err.message : err);
    return lastMarketCampaigns?.contractAddress === ctx.contractAddress ? lastMarketCampaigns.campaigns : [];
  }
}

// Último estado del contrato leído del indexer, para /state mientras
// history.ts aún no tiene el historial completo. Se responde siempre con lo
// guardado (al instante) y, si tiene más de 10 s, se pide uno nuevo por
// detrás. Solo la primera petición tras arrancar espera al indexer, y
// varias a la vez comparten una sola consulta.
const STATE_MAX_AGE_MS = 10_000;
let cachedState: { at: number; state: Awaited<ReturnType<typeof readState>> } | null = null;
let stateRefresh: Promise<Awaited<ReturnType<typeof readState>>> | null = null;

function stateFromIndexer(providers: AegisProviders, contractAddress: ContractAddress) {
  const refresh = () => {
    stateRefresh ??= readState(providers, contractAddress)
      .then((state) => { cachedState = { at: Date.now(), state }; return state; })
      .finally(() => { stateRefresh = null; });
    return stateRefresh;
  };
  if (!cachedState) return refresh();
  if (Date.now() - cachedState.at > STATE_MAX_AGE_MS) refresh().catch(() => {});
  return Promise.resolve(cachedState.state);
}

// Tamaño máximo del cuerpo de una petición (ver requestLimits.ts): uno
// general y otro mayor para las rutas que traen una transacción probada.
const BODY_LIMITS = bodyLimitsFromEnv();

/**
 * Cuerpo JSON de la petición. Uno vacío cuenta como `{}`: hay rutas en las
 * que todo es opcional. Si pasa del límite de su ruta, BodyTooLargeError.
 */
async function parseBody(req: http.IncomingMessage): Promise<any> {
  const limit = bodyLimitFor(pathOf(req.url), BODY_LIMITS);
  const body = await readBody(req, limit, req.headers['content-length']);
  if (body.trim() === '') return {};
  try { return JSON.parse(body); }
  catch { throw new RequestError('Invalid JSON'); }
}

// Cada transacción nueva del contrato (la envíe este backend, el patrocinio
// o una wallet) deja viejo el ledger guardado para /stores, /campaigns y
// /store-registered (ver readLedgerShared en contract.ts). Se olvida al verla
// llegar por la suscripción de history.ts, no al enviarla: hasta que entra en
// un bloque, el indexer sigue dando el estado de antes.
onContractAction(invalidateLedgerCache);

// Conexiones abiertas a GET /events, en total y por IP (ver requestLimits.ts).
// Con la variable a 0, sin ese límite.
const sseConnections = new ConnectionLimiter(
  intFromEnv('SSE_MAX_CONNECTIONS', DEFAULT_MAX_SSE_CONNECTIONS),
  intFromEnv('SSE_MAX_CONNECTIONS_PER_IP', DEFAULT_MAX_SSE_PER_IP),
);
// Sin código para la web: EventSource no deja leer la respuesta de error; la
// web solo ve que no hay directo y vuelve a preguntar por /state (liveEvents.ts).
const TOO_MANY_EVENTS_TOTAL = { error: 'Too many live connections on this server, try again later' };
const TOO_MANY_EVENTS_IP = { error: 'Too many live connections from this connection, try again later' };
// Lo que se sugiere esperar antes de volver a conectar (cabecera Retry-After).
const EVENTS_RETRY_AFTER_S = 60;

function json(res: http.ServerResponse, status: number, data: unknown) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

/**
 * Rutas que solo usa /setup (quien monta la demo): exigen el token de
 * configuración (ver setupToken.ts). Si no lo trae bueno, responde 403 (sin
 * SETUP_TOKEN en el servidor) o 401 y devuelve true. Se llama antes de leer
 * el cuerpo.
 */
function rejectWithoutSetupToken(req: http.IncomingMessage, res: http.ServerResponse): boolean {
  return rejectSetupAccess(setupAccess(req), res);
}

function setupAccess(req: http.IncomingMessage): SetupAccess {
  return checkSetupToken(process.env['SETUP_TOKEN'], req.headers.authorization);
}

/** Como rejectWithoutSetupToken, con el resultado de la comprobación ya hecho. */
function rejectSetupAccess(access: SetupAccess, res: http.ServerResponse): boolean {
  if (access === 'disabled') json(res, 403, { error: SETUP_DISABLED });
  else if (access === 'denied') json(res, 401, { error: BAD_SETUP_TOKEN });
  return access !== 'ok';
}

/** La ruta sin la query: lo único de una URL que va al log (la query puede llevar la llave de un cupón). */
function pathOf(url: string | undefined): string {
  return (url ?? '').split('?')[0]!;
}

/**
 * Un error para el log: su traza y las de sus causas, solo texto. El objeto
 * entero no se escribe nunca, porque los errores del SDK pueden llevar
 * colgados datos de la llamada (y en ella van recibos y secretos).
 */
function errorTrace(err: unknown): string {
  const lines: string[] = [];
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current !== undefined && current !== null; depth++) {
    lines.push(current instanceof Error ? (current.stack ?? `${current.name}: ${current.message}`) : String(current));
    current = current instanceof Error ? current.cause : undefined;
  }
  return lines.join('\ncaused by: ');
}

/**
 * El motivo de un error para quien llama. Cuando un circuito falla dentro de
 * un testigo (p. ej. la compra no tiene crédito en el árbol), el SDK lo
 * envuelve en un error genérico: el motivo es el de dentro.
 */
function errorMessage(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const wrapped = (err as { _tag?: unknown })._tag === 'ContractRuntimeError' && err.cause instanceof Error;
  return wrapped ? (err.cause as Error).message : err.message;
}

/**
 * Lo que se responde con una transacción ya probada: la transacción, para
 * que la pague la wallet conectada, o, con patrocinio, el id de la ya
 * enviada (ver sponsor.ts). Con `withHash` se añade su hash, para enlazarla
 * en el explorador: se pide al indexer (el frontend nunca habla con él, en
 * preprod el token va en la URL).
 */
async function txResponse(ctx: AppContext, tx: string, sponsor: boolean, withHash = false) {
  if (!sponsor) return { tx };
  const txId = await sponsorTx(tx);
  if (!withHash) return { sponsored: true, txId };
  return { sponsored: true, txId, txHash: await txHashByIdentifier(ctx.config.indexer, txId) };
}

// Un mensaje cada 25 s aunque no pase nada: así la web sabe que la conexión
// de /events sigue viva, y ningún proxy la cierra por inactiva.
const PING_MS = 25_000;

/**
 * GET /events (Server-Sent Events). Al conectarse, el estado del contrato y
 * sus últimas transacciones con cambios; después, cada transacción nueva en
 * cuanto llega por la suscripción de history.ts. Mientras el historial se
 * carga (tras un reinicio) no hay estado que mandar: llega en cuanto termina.
 */
function streamEvents(req: http.IncomingMessage, res: http.ServerResponse, contractAddress: string) {
  // Un hueco por conexión, en total y por IP: 503 si el servidor está lleno,
  // 429 si esa IP ya tiene demasiadas.
  const slot = sseConnections.acquire(clientIp(req));
  if (slot === 'total' || slot === 'key') {
    res.setHeader('Retry-After', String(EVENTS_RETRY_AFTER_S));
    return json(res, slot === 'total' ? 503 : 429, slot === 'total' ? TOO_MANY_EVENTS_TOTAL : TOO_MANY_EVENTS_IP);
  }
  // El hueco se libera al cerrarse la conexión, la cierre quien la cierre.
  res.on('close', () => slot.release());
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'Access-Control-Allow-Origin': '*',
    // Que un proxy por delante no se guarde los mensajes para mandarlos juntos.
    'X-Accel-Buffering': 'no',
  });
  // Si se corta, el navegador vuelve a conectarse solo a los 5 s.
  res.write('retry: 5000\n\n');
  const send = (event: string, data: unknown) => {
    // Puede llegar un aviso justo cuando el navegador ya ha cerrado la conexión.
    if (res.destroyed || res.writableEnded) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const snapshot = liveSnapshot(contractAddress);
  if (snapshot) send('snapshot', snapshot);
  const stop = onLiveEvent((event) => send(event.type, event.data));
  const ping = setInterval(() => send('ping', {}), PING_MS);
  req.on('close', () => {
    stop();
    clearInterval(ping);
  });
}

async function handleRequest(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  ctx: AppContext,
) {
  const { method, url } = req;

  if (method === 'OPTIONS') {
    // Authorization: el token de configuración de las rutas de /setup.
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' });
    res.end();
    return;
  }

  try {
    // En local el frontend no lleva dirección fija y pregunta aquí si ya hay contrato
    if (method === 'GET' && url === '/contract-address') {
      return json(res, 200, { address: ctx.contractAddress ?? null });
    }

    // El frontend manda aquí la dirección tras desplegar con la wallet
    // conectada. Con el token de configuración: si no, cualquiera podría
    // apuntar el backend a otro contrato.
    if (method === 'POST' && url === '/contract-address') {
      if (rejectWithoutSetupToken(req, res)) return;
      const { address } = await parseBody(req);
      if (!address || typeof address !== 'string') return json(res, 400, { error: 'Missing address' });
      ctx.contractAddress = address as ContractAddress;
      writeFileSync(ADDRESS_FILE, address);
      void trackContractHistory(ctx.config, ctx.contractAddress);
      return json(res, 200, { ok: true });
    }

    // Construye+prueba la tx de despliegue; la wallet la firma y la envía.
    // Prueba con la clave del admin: solo quien monta la demo, con el token.
    if (method === 'GET' && url === '/build-tx/deploy') {
      if (rejectWithoutSetupToken(req, res)) return;
      const result = await buildDeployTx(ctx.providers);
      return json(res, 200, result);
    }

    // seed suma a los contadores públicos: solo quien monta la demo, con el
    // token de configuración (además, el circuito exige la clave del admin).
    if (method === 'POST' && url === '/build-tx/seed') {
      if (rejectWithoutSetupToken(req, res)) return;
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const data = parseSeedRequest(await parseBody(req));
      const tx = await buildSeedTx(ctx.providers, ctx.contractAddress, data);
      return json(res, 200, { tx });
    }

    // Los datos de partida de /setup en UNA transacción: las ofertas de
    // muestra que falten (las manda la web) y seed, si el contrato aún no
    // tiene contadores (lo decide el backend leyendo el contrato: repetir
    // seed los duplicaría). Una sola firma en la wallet, que con su
    // patrocinio de DUST solo admite una transacción pendiente. `tx` es
    // null si no queda nada por hacer. Prueba con las claves del admin y de
    // las tiendas: solo con el token.
    if (method === 'POST' && url === '/build-tx/setup-data') {
      if (rejectWithoutSetupToken(req, res)) return;
      if (MOCK_CHAIN) return json(res, 501, { error: NOT_WITH_MOCK_CHAIN });
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const { seed, offers } = parseSetupDataRequest(await parseBody(req));
      const tx = await buildSetupDataTx(ctx.providers, ctx.contractAddress, seed, offers);
      return json(res, 200, { tx });
    }

    // Las tiendas de demo con lo que el contrato sabe de cada una:
    // si está dada de alta, cuántas reseñas tiene y cuántas estrellas suman.
    if (method === 'GET' && url === '/stores') {
      return json(res, 200, { stores: await readStores(ctx.providers, ctx.contractAddress) });
    }

    // ¿Están ya las tiendas de demo registradas on-chain? Lo comprueba
    // contra el ledger, sin necesitar wallet, así el frontend no repite el
    // alta en cada recarga (ver diseño de privacidad/backend en la memoria).
    if (method === 'GET' && url?.startsWith('/store-registered')) {
      const fresh = new URL(url, 'http://localhost').searchParams.has('fresh');
      const registered = await areStoresRegistered(ctx.providers, ctx.contractAddress, fresh);
      return json(res, 200, { registered });
    }

    // El admin da de alta una tienda de demo en el árbol de tiendas registradas.
    // El backend prueba; Lace (conectada en el navegador) balancea, firma y
    // envía. Con MOCK_CHAIN=true no hace falta contrato desplegado (ver contract.ts).
    // Prueba con la clave del admin: solo desde /setup, con el token.
    if (method === 'POST' && url === '/register-store') {
      if (rejectWithoutSetupToken(req, res)) return;
      if (!ctx.contractAddress && !MOCK_CHAIN) return json(res, 400, { error: NOT_DEPLOYED });
      const { store } = parseRegisterStoreRequest(await parseBody(req));
      const tx = await buildRegisterStoreTx(ctx.providers, ctx.contractAddress as ContractAddress, store);
      return json(res, 200, { tx });
    }

    // Como /register-store, pero las tiendas de demo que falten, hasta
    // MAX_STORES_PER_TX, en UNA transacción (una sola firma en la wallet).
    // `tx` es null si ya están todas: qué tiendas faltan lo dice el
    // contrato; si quedan más, /setup vuelve a pedirla. Si el cuerpo trae
    // `seed` y el contrato aún no tiene contadores, van en esa misma
    // transacción; si no, las de `offers` que hagan falta para que quepa.
    // `offers` dice cuántas lleva y `stores`, cuántas altas (el porqué, en
    // buildRegisterStoresTx).
    if (method === 'POST' && url === '/register-stores') {
      if (rejectWithoutSetupToken(req, res)) return;
      if (!ctx.contractAddress && !MOCK_CHAIN) return json(res, 400, { error: NOT_DEPLOYED });
      const { seed, offers } = parseRegisterStoresRequest(await parseBody(req));
      const built = await buildRegisterStoresTx(ctx.providers, ctx.contractAddress as ContractAddress, seed, offers);
      return json(res, 200, { tx: built?.tx ?? null, offers: built?.offers ?? 0, stores: built?.stores ?? 0 });
    }

    // La tienda "vende" y sella el compromiso del recibo on-chain. Igual
    // que arriba, el backend prueba; envía Lace o, si se pide, el sponsor
    // (ver sponsor.ts). Devuelve el recibo
    // completo: quien llama es responsable de convertirlo en QR y de no
    // guardarlo en ningún sitio más, ver el diseño de privacidad.
    if (method === 'POST' && url === '/attest-receipt') {
      if (!ctx.contractAddress && !MOCK_CHAIN) return json(res, 400, { error: NOT_DEPLOYED });
      const request = parseAttestRequest(await parseBody(req));
      const sponsor = request.sponsor && sponsorConfigured();
      if (sponsor && !takeSponsorQuota(req)) return json(res, 429, TOO_MANY_SPONSORED);
      const receipt = newReceipt(request.store, request.lines);
      const { tx, commitmentHex } = await buildAttestReceiptTx(
        ctx.providers, ctx.contractAddress as ContractAddress, request.store, receipt,
      );
      return json(res, 200, { ...await txResponse(ctx, tx, sponsor, true), receipt: receiptToJSON(receipt), commitmentHex });
    }

    // El usuario envía como señal un recibo ya sellado (escaneado de un QR).
    // Del cliente solo llega su clave pública: quien prueba no ve su secreto.
    if (method === 'POST' && url === '/build-tx/signal') {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const request = parseSignalRequest(await parseBody(req));
      const sponsor = request.sponsor && sponsorConfigured();
      if (sponsor && !takeSponsorQuota(req)) return json(res, 429, TOO_MANY_SPONSORED);
      const address = ctx.contractAddress;
      const build = () => buildSignalTx(
        ctx.providers, address, request.receipt, request.share, request.customerKey, request.creditRand,
      );
      const { tx, nullifierHex } = await build();
      try {
        return json(res, 200, { ...await txResponse(ctx, tx, sponsor), nullifierHex });
      } catch (err) {
        // Otra señal se adelantó (p. ej. estrenó la misma clave de
        // unitsByDay): se vuelve a probar una vez con el estado nuevo. El
        // anulador no cambia, sale del recibo.
        if (!sponsor || !isSubmissionRejected(err)) throw err;
        console.warn('[api] /build-tx/signal: the network rejected the signal, proving it again once');
        await new Promise((r) => setTimeout(r, CLASH_RETRY_DELAY_MS));
        const again = await build();
        return json(res, 200, { ...await txResponse(ctx, again.tx, sponsor), nullifierHex });
      }
    }

    // Estado público del contrato (serializado) para quien prueba su señal
    // en su propio equipo: el navegador lo necesita para ejecutar el
    // circuito, y el indexer de preprod pide un token que no puede ir allí.
    if (method === 'GET' && url === '/contract-states') {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const states = await getContractStatesHex(ctx.providers, ctx.contractAddress);
      if (!states) return json(res, 404, { error: 'Contract state not found' });
      return json(res, 200, states);
    }

    // Llamada del cliente (señal, aplicar a una oferta o reseñar) ya probada
    // en su equipo: el backend no la construye, solo comprueba que es una de
    // esas llamadas a este contrato y se la pasa al patrocinio. Sin
    // patrocinio no hace falta esta ruta, la paga la wallet.
    if (method === 'POST' && url === '/sponsor-signal') {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      if (!sponsorConfigured()) return json(res, 503, { error: 'Sponsored transactions are not configured' });
      const body = await parseBody(req) as { tx?: string };
      if (typeof body.tx !== 'string' || !isCustomerTx(body.tx, ctx.contractAddress)) {
        return json(res, 400, { error: 'Not a customer transaction for this contract' });
      }
      if (!takeSponsorQuota(req)) return json(res, 429, TOO_MANY_SPONSORED);
      try {
        return json(res, 200, { sponsored: true, txId: await sponsorTx(body.tx) });
      } catch (err) {
        // Probada en el navegador: aquí no se puede volver a probar. La web
        // pide el estado otra vez (/contract-states), la vuelve a probar y la
        // manda de nuevo.
        if (!isSubmissionRejected(err)) throw err;
        console.warn('[api] /sponsor-signal: the network rejected the transaction, asking to prove it again');
        return json(res, 409, RETRY_SIGNAL);
      }
    }

    // La wallet conectada paga, firma y sella la transacción, y a la red la
    // envía este backend por su nodo (ver submitTx.ts): el nodo que traen
    // las wallets para preprod ya no existe y su envío falla. No pide
    // contrato desplegado: por aquí pasa también la de despliegue. El backend
    // no paga nada, así que vale cualquier transacción sellada.
    if (method === 'POST' && url === '/submit-tx') {
      const { tx: bytes } = parseSubmitTxRequest(await parseBody(req));
      const tx = finalizedTx(bytes);
      if (!tx) return json(res, 400, { error: 'Not a finalized transaction' });
      // Su identificador (el último, el que devuelve la wallet del SDK al
      // enviar) y su hash, el que guarda el indexer y busca el explorador.
      const sent = { txId: tx.identifiers().at(-1) ?? null, txHash: tx.transactionHash() };
      if (!submitsPerIp.take(clientIp(req))) return json(res, 429, TOO_MANY_SUBMITS);
      try {
        await submitFinalizedTx(ctx.config.relayURL, bytes);
      } catch (err) {
        // Solo los errores ya limpios de submitTx.ts: los del SDK llevan la
        // URL del nodo (con el token de Blockfrost) y no deben llegar al log.
        if (!(err instanceof SubmitTxError)) throw new Error('Could not send the transaction');
        console.warn(`[api] /submit-tx ${err.kind}: ${err.message}`);
        const { status, code } = SUBMIT_FAILURES[err.kind];
        return json(res, status, { error: err.message, code });
      }
      return json(res, 200, sent);
    }

    // ¿Puede el backend pagar las transacciones del usuario? (ver sponsor.ts)
    // El frontend lo consulta al cargar para saber si hace falta wallet.
    if (method === 'GET' && url === '/sponsor-status') {
      return json(res, 200, { available: sponsorAvailable() });
    }

    // Consulta barata (sin probar nada) de un recibo, según lo que ve el
    // backend por el indexer, con un solo identificador por petición:
    // ?commitment= responde { sealed } (la caja, tras sellar) y ?nullifier=
    // responde { used } (el móvil, tras publicar la señal). El frontend la
    // usa para esperar a que una transacción se confirme antes de dejar
    // lanzar la siguiente, en vez de adivinar un tiempo fijo.
    if (method === 'GET' && url?.startsWith('/receipt-status')) {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const query = parseReceiptStatusQuery(new URL(url, 'http://localhost').searchParams);
      return json(res, 200, await getReceiptStatus(ctx.providers, ctx.contractAddress, query));
    }

    // Los conjuntos públicos de anuladores de señales, cupones emitidos y
    // cupones canjeados, completos y sin parámetros: el móvil comprueba en
    // el dispositivo si están los suyos, así que el backend no ve qué señal
    // ni qué cupón le interesa a cada cliente (ver publicSetsOf).
    if (method === 'GET' && url === '/public-sets') {
      if (!ctx.contractAddress) return json(res, 200, { usedReceipts: [], coupons: [], redeemedCoupons: [] });
      return json(res, 200, await readPublicSets(ctx.providers, ctx.contractAddress));
    }

    // Las ofertas publicadas en el contrato, de la más nueva a la más antigua.
    if (method === 'GET' && url === '/campaigns') {
      if (!ctx.contractAddress) return json(res, 200, { campaigns: [] });
      // Con su fecha de publicación y, con el mercado generado (solo con la
      // base histórica), su extra de solicitudes (ver campaignsWithMarket).
      const campaigns = await campaignsWithDates({ ...ctx, contractAddress: ctx.contractAddress });
      return json(res, 200, { campaigns: campaignsWithMarket(ctx.contractAddress, campaigns) });
    }

    // Una tienda de demo publica una oferta: la condición que debe cumplir
    // una compra y el descuento. Como al sellar, el backend prueba con la
    // clave de la tienda y envía la wallet conectada o el patrocinio.
    // Las tiendas de la c a la q solo las usa /setup: piden el token de
    // configuración. Con a y b publica cualquiera, con un límite por IP si
    // está configurado (que no se aplica a quien trae el token, /setup
    // también publica con ellas).
    if (method === 'POST' && url === '/campaigns') {
      if (MOCK_CHAIN) return json(res, 501, { error: NOT_WITH_MOCK_CHAIN });
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const request = parseCampaignRequest(await parseBody(req));
      const access = setupAccess(req);
      // El cupo de ofertas solo gasta las que salen bien: se reserva al
      // empezar (así varias a la vez no se cuelan) y se devuelve si algo
      // falla (sin patrocinio, la prueba, el envío), para que quien
      // reintenta vea el error de verdad y no "demasiadas ofertas". Sin
      // patrocinio, salir bien es tener la transacción lista para su wallet:
      // si luego no la firma, cuenta igual.
      let quota: Reservation | null = null;
      if (!OPEN_STORE_IDS.includes(request.store)) {
        if (rejectSetupAccess(access, res)) return;
      } else if (access !== 'ok') {
        quota = campaignsPerIp.reserve(clientIp(req));
        if (!quota) return json(res, 429, TOO_MANY_CAMPAIGNS);
      }
      try {
        const sponsor = request.sponsor && sponsorConfigured();
        if (sponsor && !takeSponsorQuota(req)) {
          quota?.release();
          return json(res, 429, TOO_MANY_SPONSORED);
        }
        const tx = await buildCreateCampaignTx(
          ctx.providers, ctx.contractAddress, request.store, request.condition, request.reward, request.discount, request.expiry,
        );
        return json(res, 200, await txResponse(ctx, tx, sponsor, true));
      } catch (err) {
        quota?.release();
        throw err;
      }
    }

    // El cliente aplica a una oferta con una compra suya que la cumple. A
    // diferencia de la señal, aquí llega su secreto: se usa para la prueba y
    // no se guarda ni se escribe en ningún sitio.
    if (method === 'POST' && url === '/build-tx/apply') {
      if (MOCK_CHAIN) return json(res, 501, { error: NOT_WITH_MOCK_CHAIN });
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const request = parseApplyRequest(await parseBody(req));
      const sponsor = request.sponsor && sponsorConfigured();
      if (sponsor && !takeSponsorQuota(req)) return json(res, 429, TOO_MANY_SPONSORED);
      const tx = await buildApplyOfferTx(
        ctx.providers, ctx.contractAddress, request.campaignId, request.receipt, request.customerSecret,
      );
      return json(res, 200, await txResponse(ctx, tx, sponsor));
    }

    // La tienda canjea el cupón que le enseña el cliente. Qué tienda de demo
    // lo prueba lo dice la campaña: solo su dueña puede canjear.
    if (method === 'POST' && url === '/redeem-coupon') {
      if (MOCK_CHAIN) return json(res, 501, { error: NOT_WITH_MOCK_CHAIN });
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const request = parseRedeemRequest(await parseBody(req));
      const store = await campaignStore(ctx.providers, ctx.contractAddress, request.campaignId);
      if (!store) return json(res, 400, { error: 'Unknown campaign, or not one of a demo store' });
      const sponsor = request.sponsor && sponsorConfigured();
      if (sponsor && !takeSponsorQuota(req)) return json(res, 429, TOO_MANY_SPONSORED);
      const tx = await buildRedeemCouponTx(ctx.providers, ctx.contractAddress, store, request.campaignId, request.key);
      return json(res, 200, await txResponse(ctx, tx, sponsor, true));
    }

    // Consulta barata de si el cupón de esa llave ya está emitido (la
    // aplicación a la oferta se confirmó) y si ya se canjeó, como
    // /receipt-status con los recibos.
    if (method === 'GET' && url?.startsWith('/coupon-status')) {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const { campaignId, key } = parseCouponStatusQuery(new URL(url, 'http://localhost').searchParams);
      return json(res, 200, await getCouponStatus(ctx.providers, ctx.contractAddress, campaignId, key));
    }

    // Reseña anónima de una tienda con una compra hecha en ella. Como al
    // aplicar a una oferta, llega el secreto del cliente y no se guarda.
    if (method === 'POST' && url === '/build-tx/review') {
      if (MOCK_CHAIN) return json(res, 501, { error: NOT_WITH_MOCK_CHAIN });
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const request = parseReviewRequest(await parseBody(req));
      const sponsor = request.sponsor && sponsorConfigured();
      if (sponsor && !takeSponsorQuota(req)) return json(res, 429, TOO_MANY_SPONSORED);
      const tx = await buildReviewTx(
        ctx.providers, ctx.contractAddress, request.store, request.stars, request.receipt, request.customerSecret,
      );
      return json(res, 200, await txResponse(ctx, tx, sponsor));
    }

    // Contadores públicos del contrato para el frontend. Pasan por aquí porque
    // el indexer de preprod pide un token que no debe acabar en el navegador.
    if (method === 'GET' && url === '/state') {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      // Desde la memoria de history.ts (al instante y sin bloquear el
      // proceso). Mientras se carga el historial, el último estado leído del
      // indexer, refrescado por detrás (ver stateFromIndexer).
      // Con el historial del contrato anterior de base (ver legacy.ts), sus
      // contadores van sumados; mientras se lee por primera vez, aún no hay estado.
      const state = latestCounters(ctx.contractAddress)
        ?? overLegacyBase(ctx.contractAddress, await stateFromIndexer(ctx.providers, ctx.contractAddress));
      if (!state) return json(res, 503, { error: 'Contract history is still loading' });
      return json(res, 200, Object.fromEntries(COUNTER_FIELDS.map((k) => [k, state[k].toString()])));
    }

    // Lo mismo que /state pero en directo, sin tener que preguntar cada
    // pocos segundos (ver streamEvents).
    if (method === 'GET' && url === '/events') {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      return streamEvents(req, res, ctx.contractAddress);
    }

    // Series de las gráficas: señales acumuladas en el periodo, el periodo
    // anterior para comparar y los contadores de los dos (ver series.ts).
    if (method === 'GET' && url?.startsWith('/history')) {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const range = parseRange(new URL(url, 'http://localhost').searchParams.get('range'));
      // Las ofertas reales, solo si hacen falta para el mercado generado (no
      // en local). Si no se pueden leer, las últimas leídas de este contrato:
      // sin ellas, el mercado se quedaría un momento sin las ofertas reales.
      const campaigns = servesMarket(ctx.contractAddress) ? await marketCampaigns({ ...ctx, contractAddress: ctx.contractAddress }) : null;
      const history = await readHistory(ctx.config, ctx.contractAddress, range, 5_000, campaigns);
      // Tras un reinicio el historial tarda en cargarse: la web vuelve a pedirlo.
      if (!history) return json(res, 503, { error: 'Contract history is still loading' });
      return json(res, 200, history);
    }

    // Cruces contados señal a señal (ver crosses.ts): solo agregados, con
    // las celdas de menos de 5 señales ocultas ya aquí.
    if (method === 'GET' && url?.startsWith('/crosses')) {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      if (!crossesPerIp.take(clientIp(req))) return json(res, 429, TOO_MANY_CROSSES);
      const query = parseCrossesQuery(new URL(url, 'http://localhost').searchParams);
      const table = await readCrosses(ctx.config, ctx.contractAddress, query, 5_000);
      if (!table) return json(res, 503, { error: 'Contract history is still loading' });
      return json(res, 200, table);
    }

    // Informe del agente. Llamar al modelo cuesta dinero: el mismo informe
    // (rango, idioma, perfil y contadores iguales) se sirve de la caché, y
    // los que sí llegan al modelo pueden tener un límite por IP.
    if (method === 'GET' && url?.startsWith('/insights')) {
      if (!ctx.contractAddress) return json(res, 400, { error: NOT_DEPLOYED });
      const params = new URL(url, 'http://localhost').searchParams;
      const { lang, store: storeProfile } = parseInsightsQuery(params);
      const range = parseRange(params.get('range'));
      // Mientras se carga el historial (tras un reinicio puede tardar mucho),
      // en vez de dejar la petición colgada se usa el estado actual, sin
      // periodo anterior con el que comparar.
      let period = await readPeriodStates(ctx.config, ctx.contractAddress, range, 10_000);
      if (!period) {
        console.log('[api] /insights: history still loading, using the current state');
        const current = await stateFromIndexer(ctx.providers, ctx.contractAddress);
        period = { range, current: overLegacyBase(ctx.contractAddress, current) ?? current, previous: null, dates: null };
      }
      const key = insightsCacheKey({
        range, lang, store: storeProfile, totalSignals: period.current.totalSignals, compared: period.previous !== null,
      });
      let report = insightsCache.get(key);
      if (!report) {
        if (!insightsPerIp.take(clientIp(req))) return json(res, 429, TOO_MANY_INSIGHTS);
        report = insightsCache.add(key, generateInsights(period, storeProfile, lang));
      }
      try {
        return json(res, 200, await report);
      } catch (err) {
        // El motivo (p. ej. la respuesta de error de Anthropic) solo va al log.
        console.error(`[api] GET /insights failed: ${errorTrace(err)}`);
        return json(res, 502, INSIGHTS_FAILED);
      }
    }

    json(res, 404, { error: 'Not found' });
  } catch (err) {
    if (err instanceof RequestError) return json(res, 400, { error: err.message });
    if (err instanceof BodyTooLargeError) {
      // El resto del cuerpo no se lee: se cierra la conexión tras responder.
      res.setHeader('Connection', 'close');
      res.on('finish', () => req.destroy());
      return json(res, 413, { error: err.message });
    }
    console.error(`[api] ${method} ${pathOf(url)} failed: ${errorTrace(err)}`);
    json(res, 500, { error: errorMessage(err) });
  }
}

export function createServer(ctx: AppContext, port = 3001): http.Server {
  ctx.contractAddress = ctx.contractAddress ?? null;
  // Empieza a cargar el historial del contrato ya al arrancar, para que el
  // primer informe por periodos no tenga que esperarlo.
  if (ctx.contractAddress) void trackContractHistory(ctx.config, ctx.contractAddress);
  const server = http.createServer((req, res) => {
    // Cuánto tarda cada petición que construye o prueba algo (las POST),
    // para ver en el log dónde se va el tiempo si la app va lenta.
    if (req.method === 'POST') {
      const started = Date.now();
      res.on('finish', () => console.log(`[api] ${pathOf(req.url)} ${res.statusCode} (${((Date.now() - started) / 1000).toFixed(1)}s)`));
    }
    void handleRequest(req, res, ctx);
  });
  server.listen(port, () => {
    console.log(`Aegis API running on http://localhost:${port}`);
  });
  return server;
}
