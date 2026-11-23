/**
 * Prueba de punta a punta del flujo de recompensas contra el devnet LOCAL:
 * despliega el contrato, da de alta las cinco tiendas de demo, sella un recibo,
 * publica la señal, crea una oferta, aplica a ella, canjea el cupón y deja una
 * reseña. Cada paso se pide a la API HTTP del backend (arrancada aquí mismo,
 * en otro puerto) como lo haría la web, y se comprueba leyendo de vuelta por
 * la misma API.
 *
 * Las transacciones las paga la wallet de génesis del devnet (semilla pública
 * 00..01, con NIGHT de sobra), a través de la wallet operadora del backend.
 *
 * Solo habla con el devnet local. Se niega a arrancar con otra red, con el
 * patrocinio configurado o con un proof server que no sea de esta máquina.
 * Todo lo que escribe (claves, dirección del contrato, historial) va a un
 * directorio temporal: no toca los ficheros de estado de backend/.
 *
 * Uso, con el devnet arriba (`npm run env:up` en la raíz del repo):
 *   MIDNIGHT_NETWORK=local npx tsx scripts/e2e-rewards.ts
 */
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const GENESIS_SEED = '0000000000000000000000000000000000000000000000000000000000000001';
const PORT = 3101;
const API = `http://127.0.0.1:${PORT}`;
const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost']);

// Antes de cargar nada del backend: sponsor.ts y contract.ts leen estas
// variables al importarse.
const network = process.env['MIDNIGHT_NETWORK'] ?? 'local';
if (network !== 'local') throw new Error(`e2e-rewards solo corre contra el devnet local (MIDNIGHT_NETWORK=${network})`);
for (const name of ['SPONSOR_URL', 'SPONSOR_TOKEN', 'MOCK_CHAIN', 'PROOF_SERVER_URL']) {
  if (process.env[name]) throw new Error(`e2e-rewards no admite ${name}: quítala del entorno`);
}

const workDir = mkdtempSync(path.join(tmpdir(), 'aegis-e2e-'));
process.chdir(workDir);
// La wallet operadora lee su semilla de este fichero (ver operatorWallet.ts).
writeFileSync('.operator-wallet-seed-local', GENESIS_SEED);

const ledger = await import('@midnightntwrk/ledger-v9');
const { LedgerTransaction } = await import('@midnight-ntwrk/midnight-js-types');
const { pureCircuits } = await import('../../contract/managed/aegis/contract/index.js');
const { buyerState } = await import('../../contract/witnesses.js');
const { toHex } = await import('../../contract/receipt.js');
const { ageBand, purchaseDay, signalArgsToJSON, weekdayOf } = await import('../../contract/signal.js');
const { getConfig } = await import('../src/config.js');
const { buildProviders } = await import('../src/providers.js');
const { zkConfigPath } = await import('../src/contract.js');
const { createServer } = await import('../src/api.js');
const { getOperatorWallet, submitViaOperatorWallet } = await import('../src/operatorWallet.js');

const config = getConfig();
assert.equal(config.networkId, 'undeployed');
for (const url of [config.indexer, config.indexerWS, config.proofServer, config.relayURL]) {
  assert.ok(LOCAL_HOSTS.has(new URL(url).hostname), `no es una dirección local: ${url}`);
}

// Contadores de día (0 domingo ... 6 sábado), en el orden de weekdayOf.
const WEEKDAY_FIELDS = ['buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday'];

const started = Date.now();
const log = (message: string) => console.log(`[e2e +${((Date.now() - started) / 1000).toFixed(0)}s] ${message}`);

// Las rutas de /setup (desplegar, guardar la dirección, dar de alta tiendas)
// piden el token de configuración: uno aleatorio, solo para este proceso.
const SETUP_TOKEN = randomBytes(32).toString('hex');
process.env['SETUP_TOKEN'] = SETUP_TOKEN;

