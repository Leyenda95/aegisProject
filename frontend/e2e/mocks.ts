import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, type Page, type Route } from '@playwright/test';
import { CONTRACT_ADDRESS } from '../src/chainConfig.ts';

// Backend simulado con datos fijos y reloj congelado, para las capturas
// (screens.spec.ts): dos pasadas sobre el mismo código dan exactamente la
// misma imagen.

export const API = 'http://localhost:3001';
export const NOW = new Date('2026-10-23T10:00:00+02:00');

// Contadores del contrato: los mismos que siembra "Cargar datos demo".
export const SUBCATEGORIES: Record<string, Record<string, number>> = {
  electronics: { mobile: 312, tablet: 187, computer: 245, camera: 98, audio: 201, gaming: 278 },
  fashion: { shoes: 334, tops: 889, bottoms: 798, accessories: 345, outerwear: 212 },
  food: { groceries: 921, restaurant: 356, cafes: 267, fastfood: 189, localshops: 150 },
  sports: { equipment: 134, clothing: 276, footwear: 355, supplements: 193 },
  home: { furniture: 88, appliances: 121, decor: 167, tools: 74 },
  other: { other: 63 },
};

export const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const STATE: Record<string, string> = { campaignCount: '0', isSeeded: '1' };
export let total = 0;
for (const [category, subs] of Object.entries(SUBCATEGORIES)) {
  const sum = Object.values(subs).reduce((a, b) => a + b, 0);
  STATE[`signals${cap(category)}`] = String(sum);
  for (const [sub, n] of Object.entries(subs)) STATE[`signals${cap(sub)}`] = String(n);
  total += sum;
}
STATE.totalSignals = String(total);

// Lo que se comparte además de los productos: la misma línea base que siembra
// "Cargar datos demo" (DEFAULT_SEED en src/lace.ts), por familias en el orden
// de sus tramos (días: de domingo a sábado).
export const SHARED: Record<string, Record<string, number>> = {
  amount: { ticketsUnder20: 610, tickets20to50: 720, tickets50to100: 450, tickets100to300: 260, ticketsOver300: 60 },
  weekday: {
    buysSunday: 190, buysMonday: 210, buysTuesday: 220, buysWednesday: 235, buysThursday: 260, buysFriday: 330, buysSaturday: 355,
  },
  age: { age18to24: 210, age25to34: 340, age35to44: 320, age45to54: 240, age55to64: 150, age65plus: 90 },
  avg: { avgUnder20: 230, avg20to50: 390, avg50to100: 260, avg100to300: 140, avgOver300: 30 },
};
for (const family of Object.values(SHARED)) {
  for (const [field, n] of Object.entries(family)) STATE[field] = String(n);
}

// Lo que sella la tienda al cobrar dos pares de calzado (subcategoría 6, shoes).
// Blancos (color 2), del número 42 (escala 1, calzado).
export const STORE_A = 'a1'.repeat(32);
export const STORE_B = 'b2'.repeat(32);
export const RECEIPT = {
  store: STORE_A,
  lines: [{ subcategory: 6, color: 2, sizeScale: 1, size: 42, qty: 2, amount: '21800' }],
  timestamp: String(NOW.getTime()),
  nonce: 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90',
};

