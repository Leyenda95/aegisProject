// Los límites de requestLimits.ts puestos en el servidor: un cuerpo que pasa
// del límite recibe 413, y GET /events no deja abrir más conexiones por IP
// de las configuradas (y devuelve el hueco al cerrarse).
import { once } from 'node:events';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Se leen al cargar api.ts, así que van antes de los imports.
vi.hoisted(() => {
  process.env['MAX_BODY_BYTES'] = '200';
  process.env['SSE_MAX_CONNECTIONS_PER_IP'] = '2';
  delete process.env['SETUP_TOKEN'];
});

const { createServer } = await import('./api.js');

describe('límites en el servidor', () => {
  let server: http.Server;
  let base: string;
  const ctx = { contractAddress: null } as Parameters<typeof createServer>[0];
  const open: http.IncomingMessage[] = [];

  beforeAll(async () => {
    server = createServer(ctx, 0);
    await once(server, 'listening');
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
  });

  afterAll(() => {
    for (const res of open) res.destroy();
    server.closeAllConnections();
    server.close();
  });

  it('un cuerpo más grande que MAX_BODY_BYTES recibe 413, sin repetir lo recibido', async () => {
    const r = await fetch(`${base}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store: 'a', note: 'secreto'.repeat(50) }),
    });
    expect(r.status).toBe(413);
    const text = await r.text();
    expect(text).not.toContain('secreto');
  });

  it('uno dentro del límite sí se lee (y lo valida requests.ts)', async () => {
    const r = await fetch(`${base}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    });
    expect(r.status).toBe(400);
  });

  /** Abre GET /events y devuelve la respuesta en cuanto llegan las cabeceras. */
  const connect = () => new Promise<http.IncomingMessage>((resolve, reject) => {
    const req = http.get(`${base}/events`, (res) => {
      if (res.statusCode === 200) open.push(res);
      else res.resume();
      resolve(res);
    });
    req.on('error', reject);
  });

  it('GET /events: hasta SSE_MAX_CONNECTIONS_PER_IP por IP, luego 429, y al cerrar se libera el hueco', async () => {
    const first = await connect();
    const second = await connect();
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    const third = await connect();
    expect(third.statusCode).toBe(429);
    expect(third.headers['retry-after']).toBe('60');

    first.destroy();
    // El servidor ve el cierre poco después.
    let again: http.IncomingMessage | null = null;
    for (let i = 0; i < 50 && again?.statusCode !== 200; i++) {
      await new Promise((r) => setTimeout(r, 20));
      again = await connect();
    }
    expect(again?.statusCode).toBe(200);
  });
});
