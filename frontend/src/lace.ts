import type { ReceiptJSON as SealedReceipt, ReceiptLineJSON } from '../../contract/receipt.ts';
import { signalArgsToJSON, type SignalArgs } from '../../contract/signal.ts';
import { API_BASE, type ColorName, type Lang, type SizeKind } from './api.ts';
import { customerSecret } from './customer.ts';
import { backendErrorText, requestError, retryIfOvertaken } from './backendError.ts';
import { T } from './i18n.ts';
import { setupAuthHeader } from './setupToken.ts';

// El recibo tal y como viaja por la red y se codifica en el QR: el sellado
// (contract/receipt.ts, la única definición de su forma) más un extra.
//
// `lines` = el rollup por subcategoría, color y talla que SÍ se sella (máx
// 8). Los enums van como índice y `amount` en céntimos como string.
//
// `items` es un extra SOLO del QR/dispositivo: el desglose por producto para
// pintar el ticket original y la animación de censura. Nunca se manda al backend.
export type ReceiptLine = ReceiptLineJSON;
export type ReceiptItem = { name: string; qty: number; unitCents: number };
export type ReceiptJSON = SealedReceipt & { items?: ReceiptItem[] };

/** Lo que la tienda selló, sin el desglose por producto: lo único que sale del dispositivo. */
export function sealedPart(receipt: ReceiptJSON): SealedReceipt {
  const { store, lines, timestamp, nonce } = receipt;
  return { store, lines, timestamp, nonce };
}

// Lo que se usa de la wallet. Su submitTransaction no: envía por el nodo que
// trae configurado, y el oficial de preprod ya no existe (ver submitViaBackend).
export type ConnectedAPI = {
  getUnshieldedAddress: () => Promise<{ unshieldedAddress: string }>;
  balanceUnsealedTransaction: (txHex: string) => Promise<{ tx: string }>;
};

// PermissionRejected/Rejected son decisiones reales del usuario en el popup
// de la wallet, nunca hay que reintentarlas solos (reabriría el popup sin que
// lo haya pedido). Todo lo demás (InternalError, Disconnected, InvalidRequest,
// o incluso un error que no siga el shape de la spec, como un "request failed"
// suelto) se trata como transitorio.
export function isDeliberateWalletRejection(e: any): boolean {
  return e?.code === 'PermissionRejected' || e?.code === 'Rejected';
}

/**
 * La wallet dio la sesión por terminada: el código Disconnected de la spec,
 * o solo el texto ("Not connected to wallet", "shutdown"...), según la
 * wallet. No se reintenta: hay que volver a conectar.
 */
export function isWalletDisconnected(e: any): boolean {
  if (e?.code === 'Disconnected') return true;
  const msg = String(e?.message ?? e?.reason ?? '');
  return /not connected|disconnected|shutdown|can no longer be used/i.test(msg);
}

/** Avisa a WalletProvider de que la wallet cortó la sesión a mitad de una acción. */
export const walletEvents = new EventTarget();

/**
 * El service worker de la extensión se duerme a los pocos segundos: la primera
 * llamada lo despierta, pero se pierde y la promesa rechaza aunque la wallet
 * esté bien. Se reintenta al momento cualquier fallo que no sea un rechazo del
 * usuario, porque el texto del error varía según la wallet.
 */
async function withWalletUnavailableRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (e: any) {
      if (isWalletDisconnected(e)) {
        walletEvents.dispatchEvent(new Event('disconnected'));
        throw e;
      }
      if (isDeliberateWalletRejection(e) || attempt === maxAttempts) throw e;
      console.warn(`Wallet call failed (attempt ${attempt}/${maxAttempts}), retrying`, e);
      await new Promise(resolve => setTimeout(resolve, 300 * attempt));
    }
  }
  throw new Error('unreachable');
}

export type WalletInfo = { key: string; name: string; icon: string; rdns: string; apiVersion: string };