// Las cinco tiendas de la demo (ids a..e, como STORE_IDS del backend) y sus
// ofertas, las mismas que publica /setup (src/sampleOffers.ts) más una de
// calzado con talla. Los números son las posiciones de los enums del
// contrato: subcategoría (shoes 6, tops 7, bottoms 8, outerwear 10,
// clothing 17, footwear 18, furniture 20, decor 22), color (white 2) y regla
// de tienda (any 0, same 1, other 2).
export const STORE_C = 'c3'.repeat(32);
export const STORE_D = 'd4'.repeat(32);
export const STORE_E = 'e5'.repeat(32);
export const STORES = [
  { id: 'a', publicKey: STORE_A, registered: true, reviews: 12, stars: 55 },
  { id: 'b', publicKey: STORE_B, registered: true, reviews: 0, stars: 0 },
  { id: 'c', publicKey: STORE_C, registered: true, reviews: 3, stars: 13 },
  { id: 'd', publicKey: STORE_D, registered: true, reviews: 0, stars: 0 },
  { id: 'e', publicKey: STORE_E, registered: true, reviews: 5, stars: 22 },
];
export const CAMPAIGNS = [
  { id: '0', store: STORE_B, condition: { store: 2 }, reward: {}, discount: 10, expiry: '0', applications: 7 },
  { id: '1', store: STORE_B, condition: { subcategory: 20, store: 2 }, reward: { subcategory: 22 }, discount: 15, expiry: '0', applications: 2 },
  { id: '2', store: STORE_E, condition: { subcategory: 7, color: 2, store: 2 }, reward: { subcategory: 10 }, discount: 20, expiry: '0', applications: 4 },
  { id: '3', store: STORE_D, condition: { subcategory: 8, purchasedAfter: String(NOW.getTime() - 30 * 24 * 3_600_000), store: 2 }, reward: { subcategory: 6 }, discount: 15, expiry: '0', applications: 1 },
  { id: '4', store: STORE_C, condition: { subcategory: 18, store: 2 }, reward: { subcategory: 17 }, discount: 10, expiry: '0', applications: 0 },
  { id: '5', store: STORE_A, condition: { minAmount: '5000', store: 1 }, reward: {}, discount: 5, expiry: '0', applications: 3 },
  { id: '6', store: STORE_B, condition: { subcategory: 6, size: { scale: 1, min: 41, max: 43 }, store: 2 }, reward: {}, discount: 15, expiry: '0', applications: 3 },
];

export const INSIGHTS = {
  summary: 'La moda y la alimentación concentran más de la mitad de las señales de la última semana. Las camisetas y los pantalones tiran de la moda, y el supermercado sigue siendo la compra más repetida.',
  trending: ['Camisetas', 'Supermercado', 'Pantalones'],
  recommendations: [
    { title: 'Refuerza los básicos de temporada', detail: 'Las camisetas suben semana a semana: amplía tallas y colores antes del fin de semana.' },
    // Con la oferta que propone el agente (posiciones de los enums del contrato:
    // pantalones = 8, calzado = 6, "en otra tienda" = 2).
    {
      title: 'Combina moda y calzado', detail: 'Quien compra pantalones también busca calzado: prueba un descuento por llevarse los dos.',
      offer: { condition: { subcategory: 8, store: 2 }, reward: { subcategory: 6 }, discount: 15 },
    },
    { title: 'Aprovecha el tirón del supermercado', detail: 'Es la categoría con más compras repetidas: un programa de puntos fidelizaría ese tráfico.' },
  ],
};

// Historial del contrato para /history: desplegado hace 50 días (como el de
// Preprod), con la carga de demo (STATE) una hora después, más señales de
// día que de noche y algo más de actividad cada semana.
export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
export const DEPLOYED = NOW.getTime() - 50 * DAY;
export const SEEDED_AT = DEPLOYED + HOUR;
export const HOURLY: number[] = [0];
for (let t = DEPLOYED; t < NOW.getTime(); t += HOUR) {
  const daytime = 2 + 1.5 * Math.sin(((new Date(t).getUTCHours() - 9) / 24) * 2 * Math.PI);
  const growth = 1 + ((t - DEPLOYED) / (50 * DAY)) * 0.3;
  HOURLY.push(HOURLY[HOURLY.length - 1] + Math.round(daytime * growth));
}
export const demoAt = (t: number) => (t >= SEEDED_AT ? Number(STATE.totalSignals) : 0);
export const activityAt = (t: number) => (t < DEPLOYED ? 0 : HOURLY[Math.min(HOURLY.length - 1, Math.floor((t - DEPLOYED) / HOUR))]) + demoAt(t);

