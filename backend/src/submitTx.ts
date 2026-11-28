/**
 * Envío a la red de una transacción que la wallet del usuario ya pagó, firmó
 * y selló (POST /submit-tx). Las wallets (Lace, 1AM) envían por el nodo que
 * traen configurado, y el oficial de preprod ya no existe: aquí la envía el
 * backend por el suyo (config.relayURL, en preprod el RPC de Blockfrost).
 *
 * No hace falta una wallet sincronizada: una transacción sellada ya lleva
 * sus pruebas, sus firmas y quién paga, y el nodo la recibe como bytes en una
 * llamada sin firmar (midnight.sendMnTransaction) y la valida él. Lo hace el
 * cliente del nodo del wallet SDK (PolkadotNodeClient), el mismo que usa por
 * dentro el servicio de envío de WalletFacade, aquí suelto y con un tope
 * para conectar (el de la wallet espera al nodo sin límite).
 *
 * La URL del nodo lleva el token de Blockfrost y el SDK la escribe en sus
 * mensajes de error. De este módulo no sale ningún error del SDK tal cual:
 * solo SubmitTxError, con el texto ya limpio (ver withoutUrlQueries).
 */
// `effect` no está entre las dependencias del backend: es la copia que trae
// el wallet SDK, cuyo cliente del nodo devuelve valores de Effect.
import { Duration, Effect, Either, Scope } from 'effect';
import { Transaction, type FinalizedTransaction } from '@midnightntwrk/ledger-v9';
import type { PolkadotNodeClient } from '@midnightntwrk/wallet-sdk/node-client/effect';

/**
 * Por qué no se envió: no se llega al nodo (no ha salido nada), el nodo no
 * contestó a tiempo (puede que sí haya salido), la red no la quiso (ya
 * enviada, mal formada, otra cambió antes el estado...) o un fallo que no es
 * ninguno de esos.
 */
export type SubmitFailure = 'unreachable' | 'timeout' | 'rejected' | 'failed';

/** El envío no salió bien. El mensaje se puede enseñar y escribir en el log: no lleva la URL del nodo. */
export class SubmitTxError extends Error {
  constructor(readonly kind: SubmitFailure, message: string) {
    super(message);
    this.name = 'SubmitTxError';
  }
}

/**
 * Los bytes, si son una transacción sellada (firmada, probada y con
 * binding), que es lo que devuelve la wallet en balanceUnsealedTransaction;
 * si no, null. Una sin probar o sin sellar no entra en ningún bloque.
 */
export function finalizedTx(bytes: Uint8Array): FinalizedTransaction | null {
  try {
    return Transaction.deserialize('signature', 'proof', 'binding', bytes);
  } catch {
    return null;
  }
}

/**
 * Quita de cada URL de un texto lo que va tras `?` o `#`: ahí viaja el token
 * de Blockfrost. La puntuación que cierra la URL en la frase se queda.
 */