// Las wallets se anuncian bajo claves arbitrarias (strings fijos como 'lace'/'1am',
// o UUIDs CAIP-372 según la versión), nunca asumir una clave concreta, usar nombre/rdns.
export function listWallets(): WalletInfo[] {
  const midnight = (window as any).midnight as Record<string, any> | undefined;
  if (!midnight) return [];
  return Object.entries(midnight).map(([key, api]) => ({
    key, name: api.name, icon: api.icon, rdns: api.rdns, apiVersion: api.apiVersion,
  }));
}

export async function connectWallet(walletKey: string, networkId: string): Promise<ConnectedAPI> {
  const midnight = (window as any).midnight as Record<string, any> | undefined;
  const api = midnight?.[walletKey];
  if (!api) throw new Error('Wallet extension not found. Please install Lace or 1AM.');

  return withWalletUnavailableRetry(() => api.connect(networkId));
}

/** La wallet aún tiene otra transacción sin confirmar y no acepta una nueva (no ha enviado nada). */
export function isWalletBusy(e: unknown): boolean {
  return /already pending|transaction is pending|pending transaction/i.test((e as any)?.message ?? String(e));
}

const BUSY_WAIT_MS = 8_000;
const BUSY_MAX_WAIT_MS = 180_000;

/**
 * Algunas wallets (con su patrocinio de DUST) solo admiten una transacción
 * pendiente a la vez. En el alta de la demo van varias seguidas: si la
 * anterior aún no está cerrada para la wallet, se espera y se vuelve a pedir,
 * y la acción sigue en marcha (el botón no se suelta) hasta que entra.
 */
async function whenWalletFree<T>(fn: () => Promise<T>): Promise<T> {
  const until = Date.now() + BUSY_MAX_WAIT_MS;
  for (;;) {
    try {
      return await fn();
    } catch (e) {
      if (!isWalletBusy(e) || Date.now() > until) throw e;
      console.warn('Wallet busy with a pending transaction, waiting', e);
      await new Promise(resolve => setTimeout(resolve, BUSY_WAIT_MS));
    }
  }
}

/**
 * Envía a la red una transacción que la wallet ya pagó y selló. La envía el
 * backend por su nodo (POST /submit-tx) y no la wallet: Lace y 1AM envían
 * por el nodo oficial de preprod, que ya no existe, y su submitTransaction
 * falla siempre ("WebSocket connection failed"). No se reintenta sola: si la
 * respuesta se perdió por el camino, la transacción puede haber llegado.
 */
async function submitViaBackend(balancedHex: string): Promise<void> {
  let r: Response;
  try {
    r = await fetch(`${API_BASE}/submit-tx`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tx: balancedHex }),
    });
  } catch {
    throw new Error('The wallet signed the transaction, but the Aegis backend could not be reached to send it. Try again');
  }
  // Un backend arrancado con el código de antes de esta ruta.
  if (r.status === 404) throw new Error('This backend cannot send transactions yet (no POST /submit-tx): restart it with the current code');
  if (!r.ok) throw await requestError(r, `Failed to send the transaction (${r.status})`);
}

/**
 * La wallet paga, firma y sella la transacción, y el backend la envía tal
 * cual a la red. Devuelve la transacción sellada (hex), la misma que se
 * envió: de ahí sale su hash para el explorador (ver txHash.ts).
 */
export async function laceBalanceAndSubmit(
  lace: ConnectedAPI,
  txHex: string,
): Promise<string> {
  const { tx: balancedHex } = await whenWalletFree(() => withWalletUnavailableRetry(() => lace.balanceUnsealedTransaction(txHex)));
  await submitViaBackend(balancedHex);
  return balancedHex;
}

/** No resuelve hasta que el indexer ya sirve estado para esa dirección (mismo motivo que el resto de *ViaLace). */
async function waitForContractIndexed(contractAddress: string, lang: Lang): Promise<void> {
  const { readChainState } = await import('./chainState.ts');
  await pollUntil(async () => {
    try { await readChainState(contractAddress); return true; } catch { return false; }
  }, lang);
}