// Reparto por categoría en el periodo y en el anterior: unas suben y otras bajan.
export const SHARES_NOW: Record<string, number> = { Fashion: 0.29, Food: 0.25, Electronics: 0.17, Sports: 0.14, Home: 0.09, Other: 0.06 };
export const SHARES_BEFORE: Record<string, number> = { Fashion: 0.26, Food: 0.27, Electronics: 0.18, Sports: 0.12, Home: 0.11, Other: 0.06 };
// Qué parte de las señales comparte cada cosa, en el periodo y en el anterior.
export const SHARING_NOW: Record<string, number> = { amount: 0.62, weekday: 0.48, age: 0.36, avg: 0.3 };
export const SHARING_BEFORE: Record<string, number> = { amount: 0.58, weekday: 0.5, age: 0.32, avg: 0.31 };
export const split = (n: number, shares: Record<string, number>, sharing: Record<string, number>) => ({
  ...Object.fromEntries(Object.entries(shares).map(([category, share]) => [`signals${category}`, String(Math.round(n * share))])),
  totalSignals: String(n),
  // Cada familia, repartida como la línea base.
  ...Object.fromEntries(Object.entries(SHARED).flatMap(([family, fields]) => {
    const sum = Object.values(fields).reduce((a, b) => a + b, 0);
    return Object.entries(fields).map(([field, base]) => [field, String(Math.round((n * sharing[family] * base) / sum))]);
  })),
});

// Unidades por fecha de compra (GET /history, `dates`): días desde el
// 1-1-1970 en hora fija UTC+1, como el contrato. Más los viernes y sábados.
export const purchaseDayOf = (ms: number) => Math.floor((ms + HOUR) / DAY);
const unitsOnDay = (day: number) => 40 + ((day * 7) % 23) + ([5, 6].includes((day + 4) % 7) ? 25 : 0);
function datePeriod(firstDay: number, lastDay: number) {
  const daily: number[] = [];
  for (let d = firstDay; d <= lastDay; d++) daily.push(unitsOnDay(d));
  const sum = daily.reduce((a, b) => a + b, 0);
  return { firstDay, lastDay, units: { signalsTops: String(sum) }, total: String(sum), daily };
}
export function datesFor(days: number) {
  const today = purchaseDayOf(NOW.getTime());
  return { today, current: datePeriod(today - days + 1, today), previous: datePeriod(today - 2 * days + 1, today - days) };
}

/** Lo mismo que calcula backend/src/series.ts, sobre el historial inventado. */
export function historyFor(range: string) {
  const span = ({ '7d': 7, '30d': 30, '90d': 90, '365d': 365 } as Record<string, number>)[range] * DAY;
  const now = NOW.getTime();
  const start = Math.max(DEPLOYED, now - span);
  const step = [HOUR, 6 * HOUR, DAY, 3 * DAY].find(s => (now - start) / s <= 170) ?? 3 * DAY;
  const gridEnd = Math.floor(now / step) * step;
  const from = DEPLOYED > gridEnd - span ? Math.floor(DEPLOYED / step) * step : gridEnd - span;
  const times: number[] = [];
  for (let t = from; t <= gridEnd; t += step) times.push(t);
  if (now > gridEnd) times.push(now);
  const current = times.map(t => [t, activityAt(t) - activityAt(from)]);
  const previous = DEPLOYED <= from - span
    ? times.map(t => [t, activityAt(Math.min(t - span, from)) - activityAt(from - span)])
    : null;
  return {
    range, from, to: now, span, since: DEPLOYED, current, previous,
    totals: {
      current: split(current[current.length - 1][1], SHARES_NOW, SHARING_NOW),
      previous: previous ? split(previous[previous.length - 1][1], SHARES_BEFORE, SHARING_BEFORE) : null,
    },
    demo: {
      current: String(demoAt(now) - demoAt(from)),
      previous: previous ? String(demoAt(from) - demoAt(from - span)) : null,
    },
    dates: datesFor(span / DAY),
  };
}

