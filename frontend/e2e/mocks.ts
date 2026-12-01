import { createHash } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { expect, type Page, type Route } from '@playwright/test';
// Solo el tipo: api.ts lee import.meta.env de Vite, que en Playwright (Node) no existe.
import type { CrossTable } from '../src/api.ts';
import { CONTRACT_ADDRESS } from '../src/chainConfig.ts';

// Las categorías, como en api.ts (no se importa: ver arriba).
const CATEGORIES = ['electronics', 'fashion', 'food', 'sports', 'home', 'other'] as const;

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

// Las diecisiete tiendas de la demo (ids a..q, como STORE_IDS del backend) y sus
// ofertas. Las seis primeras son las de muestra de antes, que siguen en el
// contrato y el catálogo esconde (ver withoutRetiredOffers); la 6 es de un
// visitante, de calzado con talla; desde la 7, las que publica /setup
// (src/sampleOffers.ts) con la ventana de NOW (octubre y su semana del 19).
// Los números son las posiciones de los enums del contrato: subcategoría
// (mobile 0, audio 4, gaming 5, shoes 6, tops 7, bottoms 8, accessories 9,
// outerwear 10, groceries 11, restaurant 12, cafes 13, equipment 16,
// clothing 17, footwear 18, supplements 19, furniture 20, decor 22, tools
// 23), color (white 2, blue 4, brown 11, beige 12) y regla de tienda (any 0,
// same 1, other 2).
export const STORE_C = 'c3'.repeat(32);
export const STORE_D = 'd4'.repeat(32);
export const STORE_E = 'e5'.repeat(32);
export const STORE_F = 'f6'.repeat(32);
export const STORE_G = 'a7'.repeat(32);
export const STORE_H = 'b8'.repeat(32);
export const STORE_I = 'c9'.repeat(32);
export const STORE_J = 'd0'.repeat(32);
export const STORE_K = 'e1'.repeat(32);
export const STORE_L = 'f2'.repeat(32);
export const STORE_M = 'a3'.repeat(32);
export const STORE_N = 'b4'.repeat(32);
export const STORE_O = 'c5'.repeat(32);
export const STORE_P = 'd6'.repeat(32);
export const STORE_Q = 'e7'.repeat(32);
export const STORES = [
  { id: 'a', publicKey: STORE_A, registered: true, reviews: 12, stars: 55 },
  { id: 'b', publicKey: STORE_B, registered: true, reviews: 0, stars: 0 },
  { id: 'c', publicKey: STORE_C, registered: true, reviews: 3, stars: 13 },
  { id: 'd', publicKey: STORE_D, registered: true, reviews: 0, stars: 0 },
  { id: 'e', publicKey: STORE_E, registered: true, reviews: 5, stars: 22 },
  { id: 'f', publicKey: STORE_F, registered: true, reviews: 4, stars: 17 },
  { id: 'g', publicKey: STORE_G, registered: true, reviews: 8, stars: 37 },
  { id: 'h', publicKey: STORE_H, registered: true, reviews: 0, stars: 0 },
  { id: 'i', publicKey: STORE_I, registered: true, reviews: 2, stars: 9 },
  { id: 'j', publicKey: STORE_J, registered: true, reviews: 1, stars: 4 },
  { id: 'k', publicKey: STORE_K, registered: true, reviews: 6, stars: 27 },
  { id: 'l', publicKey: STORE_L, registered: true, reviews: 3, stars: 11 },
  { id: 'm', publicKey: STORE_M, registered: true, reviews: 9, stars: 41 },
  { id: 'n', publicKey: STORE_N, registered: true, reviews: 0, stars: 0 },
  { id: 'o', publicKey: STORE_O, registered: true, reviews: 2, stars: 10 },
  { id: 'p', publicKey: STORE_P, registered: true, reviews: 1, stars: 4 },
  { id: 'q', publicKey: STORE_Q, registered: true, reviews: 5, stars: 21 },
];
export const CAMPAIGNS = [
  { id: '0', store: STORE_B, condition: { store: 2 }, reward: {}, discount: 10, expiry: '0', applications: 7 },
  { id: '1', store: STORE_B, condition: { subcategory: 20, store: 2 }, reward: { subcategory: 22 }, discount: 15, expiry: '0', applications: 2 },
  { id: '2', store: STORE_E, condition: { subcategory: 7, color: 2, store: 2 }, reward: { subcategory: 10 }, discount: 20, expiry: '0', applications: 4 },
  { id: '3', store: STORE_D, condition: { subcategory: 8, purchasedAfter: String(NOW.getTime() - 30 * 24 * 3_600_000), store: 2 }, reward: { subcategory: 6 }, discount: 15, expiry: '0', applications: 1 },
  { id: '4', store: STORE_C, condition: { subcategory: 18, store: 2 }, reward: { subcategory: 17 }, discount: 10, expiry: '0', applications: 0 },
  { id: '5', store: STORE_A, condition: { minAmount: '5000', store: 1 }, reward: {}, discount: 5, expiry: '0', applications: 3 },
  { id: '6', store: STORE_B, condition: { subcategory: 6, size: { scale: 1, min: 41, max: 43 }, store: 2 }, reward: {}, discount: 15, expiry: '0', applications: 3 },
  { id: '7', store: STORE_A, condition: { minAmount: '5000', store: 1, purchasedAfter: '1790809200000' }, reward: {}, discount: 5, expiry: '1793487599999', applications: 3 },
  { id: '8', store: STORE_A, condition: { subcategory: 10, store: 1, purchasedAfter: '1790809200000' }, reward: { subcategory: 9 }, discount: 15, expiry: '1793487599999', applications: 5 },
  { id: '9', store: STORE_A, condition: { subcategory: 7, store: 1, purchasedAfter: '1792364400000' }, reward: { subcategory: 8 }, discount: 10, expiry: '1792969199999', applications: 1 },
  { id: '10', store: STORE_B, condition: { subcategory: 20, minAmount: '5000', purchasedAfter: '1790809200000' }, reward: { subcategory: 22 }, discount: 15, expiry: '1793487599999', applications: 4 },
  { id: '11', store: STORE_B, condition: { subcategory: 22, purchasedAfter: '1792364400000' }, reward: { subcategory: 20 }, discount: 10, expiry: '1792969199999', applications: 2 },
  { id: '12', store: STORE_C, condition: { subcategory: 18, color: 4, purchasedAfter: '1790809200000' }, reward: { subcategory: 17 }, discount: 10, expiry: '1793487599999', applications: 0 },
  { id: '13', store: STORE_C, condition: { subcategory: 16, purchasedAfter: '1792364400000' }, reward: { subcategory: 19 }, discount: 15, expiry: '1792969199999', applications: 6 },
  { id: '14', store: STORE_D, condition: { subcategory: 17, purchasedAfter: '1792364400000' }, reward: { subcategory: 18 }, discount: 15, expiry: '1792969199999', applications: 1 },
  { id: '15', store: STORE_D, condition: { subcategory: 8, color: 4, purchasedAfter: '1790809200000' }, reward: { subcategory: 6 }, discount: 10, expiry: '1793487599999', applications: 2 },
  { id: '16', store: STORE_D, condition: { subcategory: 9, color: 11, purchasedAfter: '1790809200000' }, reward: { subcategory: 6, color: 11 }, discount: 10, expiry: '1793487599999', applications: 4 },
  { id: '17', store: STORE_E, condition: { subcategory: 7, color: 2, purchasedAfter: '1790809200000' }, reward: { subcategory: 10 }, discount: 20, expiry: '1793487599999', applications: 9 },
  { id: '18', store: STORE_E, condition: { subcategory: 8, size: { scale: 2, min: 3, max: 4 }, purchasedAfter: '1792364400000' }, reward: { subcategory: 7 }, discount: 15, expiry: '1792969199999', applications: 2 },
  { id: '19', store: STORE_E, condition: { subcategory: 10, minAmount: '10000', purchasedAfter: '1790809200000' }, reward: { subcategory: 8 }, discount: 10, expiry: '1793487599999', applications: 1 },
  { id: '20', store: STORE_F, condition: { subcategory: 0, minAmount: '50000', purchasedAfter: '1790809200000' }, reward: { subcategory: 4 }, discount: 20, expiry: '1793487599999', applications: 3 },
  { id: '21', store: STORE_F, condition: { subcategory: 5, minAmount: '20000', purchasedAfter: '1792364400000' }, reward: { subcategory: 5 }, discount: 15, expiry: '1792969199999', applications: 0 },
  { id: '22', store: STORE_G, condition: { subcategory: 11, minAmount: '3000', purchasedAfter: '1792364400000' }, reward: { subcategory: 13 }, discount: 10, expiry: '1792969199999', applications: 2 },
  { id: '23', store: STORE_G, condition: { subcategory: 13, purchasedAfter: '1792364400000' }, reward: { subcategory: 12 }, discount: 20, expiry: '1792969199999', applications: 5 },
  { id: '24', store: STORE_H, condition: { subcategory: 20, purchasedAfter: '1790809200000' }, reward: { subcategory: 23 }, discount: 15, expiry: '1793487599999', applications: 1 },
  { id: '25', store: STORE_H, condition: { subcategory: 22, minAmount: '3000', purchasedAfter: '1790809200000' }, reward: { subcategory: 23 }, discount: 10, expiry: '1793487599999', applications: 0 },
  { id: '26', store: STORE_I, condition: { subcategory: 18, color: 11, purchasedAfter: '1790809200000' }, reward: { subcategory: 16 }, discount: 15, expiry: '1793487599999', applications: 2 },
  { id: '27', store: STORE_I, condition: { subcategory: 10, minAmount: '7000', purchasedAfter: '1790809200000' }, reward: { subcategory: 18 }, discount: 10, expiry: '1793487599999', applications: 1 },
  { id: '28', store: STORE_J, condition: { subcategory: 6, minAmount: '8000', purchasedAfter: '1790809200000' }, reward: { subcategory: 9 }, discount: 15, expiry: '1793487599999', applications: 3 },
  { id: '29', store: STORE_J, condition: { subcategory: 7, color: 12, purchasedAfter: '1792364400000' }, reward: { subcategory: 9 }, discount: 10, expiry: '1792969199999', applications: 0 },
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
// Reparte las unidades de una categoría entre sus subcategorías según su peso
// (redondeo; el resto va a la primera para que la suma cuadre). En el periodo
// anterior los pesos varían un poco, para que haya subcategorías que suben y bajan.
function splitSubs(category: string, count: number, previous: boolean) {
  const subs = Object.entries(SUBCATEGORIES[category.toLowerCase()]);
  const weights = subs.map(([, w], i) => (previous ? w * (1 + 0.15 * Math.sin(i)) : w));
  const sum = weights.reduce((a, b) => a + b, 0);
  const units = weights.map(w => Math.round((count * w) / sum));
  units[0] += count - units.reduce((a, b) => a + b, 0);
  return subs.map(([sub], i) => [`signals${cap(sub)}`, String(units[i])] as const);
}
export const split = (n: number, shares: Record<string, number>, sharing: Record<string, number>, previous = false) => ({
  ...Object.fromEntries(Object.entries(shares).map(([category, share]) => [`signals${category}`, String(Math.round(n * share))])),
  ...Object.fromEntries(Object.entries(shares).flatMap(([category, share]) => splitSubs(category, Math.round(n * share), previous))),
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
// Subcategorías (de categorías distintas) entre las que se reparten las
// unidades de cada día, con pesos fijos.
const DAILY_SPLIT: [string, number][] = [['signalsTops', 0.3], ['signalsGroceries', 0.25], ['signalsMobile', 0.2], ['signalsFootwear', 0.15], ['signalsDecor', 0.1]];
function datePeriod(firstDay: number, lastDay: number) {
  const daily: number[] = [];
  for (let d = firstDay; d <= lastDay; d++) daily.push(unitsOnDay(d));
  const sum = daily.reduce((a, b) => a + b, 0);
  // Cada día se reparte con redondeo y el resto va a la primera, para que la suma del día cuadre.
  const dailyBySub: Record<string, number[]> = Object.fromEntries(DAILY_SPLIT.map(([field]) => [field, [] as number[]]));
  for (const n of daily) {
    const parts = DAILY_SPLIT.map(([, w]) => Math.round(n * w));
    parts[0] += n - parts.reduce((a, b) => a + b, 0);
    DAILY_SPLIT.forEach(([field], i) => dailyBySub[field].push(parts[i]));
  }
  const units = Object.fromEntries(Object.entries(dailyBySub).map(([field, values]) => [field, String(values.reduce((a, b) => a + b, 0))]));
  return { firstDay, lastDay, units, total: String(sum), daily, dailyBySub };
}
export function datesFor(days: number) {
  const today = purchaseDayOf(NOW.getTime());
  return { today, current: datePeriod(today - days + 1, today), previous: datePeriod(today - 2 * days + 1, today - days) };
}

// Señales por día de compra (GET /history, `signals`) y el mercado generado
// (`market`, ver backend/src/legacyMarket.ts), como en Preprod: unas 150
// tiendas que van sumando, unas 20 ofertas activas, del 3 al 5 % de las
// señales piden una oferta y se canjea en torno al 40 % de los cupones.
const signalsOnDay = (day: number) => (day > purchaseDayOf(NOW.getTime()) || day < purchaseDayOf(DEPLOYED) - 6 ? 0 : Math.round(unitsOnDay(day) / 1.6));
const storesOnDay = (day: number) => 120 + Math.floor((day - purchaseDayOf(DEPLOYED)) / 2);
const activeOnDay = (day: number) => 18 + ((day * 5) % 7);
const appsOnDay = (day: number) => Math.round(signalsOnDay(day) * (0.03 + ((day * 3) % 5) / 250));
const redeemedOnDay = (day: number) => Math.round(appsOnDay(day - 3) * 0.4);
function marketPeriod(firstDay: number, lastDay: number) {
  const days = Array.from({ length: lastDay - firstDay + 1 }, (_, i) => firstDay + i);
  return {
    firstDay, lastDay,
    sealed: days.map(d => signalsOnDay(d) + Math.round(signalsOnDay(d) * 0.03)),
    stores: days.map(storesOnDay), storesBefore: storesOnDay(firstDay - 1),
    active: days.map(activeOnDay), activeBefore: activeOnDay(firstDay - 1),
    published: days.map(d => (d % 3 === 0 ? 1 : 0)),
    applications: days.map(appsOnDay),
    redeemed: days.map(redeemedOnDay),
  };
}
export function marketFor(firstDay: number, lastDay: number, withPrevious: boolean) {
  const count = lastDay - firstDay + 1;
  return {
    current: marketPeriod(firstDay, lastDay),
    previous: withPrevious ? marketPeriod(firstDay - count, firstDay - 1) : null,
    storesWithOffer: 5,
    totals: { stores: storesOnDay(lastDay), applications: 1960, redeemed: 771 },
  };
}

/** Lo mismo que calcula backend/src/series.ts, sobre el historial inventado. */
export function historyFor(range: string) {
  const span = ({ '7d': 7, '30d': 28, '90d': 91, '365d': 364 } as Record<string, number>)[range] * DAY;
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
  const totalsNow = split(current[current.length - 1][1], SHARES_NOW, SHARING_NOW);
  const totalsBefore = previous ? split(previous[previous.length - 1][1], SHARES_BEFORE, SHARING_BEFORE, true) : null;
  // Cada contador de señales, acumulado en los mismos instantes: la serie
  // total escalada por la parte del contador, con el último valor igual a su total.
  const scaled = (series: number[][], totals: Record<string, string>) => {
    const last = series[series.length - 1][1];
    return Object.fromEntries(Object.entries(totals).filter(([field]) => field.startsWith('signals')).map(([field, value]) => {
      const t = Number(value);
      const values = series.map(([, v]) => (last > 0 ? Math.round((v * t) / last) : 0));
      values[values.length - 1] = t;
      return [field, values];
    }));
  };
  return {
    range, from, to: now, span, since: DEPLOYED, current, previous,
    totals: { current: totalsNow, previous: totalsBefore },
    counters: { current: scaled(current, totalsNow), previous: previous && totalsBefore ? scaled(previous, totalsBefore) : null },
    ledger: { published: '1824', sealed: '2310', stores: '10', couponsIssued: '640', couponsRedeemed: '391' },
    demo: {
      current: String(demoAt(now) - demoAt(from)),
      previous: previous ? String(demoAt(from) - demoAt(from - span)) : null,
    },
    dates: datesFor(span / DAY),
    ...(() => {
      const today = purchaseDayOf(now);
      const firstDay = purchaseDayOf(from);
      const count = today - firstDay + 1;
      const days = (first: number) => Array.from({ length: count }, (_, i) => signalsOnDay(first + i));
      return {
        signals: { current: days(firstDay), previous: previous ? days(firstDay - count) : null },
        market: marketFor(firstDay, today, previous !== null),
      };
    })(),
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

const BAND_SIZE: Record<string, number> = { amount: 5, weekday: 7, age: 6, avg: 5 };

/** Claves de filas o columnas de una dimensión de GET /crosses: contadores para productos, posición para tramos. */
function crossKeys(dim: string, category: string | null): string[] {
  if (dim === 'cat') return CATEGORIES.map(c => `signals${cap(c)}`);
  if (dim === 'sub') {
    const cats = Object.keys(SUBCATEGORIES).filter(c => category === null || c === category);
    return cats.flatMap(c => Object.keys(SUBCATEGORIES[c])).map(s => `signals${cap(s)}`);
  }
  return Array.from({ length: BAND_SIZE[dim] ?? 0 }, (_, i) => String(i));
}

/** Tabla determinista para GET /crosses; algunas celdas van a null para enseñar la supresión. */
function crossesFor(a: string, b: string | null, category: string | null): CrossTable {
  const rows = crossKeys(a, category);
  const cols = b ? crossKeys(b, category) : null;
  const width = cols ? cols.length : 1;
  const cells = rows.map((_, i) => Array.from({ length: width }, (_, j) => ((i * 7 + j * 13) % 11 === 0 ? null : 12 + ((i * 37 + j * 19 + 5) % 90))));
  const isProduct = (d: string | null) => d === 'cat' || d === 'sub';
  return {
    a, b, rows, cols, cells,
    unit: isProduct(a) || isProduct(b) ? 'units' : 'signals',
    signals: 1824,
    sharing: { amount: 1130, weekday: 1295, age: 748, avg: 602 },
    min: 5,
  };
}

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
      // Con contrato desplegado la app lo da por bueno; en `fresh`, un backend sin contrato todavía.
      case '/contract-address': return json({ address: fresh ? null : CONTRACT_ADDRESS });
      case '/sponsor-status': return json({ available: true });
      case '/store-registered': return json({ registered: !fresh });
      // Solo pregunta la caja, por el sello; el móvil mira su anulador en /public-sets.
      case '/receipt-status': return json({ sealed: true });
      case '/attest-receipt': return json({ receipt: RECEIPT, commitmentHex: 'ab'.repeat(32), sponsored: true });
      case '/build-tx/signal': return json({ sponsored: true, nullifierHex: 'cd'.repeat(32) });
      // Lo que firma la wallet lo envía a la red el backend.
      case '/submit-tx': return json({ txId: null, txHash: null });
      case '/stores': return json({ stores: STORES });
      case '/campaigns': return json({ campaigns: CAMPAIGNS });
      // Ningún cupón ni señal todavía: el Mercado solo lo descarga si el dispositivo guarda algún cupón.
      case '/public-sets': return json({ usedReceipts: [], coupons: [], redeemedCoupons: [] });
      case '/crosses': return json(crossesFor(url.searchParams.get('a') ?? 'cat', url.searchParams.get('b'), url.searchParams.get('cat')));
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
  await expect(page).toHaveURL(/\/market$/);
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
  // La intro lleva al Mercado: a la demo se pasa por su pestaña (Demo en
  // pantallas anchas, Tienda en estrechas; solo una de las dos se ve).
  await page.getByRole('button', { name: 'Demo', exact: true }).or(page.getByRole('button', { name: 'Tienda', exact: true })).first().click();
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
