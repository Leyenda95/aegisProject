// POST /campaigns con RATE_LIMIT_CAMPAIGNS_PER_HOUR puesto: el límite por IP
// de las tiendas a y b se aplica, y solo gastan cupo las ofertas que salen
// bien. Sin la variable no hay límite (ver setupToken.test.ts).
import { once } from 'node:events';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

// Se lee al cargar api.ts, así que va antes de los imports.
vi.hoisted(() => {
  process.env['RATE_LIMIT_CAMPAIGNS_PER_HOUR'] = '3';
  delete process.env['SETUP_TOKEN'];
});

const build = vi.hoisted(() => ({ fail: false }));

vi.mock('./contract.js', async (importOriginal) => ({
  ...await importOriginal<typeof import('./contract.js')>(),
  buildCreateCampaignTx: vi.fn(async () => {
    if (build.fail) throw new Error('proof server down');
    return 'campaign-tx';
  }),
}));

const { createServer } = await import('./api.js');

describe('POST /campaigns con RATE_LIMIT_CAMPAIGNS_PER_HOUR', () => {
  let server: http.Server;
  let base: string;
  // Sin contrato al arrancar (no se pone a seguir su historial); se pone después.
  const ctx = { contractAddress: null } as Parameters<typeof createServer>[0];

  beforeAll(async () => {
    server = createServer(ctx, 0);
    await once(server, 'listening');
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
  });

  afterAll(() => {
    server.close();
    delete process.env['RATE_LIMIT_CAMPAIGNS_PER_HOUR'];
  });

  async function publish(store: string) {
    const r = await fetch(`${base}/campaigns`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ store, condition: {}, discount: 10 }),
    });
    return { status: r.status, body: await r.text() };
  }

  it('las que fallan no gastan cupo; las que salen bien, sí, hasta el límite y luego 429 con su código', async () => {
    build.fail = true;
    for (let i = 0; i < 5; i++) expect((await publish('a')).status).toBe(500);
    build.fail = false;
    for (let i = 0; i < 3; i++) expect((await publish(i % 2 ? 'a' : 'b')).status).toBe(200);
    const r = await publish('b');
    expect(r.status).toBe(429);
    expect(JSON.parse(r.body)).toEqual({ error: 'Too many offers from this connection, try again later', code: 'TOO_MANY_CAMPAIGNS' });
  });
});