// Últimas señales que manda /events al conectarse, de la más nueva a la más
// vieja: hace cuántos segundos y qué sumó a cada contador.
export const RECENT = ([
  [4, { signalsTops: '2', signalsFashion: '2', totalSignals: '2' }],
  [70, { signalsGroceries: '1', signalsCafes: '2', signalsFood: '3', totalSignals: '3' }],
  [5 * 60, { signalsAudio: '1', signalsElectronics: '1', totalSignals: '1' }],
  [12 * 60, { signalsFurniture: '1', signalsDecor: '3', signalsHome: '4', totalSignals: '4' }],
  [40 * 60, { signalsOther: '1', totalSignals: '1' }],
  [2 * 3600, { signalsShoes: '1', signalsFashion: '1', totalSignals: '1' }],
] as const).map(([secondsAgo, delta], i) => ({ height: 900_000 - i * 7, timestamp: NOW.getTime() - secondsAgo * 1000, delta }));

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': '*',
  'Access-Control-Allow-Headers': '*',
};

/** Con `fresh`, un contrato recién desplegado: sin tienda registrada ni datos de demo. */
export async function mockBackend(page: Page, { fresh = false } = {}) {
  const state = fresh ? { ...STATE, isSeeded: '0' } : STATE;
  await page.route(`${API}/**`, async route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers: CORS, json: body });
    const url = new URL(route.request().url());
    switch (url.pathname) {
      case '/state': return json(state);
      case '/history': return json(historyFor(url.searchParams.get('range') ?? '7d'));
      // El estado y las últimas señales, y la conexión se cierra. El navegador
      // no volverá a conectar en 10 minutos (retry), así que el directo sigue
      // encendido durante toda la prueba.
      case '/events': return route.fulfill({
        headers: { ...CORS, 'Content-Type': 'text/event-stream' },
        body: `retry: 600000\n\nevent: snapshot\ndata: ${JSON.stringify({
          contractAddress: CONTRACT_ADDRESS, height: 900_000, timestamp: NOW.getTime(), state, recent: fresh ? [] : RECENT,
        })}\n\n`,
      });
      case '/sponsor-status': return json({ available: true });
      case '/store-registered': return json({ registered: !fresh });
      // Una pregunta por petición: la caja por el sello, el móvil por el anulador.
      case '/receipt-status': return url.searchParams.has('nullifier') ? json({ used: false }) : json({ sealed: true });
      case '/attest-receipt': return json({ receipt: RECEIPT, commitmentHex: 'ab'.repeat(32), sponsored: true });
      case '/build-tx/signal': return json({ sponsored: true, nullifierHex: 'cd'.repeat(32) });
      case '/stores': return json({ stores: STORES });
      case '/campaigns': return json({ campaigns: CAMPAIGNS });
      // Ningún cupón pedido todavía: el Mercado solo lo consulta si el dispositivo guarda alguno.
      case '/coupon-status': return json({ issued: false, redeemed: false });
      case '/insights': return json(INSIGHTS);
      default: return json({ error: 'Not found' }, 404);
    }
  });
}

// Geist viene de Google Fonts (index.html) y Google sirve dos variantes del
// archivo, con el texto unos píxeles más ancho o más estrecho (una de cada
// ~30 cargas, a rachas): frases que caben justas en una línea saltan a dos y
// toda la pantalla se mueve. Para que las capturas no dependan de eso, las
// peticiones a Google Fonts se sirven desde una copia local (e2e/screens/.fonts,
// que no va a git, como las capturas), que se baja la primera vez, y si Google
// responde con la variante rara, se vuelve a pedir.
const FONTS_DIR = fileURLToPath(new URL('./screens/.fonts/', import.meta.url));
const ODD_FONT_VARIANT = '/l/font?';

async function cachedFont(route: Route): Promise<{ body: Buffer; type: string } | null> {
  const url = route.request().url();
  const file = FONTS_DIR + createHash('sha1').update(url).digest('hex');
  const isCss = url.includes('/css');
  const type = isCss ? 'text/css; charset=utf-8' : 'font/woff2';
  try {
    return { body: await readFile(file), type };
  } catch { /* aún no está en la copia */ }
  for (let attempt = 0; attempt < 10; attempt++) {
    // Con route.fetch lo pide el navegador (su User-Agent): Google sirve woff2 según él.
    const res = await route.fetch().catch(() => null);
    if (!res?.ok()) return null;
    const body = await res.body();
    if (isCss && body.includes(ODD_FONT_VARIANT) && attempt < 9) continue;
    await mkdir(FONTS_DIR, { recursive: true });
    // Se escribe aparte y se renombra: varias pruebas a la vez no leen un archivo a medias.
    const tmp = `${file}.${process.pid}.${Date.now()}`;
    await writeFile(tmp, body);
    await rename(tmp, file);
    return { body, type };
  }
  return null;
}

