// Lo que se cuenta de un envío fallido (submitTx.ts), sin nodo: qué clase de
// fallo es cada error del cliente del nodo y que la URL del nodo, que lleva
// el token de Blockfrost, no sale en ningún mensaje.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseSubmitTxRequest } from './requests.js';
import { SubmitTxError, finalizedTx, keepUrlQueriesOutOfConsole, submitFailure, withoutUrlQueries } from './submitTx.js';

const TOKEN = 'preprodSECRETO123';
const RELAY = `wss://rpc.midnight-preprod.blockfrost.io?project_id=${TOKEN}`;

/** Un error del cliente del nodo: su etiqueta, su mensaje y, si lo hay, el motivo debajo. */
const nodeError = (tag: string, message: string, cause?: unknown) => Object.assign(new Error(message), { _tag: tag, cause });

describe('withoutUrlQueries', () => {
  it('quita de una URL lo que va tras ? o #', () => {
    expect(withoutUrlQueries(`Could not connect to ${RELAY}`)).toBe('Could not connect to wss://rpc.midnight-preprod.blockfrost.io');
    expect(withoutUrlQueries(`disconnected from ${RELAY}: 1006:: Abnormal Closure`))
      .toBe('disconnected from wss://rpc.midnight-preprod.blockfrost.io: 1006:: Abnormal Closure');
    expect(withoutUrlQueries(`https://midnight-preprod.blockfrost.io/api/v0?project_id=${TOKEN}&x=1 failed`))
      .toBe('https://midnight-preprod.blockfrost.io/api/v0 failed');
    expect(withoutUrlQueries(`ws://127.0.0.1:9944/#${TOKEN}`)).toBe('ws://127.0.0.1:9944/');
  });

  it('quita la de todas las URL del texto', () => {
    expect(withoutUrlQueries(`${RELAY} and "${RELAY}"`)).not.toContain(TOKEN);
  });

  it('deja igual un texto sin URL o con una URL sin query', () => {
    expect(withoutUrlQueries('1010: Invalid Transaction: Custom error: 104')).toBe('1010: Invalid Transaction: Custom error: 104');
    expect(withoutUrlQueries('Could not connect to ws://127.0.0.1:9944/')).toBe('Could not connect to ws://127.0.0.1:9944/');
  });
});

describe('submitFailure', () => {
  it('no llegar al nodo es "unreachable", con un mensaje fijo', () => {
    const failure = submitFailure(nodeError('ConnectionError', `Could not connect to ${RELAY}`));
    expect(failure).toBeInstanceOf(SubmitTxError);
    expect(failure.kind).toBe('unreachable');
    expect(failure.message).not.toContain('blockfrost');
  });

  it('que la conexión se corte a mitad del envío también', () => {
    const failure = submitFailure(nodeError(
      'SubmissionError', 'Transaction submission failed', new Error(`disconnected from ${RELAY}: 1006:: Abnormal Closure`),
    ));
    expect(failure.kind).toBe('unreachable');
    expect(failure.message).not.toContain(TOKEN);
  });

  it('un rechazo del nodo es "rejected" y cuenta el motivo que dio', () => {
    const failure = submitFailure(nodeError(
      'SubmissionError', 'Transaction submission failed', new Error('1010: Invalid Transaction: Custom error: 104'),
    ));
    expect(failure.kind).toBe('rejected');
    expect(failure.message).toBe('The network rejected the transaction: 1010: Invalid Transaction: Custom error: 104');
  });

  it('sin motivo debajo, cuenta el mensaje del propio error', () => {
    const failure = submitFailure(nodeError('TransactionInvalidError', 'Transaction is invalid and was rejected by the node'));
    expect(failure.kind).toBe('rejected');
    expect(failure.message).toBe('The network rejected the transaction: Transaction is invalid and was rejected by the node');
  });

  it('el motivo nunca lleva el token, ni la transacción que cuelga del error', () => {
    const err = Object.assign(
      nodeError('SubmissionError', 'Transaction submission failed', new Error(`refused by ${RELAY}`)),
      { txData: new Uint8Array([1, 2, 3]) },
    );
    const failure = submitFailure(err);
    expect(failure.message).not.toContain(TOKEN);
    expect(failure.message).toBe('The network rejected the transaction: refused by wss://rpc.midnight-preprod.blockfrost.io');
    expect(failure).not.toHaveProperty('cause');
    expect(failure).not.toHaveProperty('txData');
  });

  it('un motivo muy largo se corta', () => {
    const failure = submitFailure(nodeError('SubmissionError', 'Transaction submission failed', new Error('x'.repeat(5000))));
    expect(failure.message.length).toBeLessThan(400);
  });

  it.each([undefined, null, 'texto', {}])('algo que no es un error (%j) también da un rechazo sin romperse', (err) => {
    expect(submitFailure(err).kind).toBe('rejected');
  });
});

describe('keepUrlQueriesOutOfConsole', () => {
  it('lo que se escribe con console sale sin el token, sea texto o un error', () => {
    const original = { ...console };
    const written: unknown[] = [];
    const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
    for (const method of methods) console[method] = (...args: unknown[]) => { written.push(...args); };
    try {
      keepUrlQueriesOutOfConsole();
      // Llamarla otra vez no envuelve console dos veces.
      keepUrlQueriesOutOfConsole();
      for (const method of methods) console[method]('API-WS:', `disconnected from ${RELAY}: 1006`, new Error(`Could not connect to ${RELAY}`), 7);
    } finally {
      Object.assign(console, original);
    }
    expect(written).toHaveLength(methods.length * 4);
    expect(written.filter((value) => value === 7)).toHaveLength(methods.length);
    expect(written.map(String).join('\n')).not.toContain(TOKEN);
    expect(written.map(String).join('\n')).toContain('disconnected from wss://rpc.midnight-preprod.blockfrost.io: 1006');
  });
});

describe('finalizedTx', () => {
  // Transacción real de preview (ledger 9) con el hash y los identificadores
  // que da el indexer: la misma con la que la web prueba su hash (txHash.ts).
  const fixture = JSON.parse(
    readFileSync(new URL('../../frontend/src/txHash.fixture.json', import.meta.url), 'utf8'),
  ) as { raw: string; hash: string; identifiers: string[] };

  it('lee una transacción sellada de verdad, con su hash y sus identificadores', () => {
    const tx = finalizedTx(parseSubmitTxRequest({ tx: fixture.raw }).tx);
    expect(tx).not.toBeNull();
    expect(tx!.transactionHash().replace(/^0x/i, '').toLowerCase()).toBe(fixture.hash);
    expect(tx!.identifiers().length).toBeGreaterThan(0);
    expect(fixture.identifiers).toEqual(expect.arrayContaining(tx!.identifiers()));
  });

  it('cortada por la mitad ya no lo es', () => {
    expect(finalizedTx(parseSubmitTxRequest({ tx: fixture.raw.slice(0, fixture.raw.length / 2 - (fixture.raw.length / 2) % 2) }).tx)).toBeNull();
  });

  it.each([
    ['nada', new Uint8Array()],
    ['bytes cualesquiera', new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])],
    ['texto', new TextEncoder().encode('midnight:transaction[v9]: no lo es')],
  ])('%s no es una transacción sellada', (_, bytes) => {
    expect(finalizedTx(bytes)).toBeNull();
  });
});
