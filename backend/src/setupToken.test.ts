// El token de configuración de las rutas de /setup: la comprobación pura y
// las rutas de verdad, con el servidor HTTP levantado en un puerto libre.
import { once } from 'node:events';
import type http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createServer } from './api.js';
import { checkSetupToken } from './setupToken.js';

// Lo que prueba con la clave del admin se sustituye: aquí solo interesa si la
// petición pasa el control del token, sin crear claves ni probar nada.
vi.mock('./contract.js', async (importOriginal) => ({
  ...await importOriginal<typeof import('./contract.js')>(),
  buildDeployTx: vi.fn(async () => ({ tx: 'deploy-tx', contractAddress: 'ab'.repeat(32) })),
  buildSeedTx: vi.fn(async () => 'seed-tx'),
  buildSetupDataTx: vi.fn(async () => 'setup-data-tx'),
  buildRegisterStoresTx: vi.fn(async () => ({ tx: 'register-stores-tx', offers: 0, stores: 5 })),
  buildCreateCampaignTx: vi.fn(async () => 'campaign-tx'),
}));

// Los límites por IP se leen al cargar api.ts: aquí, sin límite (por si el
// entorno de quien corre los tests trae uno).
vi.hoisted(() => { delete process.env['RATE_LIMIT_CAMPAIGNS_PER_HOUR']; });

const TOKEN = 'token-de-prueba-largo-y-aleatorio';

describe('checkSetupToken', () => {
  it('sin SETUP_TOKEN la ruta queda deshabilitada, se mande lo que se mande', () => {
    expect(checkSetupToken(undefined, `Bearer ${TOKEN}`)).toBe('disabled');
    expect(checkSetupToken('', 'Bearer ')).toBe('disabled');
  });

  it('rechaza la petición sin token, con otro token o con otro esquema', () => {
    expect(checkSetupToken(TOKEN, undefined)).toBe('denied');
    expect(checkSetupToken(TOKEN, '')).toBe('denied');
    expect(checkSetupToken(TOKEN, 'Bearer ')).toBe('denied');
    expect(checkSetupToken(TOKEN, 'Bearer otro')).toBe('denied');
    expect(checkSetupToken(TOKEN, `Bearer ${TOKEN}x`)).toBe('denied');
    expect(checkSetupToken(TOKEN, TOKEN)).toBe('denied');
    expect(checkSetupToken(TOKEN, `Basic ${TOKEN}`)).toBe('denied');
  });

  it('acepta el token configurado', () => {
    expect(checkSetupToken(TOKEN, `Bearer ${TOKEN}`)).toBe('ok');
  });
});

/** Seed válido: 1 en cada subcategoría y en cada contador de lo compartido. */
const SEED = Object.fromEntries([
  'mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming',
  'shoes', 'tops', 'bottoms', 'accessories', 'outerwear',
  'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops',
  'equipment', 'clothing', 'footwear', 'supplements',
  'furniture', 'appliances', 'decor', 'tools', 'other',
  'ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300',
  'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
  'age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus',
  'avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300',
].map((k) => [k, 1]));