export function withoutUrlQueries(text: string): string {
  return text.replace(/(\b(?:wss?|https?):\/\/[^\s?#"'`<>]+)[?#][^\s"'`<>]*?(?=[:.,;)\]]*(?:[\s"'`<>]|$))/gi, '$1');
}

/** Los mensajes de un error y de sus causas, de fuera adentro, ya limpios y sin repetir. */
function messagesOf(err: unknown): string[] {
  const messages: string[] = [];
  let current: unknown = err;
  for (let depth = 0; depth < 5 && current !== undefined && current !== null; depth++) {
    const message = (current as { message?: unknown }).message;
    const clean = typeof message === 'string' ? withoutUrlQueries(message).trim() : '';
    if (clean && !messages.includes(clean)) messages.push(clean);
    current = (current as { cause?: unknown }).cause;
  }
  return messages;
}

const NODE_UNREACHABLE = 'Could not reach the network node, so the transaction was not sent. Try again in a moment';
const NODE_TIMEOUT = 'The network node did not answer in time. The transaction may have been sent: check before sending it again';
// La conexión se cortó a mitad del envío: el cliente del nodo lo cuenta como
// un envío fallido, con el motivo del WebSocket en la causa.
const CONNECTION_LOST = /disconnected from|not connected|abnormal closure|no response received|ECONNREFUSED|ECONNRESET|ENOTFOUND|ETIMEDOUT/i;
const MAX_REASON_CHARS = 300;

/**
 * Lo que se cuenta de un envío fallido. `err` es el error del cliente del
 * nodo: un ConnectionError si no llegó a él y, si no, el envío fallido
 * ("Transaction submission failed") con el motivo que dio el nodo en `cause`
 * (p. ej. "1010: Invalid Transaction: Custom error: 104").
 */
export function submitFailure(err: unknown): SubmitTxError {
  const messages = messagesOf(err);
  if ((err as { _tag?: unknown } | null)?._tag === 'ConnectionError' || messages.some((m) => CONNECTION_LOST.test(m))) {
    return new SubmitTxError('unreachable', NODE_UNREACHABLE);
  }
  // El primer mensaje es el genérico del cliente: el motivo del nodo, si lo dio, está debajo.
  const reason = (messages.slice(1).join(': ') || messages[0] || 'no reason given').slice(0, MAX_REASON_CHARS);
  return new SubmitTxError('rejected', `The network rejected the transaction: ${reason}`);
}

// Lo que se espera a que el nodo conteste al conectar (la primera vez,
// además, se bajan sus metadatos). Pasado, no se ha enviado nada.
const CONNECT_TIMEOUT_MS = 20_000;
// Tope de un envío entero: conectar y que el nodo acepte la transacción.
const SUBMIT_TIMEOUT_MS = 60_000;
const TIMED_OUT = Symbol('timed out');

type NodeSdk = typeof import('@midnightntwrk/wallet-sdk/node-client/effect');
type Node = { sdk: NodeSdk; client: PolkadotNodeClient };

// Un solo cliente para todo el proceso: guarda los metadatos del nodo y abre
// el WebSocket solo mientras hay un envío en marcha. Se crea al primer envío,
// para que arrancar el backend (y sus tests) no cargue el cliente del nodo.
let node: { relayURL: string; ready: Promise<Node> } | null = null;

let consoleCleaned = false;

/**
 * polkadot.js (lo que usa por dentro el cliente del nodo) escribe la URL del
 * nodo en la consola cada vez que se cierra el WebSocket, o sea, tras cada
 * envío, y en preprod esa URL lleva el token de Blockfrost. Desde que se
 * crea el cliente, todo lo que se escriba con console pasa antes por
 * withoutUrlQueries.
 */
export function keepUrlQueriesOutOfConsole(): void {
  if (consoleCleaned) return;
  consoleCleaned = true;
  const clean = (value: unknown): unknown => {
    if (typeof value === 'string') return withoutUrlQueries(value);
    // Un error se escribiría con su mensaje y su traza tal cual.
    if (value instanceof Error) return withoutUrlQueries(value.stack ?? `${value.name}: ${value.message}`);
    return value;
  };
  for (const method of ['log', 'info', 'warn', 'error', 'debug'] as const) {
    const write = console[method].bind(console);
    console[method] = (...args: unknown[]) => write(...args.map(clean));
  }
}

/** El cliente del nodo de `relayURL`. Si no conecta, SubmitTxError, y el siguiente envío lo intenta de nuevo. */
function nodeClient(relayURL: string): Promise<Node> {
  if (node?.relayURL === relayURL) return node.ready;
  const ready = (async (): Promise<Node> => {
    keepUrlQueriesOutOfConsole();
    const sdk = await import('@midnightntwrk/wallet-sdk/node-client/effect');
    // El cliente vive lo que el proceso: su Scope no se cierra nunca.
    const scope = Effect.runSync(Scope.make());
    const built = await Effect.runPromise(
      sdk.PolkadotNodeClient.make({ nodeURL: new URL(relayURL), reconnectionTimeout: Duration.millis(CONNECT_TIMEOUT_MS) }).pipe(
        Effect.provideService(Scope.Scope, scope),
        Effect.either,
      ),
    );
    if (Either.isLeft(built)) throw submitFailure(built.left);
    return { sdk, client: built.right };
  })();
  const entry = { relayURL, ready };
  node = entry;
  ready.catch(() => { if (node === entry) node = null; });
  return ready;
}

/**
 * Envía al nodo de `relayURL` los bytes de una transacción sellada, tal
 * cual los dio la wallet. Resuelve cuando el nodo la acepta en su cola (aún
 * no está en un bloque: quien llama espera a ver su efecto en el contrato).
 * Si no, SubmitTxError. Al pasar `timeoutMs` el envío se interrumpe: no
 * queda nada reintentando por detrás que la mande más tarde.
 */
export async function submitFinalizedTx(relayURL: string, bytes: Uint8Array, timeoutMs = SUBMIT_TIMEOUT_MS): Promise<void> {
  let failure: SubmitTxError;
  try {
    const { sdk, client } = await nodeClient(relayURL);
    // SerializedTransaction es solo una marca de tipo sobre los bytes.
    const serialized = bytes as Parameters<typeof sdk.NodeClient.sendMidnightTransaction>[0];
    const result = await Effect.runPromise(
      sdk.NodeClient.sendMidnightTransactionAndWait(serialized, 'Submitted').pipe(
        Effect.provideService(sdk.NodeClient.NodeClient, client),
        Effect.timeoutFail({ duration: Duration.millis(timeoutMs), onTimeout: () => TIMED_OUT }),
        Effect.either,
      ),
    );
    if (Either.isRight(result)) return;
    failure = result.left === TIMED_OUT ? new SubmitTxError('timeout', NODE_TIMEOUT) : submitFailure(result.left);
  } catch (err) {
    // Ni aceptada ni rechazada: algo falló en el SDK antes de saberlo.
    failure = err instanceof SubmitTxError
      ? err
      : new SubmitTxError('failed', `Could not send the transaction: ${(messagesOf(err)[0] ?? 'unexpected error').slice(0, MAX_REASON_CHARS)}`);
  }
  throw failure;
}