/** `setupToken`: el token de configuración del backend (ver setupToken.ts). */
export async function deployViaLace(
  lace: ConnectedAPI,
  lang: Lang,
  setupToken: string | null,
  onWaiting?: () => void,
): Promise<string> {
  const r = await fetch(`${API_BASE}/build-tx/deploy`, { headers: setupAuthHeader(setupToken) });
  if (!r.ok) throw new Error(`Build deploy tx failed: ${await r.text()}`);
  const { tx, contractAddress } = await r.json();

  await laceBalanceAndSubmit(lace, tx);

  const r2 = await fetch(`${API_BASE}/contract-address`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...setupAuthHeader(setupToken) },
    body: JSON.stringify({ address: contractAddress }),
  });
  if (!r2.ok) throw new Error(`Failed to store contract address: ${await r2.text()}`);

  onWaiting?.();
  await waitForContractIndexed(contractAddress, lang);

  return contractAddress as string;
}

const DEFAULT_SEED = {
  mobile: 312, tablet: 187, computer: 245, camera: 98, audio: 201, gaming: 278,
  shoes: 334, tops: 889, bottoms: 798, accessories: 345, outerwear: 212,
  groceries: 921, restaurant: 356, cafes: 267, fastfood: 189, localshops: 150,
  equipment: 134, clothing: 276, footwear: 355, supplements: 193,
  furniture: 88, appliances: 121, decor: 167, tools: 74,
  other: 63,
  // Lo que se comparte además de los productos (línea base inventada, ver
  // SEED_SHARED en backend/src/requests.ts): tramo del importe, día de la
  // semana de la compra, tramo de edad y tramo de ticket medio.
  ticketsUnder20: 610, tickets20to50: 720, tickets50to100: 450, tickets100to300: 260, ticketsOver300: 60,
  buysSunday: 190, buysMonday: 210, buysTuesday: 220, buysWednesday: 235, buysThursday: 260, buysFriday: 330, buysSaturday: 355,
  age18to24: 210, age25to34: 340, age35to44: 320, age45to54: 240, age55to64: 150, age65plus: 90,
  avgUnder20: 230, avg20to50: 390, avg50to100: 260, avg100to300: 140, avgOver300: 30,
};

/**
 * Pide al backend una transacción de /setup que junta varias llamadas al
 * contrato (así la wallet firma una sola vez), con el token de
 * configuración (ver setupToken.ts). null: no quedaba nada por hacer.
 */
async function buildSetupTx(path: string, body: unknown, setupToken: string | null): Promise<string | null> {
  const r = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...setupAuthHeader(setupToken) },
    body: JSON.stringify(body),
  });
  // Un backend arrancado con el código de antes de estas rutas.
  if (r.status === 404) throw new Error(`This backend cannot build this transaction yet (no POST ${path}): restart it with the current code`);
  if (!r.ok) throw await requestError(r, `Failed to build the transaction (${path})`);
  const { tx } = await r.json() as { tx?: string | null };
  return tx || null;
}

/** Una oferta de muestra tal y como la espera el backend (la forma de POST /campaigns). */
type SetupOffer = { store: string; condition: unknown; reward: unknown; discount: number; expiry?: string };

/**
 * Ofertas que caben en una petición de /setup: MAX_SETUP_OFFERS del backend
 * (backend/src/requests.ts). Cada una es una prueba más en esa petición.
 */
export const SETUP_OFFERS_PER_TX = 10;

// Vueltas como mucho al cargar las ofertas: más de las que hacen falta, por si una se queda a medias.
const MAX_SETUP_ROUNDS = 10;