describe('rutas de /setup', () => {
  let server: http.Server;
  let base: string;
  // Sin contrato desplegado: con el token bueno las rutas que lo necesitan
  // llegan hasta ahí y responden "no desplegado" sin construir nada.
  const ctx = { contractAddress: null } as Parameters<typeof createServer>[0];
  const previous = process.env['SETUP_TOKEN'];

  beforeAll(async () => {
    server = createServer(ctx, 0);
    await once(server, 'listening');
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => { server.close(); });
  afterEach(() => {
    ctx.contractAddress = null;
    if (previous === undefined) delete process.env['SETUP_TOKEN'];
    else process.env['SETUP_TOKEN'] = previous;
  });

  async function call(method: 'GET' | 'POST', route: string, authorization?: string, body = '{}') {
    const r = await fetch(`${base}${route}`, {
      method,
      headers: {
        ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}),
        ...(authorization ? { Authorization: authorization } : {}),
      },
      ...(method === 'POST' ? { body } : {}),
    });
    return { status: r.status, body: await r.text() };
  }

  // Cada ruta y lo que responde con el token bueno, ya pasado el control.
  const routes: Array<{ method: 'GET' | 'POST'; route: string; passed: { status: number; contains: string } }> = [
    { method: 'GET', route: '/build-tx/deploy', passed: { status: 200, contains: 'deploy-tx' } },
    { method: 'POST', route: '/contract-address', passed: { status: 400, contains: 'Missing address' } },
    { method: 'POST', route: '/register-store', passed: { status: 400, contains: 'Contract not deployed yet' } },
    { method: 'POST', route: '/register-stores', passed: { status: 400, contains: 'Contract not deployed yet' } },
    { method: 'POST', route: '/build-tx/seed', passed: { status: 400, contains: 'Contract not deployed yet' } },
    { method: 'POST', route: '/build-tx/setup-data', passed: { status: 400, contains: 'Contract not deployed yet' } },
  ];

  describe.each(routes)('$method $route', ({ method, route, passed }) => {
    it('sin SETUP_TOKEN en el servidor está deshabilitada', async () => {
      delete process.env['SETUP_TOKEN'];
      expect((await call(method, route, `Bearer ${TOKEN}`)).status).toBe(403);
    });

    it('sin token, 401', async () => {
      process.env['SETUP_TOKEN'] = TOKEN;
      expect((await call(method, route)).status).toBe(401);
    });

    it('con un token malo, 401, y la respuesta no repite ningún token', async () => {
      process.env['SETUP_TOKEN'] = TOKEN;
      const r = await call(method, route, 'Bearer otro-token');
      expect(r.status).toBe(401);
      expect(r.body).not.toContain('otro-token');
      expect(r.body).not.toContain(TOKEN);
    });

    it('con el token bueno pasa el control', async () => {
      process.env['SETUP_TOKEN'] = TOKEN;
      const r = await call(method, route, `Bearer ${TOKEN}`);
      expect(r.status).toBe(passed.status);
      expect(r.body).toContain(passed.contains);
    });
  });

  it('GET /contract-address sigue siendo pública', async () => {
    delete process.env['SETUP_TOKEN'];
    const r = await call('GET', '/contract-address');
    expect(r.status).toBe(200);
  });

  it('sin el token bueno, POST /contract-address no cambia el contrato al que apunta el backend', async () => {
    process.env['SETUP_TOKEN'] = TOKEN;
    const body = JSON.stringify({ address: 'ef'.repeat(32) });
    expect((await call('POST', '/contract-address', undefined, body)).status).toBe(401);
    expect((await call('POST', '/contract-address', 'Bearer otro-token', body)).status).toBe(401);
    expect(ctx.contractAddress).toBeNull();
    expect((await call('GET', '/contract-address')).body).toBe('{"address":null}');
  });

  it('una variante de la ruta no se salta el control: no existe', async () => {
    process.env['SETUP_TOKEN'] = TOKEN;
    for (const route of ['/build-tx/deploy?x=1', '/build-tx/deploy/', '//build-tx/deploy', '/BUILD-TX/DEPLOY']) {
      expect((await call('GET', route)).status).toBe(404);
    }
  });

  // Las rutas de la demo en vivo quedan públicas a propósito: quien visita la
  // demo sella, publica, aplica y canjea sin token. Aquí, sin contrato, todas
  // llegan a "no desplegado" en vez de a un 401 o un 403.
  it.each([
    ['POST', '/attest-receipt'], ['POST', '/campaigns'], ['POST', '/redeem-coupon'],
    ['POST', '/build-tx/signal'], ['POST', '/build-tx/apply'], ['POST', '/build-tx/review'],
    ['POST', '/sponsor-signal'], ['GET', '/insights'],
  ] as const)('%s %s no pide token', async (method, route) => {
    delete process.env['SETUP_TOKEN'];
    const r = await call(method, route);
    expect(r.status).toBe(400);
    expect(r.body).toContain('Contract not deployed yet');
  });

  describe('POST /build-tx/seed valida el cuerpo', () => {
    const seed = (body: unknown) => {
      process.env['SETUP_TOKEN'] = TOKEN;
      ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
      return call('POST', '/build-tx/seed', `Bearer ${TOKEN}`, JSON.stringify(body));
    };

    it('con valores válidos construye la transacción', async () => {
      const r = await seed(SEED);
      expect(r.status).toBe(200);
      expect(r.body).toContain('seed-tx');
    });

    it('un valor no entero es un 400 que nombra el campo y no el valor', async () => {
      const r = await seed({ ...SEED, cafes: 1.5 });
      expect(r.status).toBe(400);
      expect(r.body).toContain('cafes');
      expect(r.body).not.toContain('1.5');
    });

    it('una categoría que suma más de 65535 es un 400 que la nombra', async () => {
      const r = await seed({ ...SEED, groceries: 40_000, restaurant: 40_000 });
      expect(r.status).toBe(400);
      expect(r.body).toContain('food');
      expect(r.body).not.toContain('40000');
    });

    it('JSON roto es un 400', async () => {
      process.env['SETUP_TOKEN'] = TOKEN;
      ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
      expect((await call('POST', '/build-tx/seed', `Bearer ${TOKEN}`, '{')).status).toBe(400);
    });
  });

  describe('POST /register-stores', () => {
    const registerStores = (body?: unknown) => {
      process.env['SETUP_TOKEN'] = TOKEN;
      ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
      return call('POST', '/register-stores', `Bearer ${TOKEN}`, body === undefined ? '' : JSON.stringify(body));
    };

    it('devuelve una sola transacción, con o sin los contadores de partida', async () => {
      for (const body of [undefined, {}, { seed: SEED }]) {
        const r = await registerStores(body);
        expect(r.status).toBe(200);
        expect(JSON.parse(r.body)).toEqual({ tx: 'register-stores-tx', offers: 0, stores: 5 });
      }
    });

    it('unos contadores mal formados son un 400 que nombra el campo y no el valor', async () => {
      const r = await registerStores({ seed: { ...SEED, tools: 70_000 } });
      expect(r.status).toBe(400);
      expect(r.body).toContain('tools');
      expect(r.body).not.toContain('70000');
    });
  });

  describe('POST /build-tx/setup-data valida el cuerpo', () => {
    const offer = { store: 'd', condition: {}, discount: 15 };
    const setupData = (body: unknown) => {
      process.env['SETUP_TOKEN'] = TOKEN;
      ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
      return call('POST', '/build-tx/setup-data', `Bearer ${TOKEN}`, JSON.stringify(body));
    };

    it('con contadores y ofertas válidos construye una sola transacción', async () => {
      const r = await setupData({ seed: SEED, offers: [offer, { ...offer, store: 'a' }] });
      expect(r.status).toBe(200);
      expect(JSON.parse(r.body)).toEqual({ tx: 'setup-data-tx' });
    });

    it('sin contadores es un 400', async () => {
      const r = await setupData({ offers: [offer] });
      expect(r.status).toBe(400);
      expect(r.body).toContain('Invalid seed');
    });

    it('una oferta mal formada es un 400 que dice cuál y no repite el valor', async () => {
      const r = await setupData({ seed: SEED, offers: [offer, { ...offer, discount: 250 }] });
      expect(r.status).toBe(400);
      expect(r.body).toContain('offers[1]: Invalid discount');
      expect(r.body).not.toContain('250');
    });
  });

  // Las tiendas c, d y e solo las publica /setup; a y b, cualquiera. Aquí
  // sin RATE_LIMIT_CAMPAIGNS_PER_HOUR, así que sin límite por IP; con él,
  // ver campaignLimit.test.ts.
  describe('POST /campaigns', () => {
    const offer = (store: string) => JSON.stringify({ store, condition: {}, discount: 10 });
    const publish = (store: string, authorization?: string) => {
      ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
      return call('POST', '/campaigns', authorization, offer(store));
    };

    it.each(['c', 'd', 'e', 'f', 'j', 'k', 'q'])('la tienda %s pide el token de configuración', async (store) => {
      process.env['SETUP_TOKEN'] = TOKEN;
      expect((await publish(store)).status).toBe(401);
      expect((await publish(store, 'Bearer otro-token')).status).toBe(401);
      const r = await publish(store, `Bearer ${TOKEN}`);
      expect(r.status).toBe(200);
      expect(r.body).toContain('campaign-tx');
      delete process.env['SETUP_TOKEN'];
      expect((await publish(store, `Bearer ${TOKEN}`)).status).toBe(403);
    });

    it('con el token, /setup publica con a y b sin gastar el cupo de la IP', async () => {
      process.env['SETUP_TOKEN'] = TOKEN;
      for (let i = 0; i < 12; i++) expect((await publish(i % 2 ? 'a' : 'b', `Bearer ${TOKEN}`)).status).toBe(200);
    });

    it('sin token ni RATE_LIMIT_CAMPAIGNS_PER_HOUR, a y b publican sin límite', async () => {
      delete process.env['SETUP_TOKEN'];
      for (let i = 0; i < 25; i++) expect((await publish(i % 2 ? 'a' : 'b')).status).toBe(200);
    });
  });

  it('GET /insights rechaza un idioma que no es en ni es', async () => {
    ctx.contractAddress = 'cd'.repeat(32) as typeof ctx.contractAddress;
    const r = await call('GET', '/insights?lang=fr');
    expect(r.status).toBe(400);
    expect(r.body).toContain('Invalid lang');
  });

  it('el navegador puede mandar la cabecera Authorization (CORS)', async () => {
    const r = await fetch(`${base}/build-tx/seed`, { method: 'OPTIONS' });
    expect(r.headers.get('access-control-allow-headers')).toContain('Authorization');
  });
});