async function pinFonts(page: Page) {
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, async route => {
    const font = await cachedFont(route);
    if (!font) return route.abort();
    return route.fulfill({ body: font.body, contentType: font.type, headers: { 'Access-Control-Allow-Origin': '*' } });
  });
}

export async function open(page: Page, theme: 'light' | 'dark', { fresh = false, path = '/' } = {}) {
  await page.clock.setFixedTime(NOW);
  await pinFonts(page);
  await page.addInitScript(t => {
    localStorage.setItem('aegis-theme', t);
    localStorage.setItem('aegis-lang', 'es');
  }, theme);
  await mockBackend(page, { fresh });
  await page.goto(path);
}

/** Dos wallets de Midnight instaladas (Lace y 1AM), que aceptan la conexión sin preguntar. */
export async function mockWallets(page: Page) {
  await page.addInitScript(() => {
    const api = {
      getUnshieldedAddress: async () => ({ unshieldedAddress: 'mn_addr_preprod1demo00000000000000000000000000000a1b2c3' }),
      balanceUnsealedTransaction: async (tx: string) => ({ tx }),
      submitTransaction: async () => {},
    };
    const wallet = (name: string) => ({ name, icon: '', rdns: `io.${name}`, apiVersion: '4.0.0', connect: async () => api });
    (window as unknown as { midnight: unknown }).midnight = { lace: wallet('lace'), '1am': wallet('1am') };
  });
}

/** Con la intro abierta (primera diapositiva), la salta y deja la demo por libre. */
export async function skipIntro(page: Page) {
  await expect(page).toHaveURL(/\/intro\/1$/);
  await expect(page.getByText('1 de 6')).toBeVisible();
  await page.getByRole('link', { name: 'Saltar intro' }).click();
  await expect(page).toHaveURL(/\/demo$/);
}

/**
 * Pasa la portada y la intro (que se abre encima de la demo) y espera a que
 * la cinta tenga los contadores.
 */
export async function enter(page: Page) {
  // El primero: el otro está al final de "Cómo funciona".
  const explore = page.getByRole('button', { name: 'Explorar' });
  await explore.first().click();
  await skipIntro(page);
  await expect(explore).toHaveCount(0);
  await expect(page.getByText(STATE.totalSignals, { exact: true }).first()).toBeVisible();
}

/**
 * Deja la página y todo lo que tenga scroll propio (la cinta, p. ej.) en su
 * posición inicial (si no, la cabecera y la cesta, que son fijas, salen a la
 * altura a la que se hubiera desplazado la página, y la cinta movida) y
 * espera a fuentes e imágenes, también las de carga diferida. Con
 * `keepScroll`, la página se queda donde está (el tour guiado desplaza la
 * demo hasta lo que explica, y esa posición es lo que se quiere ver).
 */
export async function settle(page: Page, { keepScroll = false } = {}) {
  await page.evaluate(async keep => {
    if (!keep) window.scrollTo(0, 0);
    for (const el of document.querySelectorAll('*')) {
      if (el.scrollLeft) el.scrollLeft = 0;
      if (el.scrollTop) el.scrollTop = 0;
    }
    for (const img of document.querySelectorAll('img')) img.loading = 'eager';
    await Promise.all([...document.images].map(img => img.complete
      ? null
      : new Promise(resolve => { img.onload = img.onerror = resolve; })));
    await document.fonts.ready;
  }, keepScroll);
}

// expect.soft: si una foto no coincide, el recorrido sigue y se comparan
// también las siguientes, así un cambio enseña todo lo que toca de una vez.
export async function shot(
  page: Page,
  name: string,
  { fullPage = true, threshold, keepScroll = false }: { fullPage?: boolean; threshold?: number; keepScroll?: boolean } = {},
) {
  await settle(page, { keepScroll });
  await expect.soft(page).toHaveScreenshot(`${name}.png`, { fullPage, threshold });
}