/**
 * Los datos de partida de la demo: las ofertas que devuelve `missingOffers`
 * (las de muestra que falten) y, si el contrato aún no los tiene, los
 * contadores (lo decide el backend leyendo el contrato: repetirlos los
 * duplicaría). Las ofertas van de SETUP_OFFERS_PER_TX en
 * SETUP_OFFERS_PER_TX, una transacción (una firma) por tanda: cada tanda
 * espera a que la anterior se vea en el contrato. No resuelve hasta que los
 * contadores están cargados y no falta ninguna oferta.
 */
export async function loadDataViaLace(
  lace: ConnectedAPI,
  contractAddress: string,
  missingOffers: () => Promise<readonly SetupOffer[]>,
  lang: Lang,
  setupToken: string | null,
  onWaiting?: () => void,
): Promise<void> {
  const { readChainState } = await import('./chainState.ts');
  const seeded = async () => Number((await readChainState(contractAddress)).isSeeded ?? 0) > 0;
  for (let round = 0; round < MAX_SETUP_ROUNDS; round++) {
    const missing = await missingOffers();
    const batch = missing.slice(0, SETUP_OFFERS_PER_TX);
    const tx = await buildSetupTx('/build-tx/setup-data', { seed: DEFAULT_SEED, offers: batch }, setupToken);
    if (tx) await laceBalanceAndSubmit(lace, tx);
    onWaiting?.();
    const left = missing.length - batch.length;
    await pollUntil(async () => await seeded() && (await missingOffers()).length <= left, lang);
    if (left === 0) return;
  }
  throw new Error('Setup: sample offers still missing after several transactions');
}

// Asserts del contrato que casi siempre significan "la transacción anterior
// todavía no se ha confirmado en la red", no que algo esté mal de verdad.
const LIKELY_UNCONFIRMED_ASSERTS = [
  'Not a registered store',
  'Receipt not attested by a registered store',
];

/** Antepone una explicación en lenguaje llano cuando el error es uno de los asserts típicos de "aún no confirmado". */
export function explainTxError(e: unknown, lang: Lang): string {
  if (isWalletDisconnected(e)) return T[lang].walletConnectionLost;
  const known = backendErrorText(e, lang);
  if (known) return known;
  const msg = (e as any)?.message ?? String(e);
  if (LIKELY_UNCONFIRMED_ASSERTS.some((s) => msg.includes(s))) {
    return T[lang].txMaybeUnconfirmed(msg);
  }
  return msg;
}

/**
 * Solo en local: el contrato que desplegó este backend, null si responde que
 * aún no tiene ninguno, o undefined si no lo sabe (backend antiguo o caído).
 */
export async function getLocalContractAddress(): Promise<string | null | undefined> {
  const r = await fetch(`${API_BASE}/contract-address`);
  if (!r.ok) return undefined;
  const { address } = await r.json();
  return address ?? null;
}

/** Con `fresh`, el backend lo lee de la cadena aunque ya lo sepa (es más lento y lo bloquea unos segundos). */
export async function checkStoreRegistered({ fresh = false } = {}): Promise<boolean> {
  const r = await fetch(`${API_BASE}/store-registered${fresh ? '?fresh=1' : ''}`);
  if (!r.ok) return false;
  const { registered } = await r.json();
  return Boolean(registered);
}

/**
 * Consulta barata del estado de un recibo por su sello (compromiso), según
 * lo que ve el backend por el indexer. Pregunta solo la caja, que ya conoce
 * el recibo: ¿está sellado (attestReceipt confirmado)? El móvil no pregunta
 * por su recibo: mira su anulador en los conjuntos públicos que descarga
 * enteros (ver getPublicSets en rewards.ts), y nunca manda el sello, que
 * uniría el sellado con la señal.
 */
export async function isReceiptSealed(commitmentHex: string): Promise<boolean> {
  const r = await fetch(`${API_BASE}/receipt-status?commitment=${commitmentHex}`);
  if (!r.ok) return false;
  const { sealed } = await r.json() as { sealed?: unknown };
  return sealed === true;
}