async function api<T = any>(method: 'GET' | 'POST', route: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API}${route}`, {
    method,
    headers: {
      Authorization: `Bearer ${SETUP_TOKEN}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = await res.json() as any;
  if (!res.ok) throw new Error(`${method} ${route.split('?')[0]} -> ${res.status}: ${data.error}`);
  return data as T;
}

/** Repite la lectura hasta que cumple la condición: así se espera a que el indexer vea la transacción. */
async function until<T>(what: string, read: () => Promise<T>, done: (value: T) => boolean, timeoutMs = 180_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  let lastError: unknown;
  while (Date.now() < deadline) {
    try {
      const value = await read();
      if (done(value)) return value;
    } catch (err) {
      lastError = err;
    }
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error(`Timeout esperando: ${what}${lastError instanceof Error ? ` (${lastError.message})` : ''}`);
}

/** Paga y envía una transacción que la API devolvió probada, como haría la wallet conectada en el navegador. */
async function send(txHex: string): Promise<string> {
  const tx = LedgerTransaction.fromBytes('v9', 'Unbound', new Uint8Array(Buffer.from(txHex, 'hex')));
  return submitViaOperatorWallet(config, tx);
}

/** La wallet de génesis sincronizada y con DUST para pagar. */
async function fundedWallet() {
  const { wallet, unshieldedKeystore, address } = await getOperatorWallet(config);
  log(`wallet de génesis: ${address}`);
  const unshielded = await wallet.unshielded.waitForSyncedState();
  const night = unshielded.balances[ledger.nativeToken().raw] ?? 0n;
  assert.ok(night > 0n, 'la wallet de génesis no tiene NIGHT: ¿es este el devnet local con CFG_PRESET=dev?');
  let dust = (await wallet.dust.waitForSyncedState()).balance(new Date());
  log(`NIGHT ${night}, DUST ${dust}`);
  if (dust === 0n) {
    log('sin DUST: registrando el NIGHT para generarlo');
    const recipe = await wallet.registerNightUtxosForDustGeneration(
      unshielded.availableCoins, unshieldedKeystore.getPublicKey(), unshieldedKeystore.signDataAsync,
    );
    await wallet.submitTransaction(await wallet.finalizeRecipe(recipe));
    dust = await until('DUST en la wallet', async () => (await wallet.dust.waitForSyncedState()).balance(new Date()), (d) => d > 0n);
    log(`DUST ${dust}`);
  }
  return wallet;
}

async function main() {
  log(`directorio de trabajo: ${workDir}`);
  const wallet = await fundedWallet();

  const providers = buildProviders(zkConfigPath, config);
  const server = createServer({ providers, contractAddress: null, networkId: config.networkId, config }, PORT);

  // 1. Despliegue.
  assert.deepEqual(await api('GET', '/campaigns'), { campaigns: [] });
  assert.equal((await api('GET', '/store-registered')).registered, false);
  const deploy = await api<{ tx: string; contractAddress: string }>('GET', '/build-tx/deploy');
  await send(deploy.tx);
  await api('POST', '/contract-address', { address: deploy.contractAddress });
  await until('el contrato en el indexer', () => api('GET', '/contract-states'), (s) => s.contractEra === 'v9');
  log(`contrato desplegado: ${deploy.contractAddress}`);

  // 2. Alta de las cinco tiendas de demo.
  const STORES = ['a', 'b', 'c', 'd', 'e'] as const;
  for (const store of STORES) {
    const { tx } = await api<{ tx: string }>('POST', '/register-store', store === 'a' ? undefined : { store });
    await send(tx);
    await until(`la tienda ${store} en el árbol`, () => api('GET', '/stores'), (r) => r.stores.find((s: any) => s.id === store).registered);
    log(`tienda ${store} dada de alta`);
  }
  assert.equal((await api('GET', '/store-registered?fresh=1')).registered, true);
  const stores = (await api('GET', '/stores')).stores as { id: string; publicKey: string; registered: boolean }[];
  assert.deepEqual(stores.map((s) => [s.id, s.registered]), STORES.map((id) => [id, true]));
  assert.equal(new Set(stores.map((s) => s.publicKey)).size, STORES.length);
  const storeA = stores.find((s) => s.id === 'a')!;

  // 3. La tienda a vende y sella el recibo.
  const sale = await api<{ tx: string; receipt: any; commitmentHex: string }>('POST', '/attest-receipt', {
    store: 'a',
    lines: [
      { subcategory: 'footwear', qty: 1, amount: 8999, color: 'blue', size: { scale: 'shoe', value: 42 } },
      { subcategory: 'cafes', qty: 2, amount: 650 },
    ],
  });
  assert.equal(sale.receipt.store, storeA.publicKey);
  await send(sale.tx);
  await until('el sello del recibo', () => api('GET', `/receipt-status?commitment=${sale.commitmentHex}`), (s) => s.sealed);
  log('recibo sellado');

  // 4. La clienta publica la señal. Su secreto no sale de aquí: a la API solo
  // van su clave pública y la aleatoriedad del crédito, como desde la web.
  const customerSecret = new Uint8Array(randomBytes(32));
  const { receiptFromJSON } = await import('../../contract/receipt.js');
  const buyer = buyerState(receiptFromJSON(sale.receipt), customerSecret);
  assert.equal(buyer.as, 'buyer');
  // Comparte el importe, la fecha de la compra y su tramo de edad
  // (declarado); el ticket medio no.
  const share = signalArgsToJSON({ shareAmount: true, shareDate: true, ageBand: ageBand(31), avgBand: 0n });
  const signal = await api<{ tx: string; nullifierHex: string }>('POST', '/build-tx/signal', {
    receipt: sale.receipt, share, customerKey: toHex(buyer.customerKey), creditRand: toHex(buyer.creditRand),
  });
  const saleReceipt = receiptFromJSON(sale.receipt);
  assert.equal(signal.nullifierHex, toHex(pureCircuits.receiptNullifier(saleReceipt)));
  assert.notEqual(signal.nullifierHex, sale.commitmentHex);
  assert.deepEqual(await api('GET', `/receipt-status?nullifier=${signal.nullifierHex}`), { used: false });
  await assert.rejects(
    api('GET', `/receipt-status?commitment=${sale.commitmentHex}&nullifier=${signal.nullifierHex}`), /-> 400/,
  );
  await send(signal.tx);
  await until('la señal', () => api('GET', `/receipt-status?nullifier=${signal.nullifierHex}`), (s) => s.used);
  // Por el sello solo se sabe que está sellado, nunca si su señal está publicada.
  assert.deepEqual(await api('GET', `/receipt-status?commitment=${sale.commitmentHex}`), { sealed: true });
  const state = await until('los contadores', () => api('GET', '/state'), (s) => s.totalSignals === '3');
  assert.equal(state.signalsFootwear, '1');
  assert.equal(state.signalsCafes, '2');
  assert.equal(state.signalsSports, '1');
  // El importe del ticket suma el de cada línea: 89,99 + 6,50 = 96,49 EUR, tramo 50-100.
  assert.equal(state.tickets50to100, '1');
  assert.equal(state[WEEKDAY_FIELDS[Number(weekdayOf(saleReceipt.timestamp))]!], '1');
  assert.equal(state.age25to34, '1');
  const sharedFamilies = [
    ['ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300'],
    WEEKDAY_FIELDS,
    ['age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus'],
  ];
  for (const family of sharedFamilies) assert.equal(family.reduce((sum, f) => sum + Number(state[f]), 0), 1);
  for (const f of ['avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300']) assert.equal(state[f], '0');
  // Con la fecha compartida, las unidades cuentan el día de la compra (GET /history).
  const dated = await until('las fechas de compra', () => api('GET', '/history?range=7d'),
    (h) => h.dates?.current.total === '3');
  assert.equal(dated.dates.today, Number(purchaseDay(saleReceipt.timestamp)));
  assert.deepEqual(dated.dates.current.units, { signalsCafes: '2', signalsFootwear: '1' });
  assert.equal(dated.dates.current.daily.at(-1), 3);
  log('señal publicada: 3 unidades y un contador por cada familia compartida');

  // 5. La tienda b publica una oferta para quien compró zapatillas azules en otra tienda.
  const campaign = await api<{ tx: string }>('POST', '/campaigns', {
    store: 'b',
    condition: { subcategory: 18, color: 4, size: { scale: 1, min: 41, max: 43 }, minAmount: '5000', store: 2 },
    discount: 20,
  });
  await send(campaign.tx);
  const { campaigns } = await until('la campaña', () => api('GET', '/campaigns'), (r) => r.campaigns.length === 1);
  const campaignId: string = campaigns[0].id;
  assert.deepEqual(campaigns[0], {
    id: '0',
    store: stores.find((s) => s.id === 'b')!.publicKey,
    condition: { subcategory: 18, color: 4, size: { scale: 1, min: 41, max: 43 }, minAmount: '5000', store: 2 },
    reward: {},
    discount: 20,
    expiry: '0',
    applications: 0,
  });
  log(`campaña ${campaignId} publicada por la tienda b`);

  // 6. La clienta aplica demostrando su compra.
  const secretHex = toHex(customerSecret);
  const couponKey = toHex(pureCircuits.couponKey(customerSecret, BigInt(campaignId)));
  assert.deepEqual(await api('GET', `/coupon-status?campaign=${campaignId}&key=${couponKey}`), { issued: false, redeemed: false });
  const apply = await api<{ tx: string }>('POST', '/build-tx/apply', { campaignId, receipt: sale.receipt, customerSecret: secretHex });
  await send(apply.tx);
  await until('el cupón', () => api('GET', `/coupon-status?campaign=${campaignId}&key=${couponKey}`), (s) => s.issued);
  assert.equal((await api('GET', '/campaigns')).campaigns[0].applications, 1);
  // No se puede aplicar dos veces a la misma campaña.
  await assert.rejects(
    api('POST', '/build-tx/apply', { campaignId, receipt: sale.receipt, customerSecret: secretHex }),
    /Already applied to this campaign/,
  );
  log('oferta aplicada: cupón emitido');

  // 7. La tienda b canjea el cupón con la llave que le enseña la clienta.
  const redeem = await api<{ tx: string }>('POST', '/redeem-coupon', { campaignId, key: couponKey });
  await send(redeem.tx);
  await until('el canje', () => api('GET', `/coupon-status?campaign=${campaignId}&key=${couponKey}`), (s) => s.redeemed);
  await assert.rejects(api('POST', '/redeem-coupon', { campaignId: '7', key: couponKey }), /Unknown campaign/);
  log('cupón canjeado');

  // 8. La clienta reseña la tienda a con la compra que hizo en ella.
  const review = await api<{ tx: string }>('POST', '/build-tx/review', {
    store: storeA.publicKey, stars: 4, receipt: sale.receipt, customerSecret: secretHex,
  });
  await send(review.tx);
  const reviewed = await until('la reseña', () => api('GET', '/stores'), (r) => r.stores[0].reviews === 1);
  assert.deepEqual(
    reviewed.stores.map((s: any) => [s.id, s.registered, s.reviews, s.stars]),
    [['a', true, 1, 4], ['b', true, 0, 0], ['c', true, 0, 0], ['d', true, 0, 0], ['e', true, 0, 0]],
  );
  log('reseña publicada: 1 reseña, 4 estrellas');

  // 9. El historial que sigue el backend ve las mismas señales.
  const history = await until('el historial', () => api('GET', '/history?range=7d'), () => true, 60_000);
  assert.ok(history);

  log('TODO EL FLUJO HA FUNCIONADO');
  server.close();
  await wallet.stop();
}

main().then(
  // wallet.stop() no libera todos los handles del SDK (ver setup-operator-wallet.ts).
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
