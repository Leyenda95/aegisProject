// POST /submit-tx en el servidor de verdad, con el envío al nodo sustituido:
// qué se valida antes de enviar y qué se responde según cómo acabe el envío.
import { once } from 'node:events';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

// El límite por IP se lee al cargar api.ts: aquí, 4 envíos por hora.
vi.hoisted(() => { process.env['RATE_LIMIT_SUBMIT_PER_HOUR'] = '4'; });

// Una transacción "sellada" es aquí la que empieza por el byte 0x01.
vi.mock('./submitTx.js', async (importOriginal) => ({
  ...await importOriginal<typeof import('./submitTx.js')>(),
  finalizedTx: vi.fn((bytes: Uint8Array) => (bytes[0] === 1
    ? { identifiers: () => ['id-uno', 'id-dos'], transactionHash: () => 'ab'.repeat(32) }
    : null)),
  submitFinalizedTx: vi.fn(async () => {}),
}));

const { createServer } = await import('./api.js');
const { SubmitTxError, submitFinalizedTx } = await import('./submitTx.js');
const submit = vi.mocked(submitFinalizedTx);

const RELAY = 'wss://nodo.example?project_id=secreto';

describe('POST /submit-tx', () => {
  let server: http.Server;
  let base: string;
  // Sin contrato desplegado: por aquí pasa también la transacción de despliegue.
  const ctx = { contractAddress: null, config: { relayURL: RELAY } } as Parameters<typeof createServer>[0];

  beforeAll(async () => {
    server = createServer(ctx, 0);
    await once(server, 'listening');
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => { server.close(); });
  afterEach(() => { submit.mockClear(); });

  const post = async (body: unknown) => {
    const r = await fetch(`${base}/submit-tx`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    return { status: r.status, body: await r.json() as Record<string, unknown> };
  };

  it('un cuerpo mal formado es un 400 y no llega al nodo', async () => {
    expect(await post({ tx: 'no-es-hex' })).toEqual({ status: 400, body: { error: 'Invalid tx' } });
    expect(await post({})).toEqual({ status: 400, body: { error: 'Invalid tx' } });
    expect(submit).not.toHaveBeenCalled();
  });

  it('unos bytes que no son una transacción sellada, también', async () => {
    expect(await post({ tx: '00ff' })).toEqual({ status: 400, body: { error: 'Not a finalized transaction' } });
    expect(submit).not.toHaveBeenCalled();
  });

  // Los cuatro envíos que deja el límite por IP de este archivo.
  it('envía al nodo del backend los mismos bytes y responde con su identificador y su hash', async () => {
    expect(await post({ tx: '0x01ff' })).toEqual({ status: 200, body: { txId: 'id-dos', txHash: 'ab'.repeat(32) } });
    expect(submit).toHaveBeenCalledWith(RELAY, new Uint8Array([1, 255]));
  });

  it('si el nodo la rechaza, 422 con el motivo y un código fijo', async () => {
    submit.mockRejectedValueOnce(new SubmitTxError('rejected', 'The network rejected the transaction: Custom error: 104'));
    expect(await post({ tx: '01' })).toEqual({
      status: 422, body: { error: 'The network rejected the transaction: Custom error: 104', code: 'TX_REJECTED' },
    });
  });

  it('si no se llega al nodo, 502', async () => {
    submit.mockRejectedValueOnce(new SubmitTxError('unreachable', 'Could not reach the network node'));
    expect(await post({ tx: '01' })).toEqual({
      status: 502, body: { error: 'Could not reach the network node', code: 'NODE_UNREACHABLE' },
    });
  });

  it('un error que no venga ya limpio no se cuenta ni se escribe: lleva la URL del nodo', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
    submit.mockRejectedValueOnce(new Error(`Could not connect to ${RELAY}`));
    expect(await post({ tx: '01' })).toEqual({ status: 500, body: { error: 'Could not send the transaction' } });
    expect(logged.mock.calls.flat().join(' ')).not.toContain('secreto');
    logged.mockRestore();
  });

  it('pasado el límite por IP, 429 sin enviar nada', async () => {
    const r = await post({ tx: '01' });
    expect(r.status).toBe(429);
    expect(r.body['code']).toBe('TOO_MANY_SUBMITS');
    expect(submit).not.toHaveBeenCalled();
  });
});