/**
 * Reintenta `check` hasta que devuelva true o se agote `timeoutMs`. Cada
 * transacción se prueba en el backend con el estado actual del ledger; si se
 * lanza la siguiente antes de que el indexer refleje la anterior, el assert
 * correspondiente falla ("Not a registered store", "Receipt not attested by
 * a registered store", etc.). Este helper es lo que evita esa carrera: las
 * funciones *ViaLace y attestReceipt no resuelven hasta que su efecto es visible on-chain.
 */
export async function pollUntil(check: () => Promise<boolean>, lang: Lang, { intervalMs = 1500, timeoutMs = 120_000 } = {}): Promise<void> {
  const start = Date.now();
  while (!(await check())) {
    if (Date.now() - start > timeoutMs) throw new Error(T[lang].txConfirmTimeout);
    await new Promise((r) => setTimeout(r, intervalMs));
  }
}

/**
 * Alta de las tiendas de demo en el árbol de tiendas registradas.
 * El backend prueba; la wallet conectada balancea y firma.
 *
 * No resuelve hasta que el backend ve todas las tiendas dadas de alta (ver
 * pollUntil), para que quien llama no pueda lanzar la siguiente transacción
 * contra un estado que el indexer todavía no ha puesto al día. `onWaiting`
 * se llama justo al empezar esa espera, para que la UI pueda avisar de que
 * ya se envió y solo falta la confirmación.
 */
export async function registerStoreViaLace(
  lace: ConnectedAPI, lang: Lang, setupToken: string | null,
  missingOffers: () => Promise<readonly SetupOffer[]>, onWaiting?: () => void,
): Promise<void> {
  // La demo tiene diecisiete tiendas: la de la caja y dieciséis que publican
  // ofertas. Sus claves las guarda el backend, que da de alta las que falten
  // en el árbol de cinco en cinco, una transacción (una firma) por tanda:
  // cada tanda espera a que la anterior se vea en el contrato. Con ellas van
  // los contadores de partida, si el contrato aún no los tiene, o si no las
  // ofertas de muestra que hagan falta: las altas solas no caben en el tiempo
  // de validación que el nodo da a una transacción (ver
  // buildRegisterStoresTx en el backend).
  for (let round = 0; round < MAX_REGISTER_ROUNDS; round++) {
    const before = await registeredStores();
    if (before.total > 0 && before.registered === before.total) return;
    // Primero las ofertas de tiendas ya dadas de alta: las de las que aún
    // faltan solo valen si su alta va en la misma tanda.
    const offers = [...await missingOffers()]
      .sort((x, y) => Number(!before.ids.has(x.store)) - Number(!before.ids.has(y.store)))
      .slice(0, SETUP_OFFERS_PER_TX);
    const tx = await buildSetupTx('/register-stores', { seed: DEFAULT_SEED, offers }, setupToken);
    // Sin transacción, ya estaban todas: se comprueba igual en la vuelta siguiente.
    if (tx) await laceBalanceAndSubmit(lace, tx);
    onWaiting?.();
    // Una transacción da de alta todas sus tiendas a la vez: basta con que suba la cuenta.
    await pollUntil(async () => {
      const now = await registeredStores();
      return now.total > 0 && (now.registered > before.registered || now.registered === now.total);
    }, lang);
  }
  throw new Error('Setup: demo stores still missing after several transactions');
}

// Vueltas como mucho al dar de alta las tiendas: más de las que hacen falta (cinco por transacción).
const MAX_REGISTER_ROUNDS = 8;

/** Cuántas tiendas de demo hay, cuántas están dadas de alta y cuáles, según el backend (0 de 0 si no contesta). */
async function registeredStores(): Promise<{ total: number; registered: number; ids: Set<string> }> {
  const r = await fetch(`${API_BASE}/stores`).catch(() => null);
  if (!r?.ok) return { total: 0, registered: 0, ids: new Set() };
  const { stores } = await r.json() as { stores: { id: string; registered: boolean }[] };
  const ids = new Set(stores.filter(s => s.registered).map(s => s.id));
  return { total: stores.length, registered: ids.size, ids };
}

/**
 * ¿Puede el backend pagar las transacciones (patrocinio, ver
 * backend/src/sponsor.ts)? Si sí, el sellado y las señales funcionan sin
 * wallet y, con wallet conectada, tampoco le cuestan DUST al usuario.
 */
export async function getSponsorAvailable(): Promise<boolean> {
  try {
    const r = await fetch(`${API_BASE}/sponsor-status`);
    if (!r.ok) return false;
    const { available } = await r.json();
    return available === true;
  } catch {
    return false;
  }
}

/**
 * Con una wallet conectada, paga y firma ella: quien la conecta quiere firmar
 * cada paso. Sin wallet, las rutas que construyen una transacción con
 * `sponsor: true` la devuelven ya pagada y enviada (`sponsored`); si el
 * patrocinio no está disponible, sin pagar (`tx`), y entonces no se puede.
 * Devuelve true si la pagó el patrocinio. `onSigning` avisa justo antes de
 * pedir la firma a la wallet; `onSubmitted` recibe la transacción sellada
 * por la wallet, ya enviada.
 */
export async function payIfNotSponsored(
  lace: ConnectedAPI | null,
  built: { sponsored?: boolean; tx?: string },
  lang: Lang,
  onSigning?: () => void,
  onSubmitted?: (balancedHex: string) => void,
): Promise<boolean> {
  if (built.sponsored) return true;
  if (!lace || !built.tx) throw new Error(T[lang].sponsorUnavailable);
  onSigning?.();
  // La llamada va aparte: dentro de `onSubmitted?.(...)` no se evaluaría
  // (ni se pediría la firma) cuando quien llama no pasa `onSubmitted`.
  const balancedHex = await laceBalanceAndSubmit(lace, built.tx);
  onSubmitted?.(balancedHex);
  return false;
}

/**
 * Hash de la transacción sellada que envió la wallet. Carga ledger-v9
 * (WebAssembly) solo aquí, bajo demanda. Si algo falla, null: solo se
 * pierde el enlace al explorador, no el sellado.
 */
async function hashOfSubmitted(balancedHex: string | null): Promise<string | null> {
  if (!balancedHex) return null;
  try {
    const { txHashFromHex } = await import('./txHash.ts');
    return txHashFromHex(balancedHex);
  } catch {
    return null;
  }
}

/** Línea del rollup que la tienda manda a sellar (subcategoría y color por nombre del enum, importe en céntimos). */
export type AttestLine = {
  subcategory: string; qty: number; amount: number;
  color?: ColorName;
  size?: { scale: SizeKind; value: number };
};

/**
 * La tienda vende y sella el compromiso del recibo on-chain. Recibe el
 * rollup de la cesta (máx 8 líneas, ver fitsReceipt en catalog.ts) y devuelve
 * el recibo sellado (quien llama lo convierte en QR) y si lo pagó el
 * patrocinio. Paga el patrocinio o, si no está disponible, la wallet conectada.
 * `txHash` es el hash de la transacción de sellado, para enlazarla en el
 * explorador: con patrocinio lo da el backend (preguntando al indexer por
 * el identificador que devuelve el bot); con la wallet se calcula aquí de
 * la transacción sellada que envió. null si no se pudo saber.
 */
export async function attestReceipt(
  lace: ConnectedAPI | null,
  lines: AttestLine[],
  lang: Lang,
  onWaiting?: () => void,
): Promise<{ receipt: ReceiptJSON; sponsored: boolean; txHash: string | null }> {
  const r = await fetch(`${API_BASE}/attest-receipt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ lines, sponsor: lace === null }),
  });
  if (!r.ok) throw await requestError(r, 'Failed to build attest-receipt tx');
  const built = await r.json();
  let submittedHex: string | null = null;
  const sponsored = await payIfNotSponsored(lace, built, lang, undefined, (hex) => { submittedHex = hex; });
  onWaiting?.();
  await pollUntil(() => isReceiptSealed(built.commitmentHex), lang);
  const txHash = sponsored
    ? (typeof built.txHash === 'string' ? built.txHash : null)
    : await hashOfSubmitted(submittedHex);
  return { receipt: built.receipt as ReceiptJSON, sponsored, txHash };
}

/**
 * El usuario envía como señal un recibo ya sellado por una tienda (escaneado
 * de un QR). A diferencia de las otras acciones, esta no espera a la
 * confirmación on-chain: resuelve en cuanto la red acepta el envío, porque
 * ninguna acción posterior depende de él. Paga la wallet conectada o, sin
 * wallet, el patrocinio. Devuelve true si lo pagó el patrocinio.
 *
 * Con `localProof`, la transacción se construye y se prueba en este
 * navegador contra el proof server del usuario (ver localProver.ts) y el
 * recibo no llega al backend: solo la transacción ya probada, si la paga el
 * patrocinio. `onSigning` avisa cuando la prueba ya está y falta la firma de
 * la wallet (sin patrocinio).
 */
/**
 * Paga una transacción del cliente ya probada en su equipo (ver
 * localProver.ts): sin wallet la paga el patrocinio, que solo acepta las
 * llamadas del cliente a este contrato; con wallet, la firma y la paga ella.
 * Devuelve true si la pagó el patrocinio.
 */
export async function payLocallyProven(
  lace: ConnectedAPI | null,
  tx: string,
  sponsored: boolean,
  lang: Lang,
  onSigning?: () => void,
): Promise<boolean> {
  if (sponsored && !lace) {
    const r = await fetch(`${API_BASE}/sponsor-signal`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tx }),
    });
    if (r.ok) return true;
    throw await requestError(r, T[lang].sponsorUnavailable);
  }
  return payIfNotSponsored(lace, { tx }, lang, onSigning);
}

/**
 * `share`: lo que el cliente eligió compartir al pulsar Publicar (ver
 * signalShare.ts), los argumentos de submitPurchase.
 */
export async function submitSignal(
  lace: ConnectedAPI | null,
  receipt: ReceiptJSON,
  share: SignalArgs,
  lang: Lang,
  {
    localProof = false, sponsored = false, contractAddress = null as string | null,
    onSigning = undefined as (() => void) | undefined,
  } = {},
): Promise<boolean> {
  if (localProof) {
    if (!contractAddress) throw new Error('Contract not deployed yet');
    const address = contractAddress;
    const { proveSignalLocally } = await import('./localProver.ts');
    // Cada prueba pide antes el estado del contrato (ver proveLocally).
    // Si otra señal se adelantó (p. ej. estrenó el mismo día y
    // subcategoría), se vuelve a probar una vez sin avisar.
    return retryIfOvertaken(async () => payLocallyProven(
      lace, await proveSignalLocally(sealedPart(receipt), customerSecret(), address, share), sponsored, lang, onSigning,
    ), T[lang].sendSignalError);
  }

  // Al backend va el recibo sellado, lo que el cliente comparte y lo justo
  // para dejar el crédito de la compra: la clave PÚBLICA del cliente y la
  // aleatoriedad. El secreto no sale.
  const { buyerKeys } = await import('./proofs.ts');
  const keys = await buyerKeys(sealedPart(receipt), customerSecret());
  const r = await fetch(`${API_BASE}/build-tx/signal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ receipt: sealedPart(receipt), share: signalArgsToJSON(share), ...keys, sponsor: lace === null }),
  });
  if (!r.ok) throw await requestError(r, `Backend error ${r.status}`);
  return payIfNotSponsored(lace, await r.json(), lang, onSigning);
}
