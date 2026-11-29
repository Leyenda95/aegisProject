import type { AegisState } from './contract.js';
import type { PeriodStates, PurchaseDates, TimeRange } from './history.js';
import { SUBCATEGORY_FIELDS, purchaseDayStart } from './series.js';
import { PROPOSAL_DISCOUNT, parseOfferProposal, type OfferProposal } from './requests.js';

const ANTHROPIC_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-5-5';

export type Recommendation = {
  title: string;
  detail: string;
  /** Oferta que rellena el formulario de la tienda; como mucho una por informe. */
  offer?: OfferProposal;
};

export type MarketInsights = {
  summary: string;
  trending: string[];
  recommendations: Recommendation[];
};

const LABELS = {
  en: {
    electronics: 'Electronics', fashion: 'Fashion', food: 'Food',
    sports: 'Sports', home: 'Home', other: 'Other',
    mobile: 'Mobile', tablet: 'Tablet', computer: 'Computer', camera: 'Camera', audio: 'Audio', gaming: 'Gaming',
    shoes: 'Shoes', tops: 'Tops', bottoms: 'Bottoms', accessories: 'Accessories', outerwear: 'Outerwear',
    groceries: 'Groceries', restaurant: 'Restaurants', cafes: 'Cafés', fastfood: 'Fast food', localshops: 'Local shops',
    equipment: 'Equipment', clothing: 'Clothing', footwear: 'Footwear', supplements: 'Supplements',
    furniture: 'Furniture', appliances: 'Appliances', decor: 'Decor', tools: 'Tools',
    signals: 'signals', total: 'TOTAL SIGNALS',
  },
  es: {
    electronics: 'Electrónica', fashion: 'Moda', food: 'Alimentación',
    sports: 'Deportes', home: 'Hogar', other: 'Otros',
    mobile: 'Móvil', tablet: 'Tablet', computer: 'Ordenador', camera: 'Cámara', audio: 'Audio', gaming: 'Videojuegos',
    shoes: 'Calzado', tops: 'Camisetas', bottoms: 'Pantalones', accessories: 'Accesorios', outerwear: 'Abrigos',
    groceries: 'Supermercado', restaurant: 'Restaurantes', cafes: 'Cafeterías', fastfood: 'Comida rápida', localshops: 'Tiendas locales',
    equipment: 'Equipamiento', clothing: 'Ropa deportiva', footwear: 'Calzado deportivo', supplements: 'Suplementos',
    furniture: 'Muebles', appliances: 'Electrodomésticos', decor: 'Decoración', tools: 'Herramientas',
    signals: 'señales', total: 'TOTAL SEÑALES',
  },
};

function buildStateDescription(state: AegisState, lang = 'en'): string {
  const l = LABELS[lang as keyof typeof LABELS] ?? LABELS.en;
  const s = (n: bigint) => n.toString();
  return `
${l.total}: ${s(state.totalSignals)}

${l.electronics.toUpperCase()} (${s(state.signalsElectronics)} ${l.signals}):
  ${l.mobile}: ${s(state.signalsMobile)} | ${l.tablet}: ${s(state.signalsTablet)} | ${l.computer}: ${s(state.signalsComputer)}
  ${l.camera}: ${s(state.signalsCamera)} | ${l.audio}: ${s(state.signalsAudio)} | ${l.gaming}: ${s(state.signalsGaming)}

${l.fashion.toUpperCase()} (${s(state.signalsFashion)} ${l.signals}):
  ${l.shoes}: ${s(state.signalsShoes)} | ${l.tops}: ${s(state.signalsTops)} | ${l.bottoms}: ${s(state.signalsBottoms)}
  ${l.accessories}: ${s(state.signalsAccessories)} | ${l.outerwear}: ${s(state.signalsOuterwear)}

${l.food.toUpperCase()} (${s(state.signalsFood)} ${l.signals}):
  ${l.groceries}: ${s(state.signalsGroceries)} | ${l.restaurant}: ${s(state.signalsRestaurant)} | ${l.cafes}: ${s(state.signalsCafes)}
  ${l.fastfood}: ${s(state.signalsFastfood)} | ${l.localshops}: ${s(state.signalsLocalshops)}

${l.sports.toUpperCase()} (${s(state.signalsSports)} ${l.signals}):
  ${l.equipment}: ${s(state.signalsEquipment)} | ${l.clothing}: ${s(state.signalsClothing)}
  ${l.footwear}: ${s(state.signalsFootwear)} | ${l.supplements}: ${s(state.signalsSupplements)}

${l.home.toUpperCase()} (${s(state.signalsHome)} ${l.signals}):
  ${l.furniture}: ${s(state.signalsFurniture)} | ${l.appliances}: ${s(state.signalsAppliances)}
  ${l.decor}: ${s(state.signalsDecor)} | ${l.tools}: ${s(state.signalsTools)}

${l.other.toUpperCase()}: ${s(state.signalsOther)} ${l.signals}
`.trim();
}

/**
 * Lo que los clientes eligen compartir además de los productos, por
 * familias. Cada compra suma como mucho uno en cada familia, y solo si el
 * cliente la comparte: las familias no suman lo mismo entre sí ni lo mismo
 * que los productos (que cuentan unidades).
 */
const SHARED_LABELS = {
  en: {
    title: 'WHAT SHOPPERS CHOSE TO SHARE (whole Aegis network, all product categories together; purchases, not units; each purchase counts once per group and only if the shopper chose to share it)',
    amount: 'Ticket amount, proven from the receipt sealed by the store',
    weekday: 'Day of the week, proven from the sealed receipt (purchases that did not share the date add a seventh to each day)',
    age: 'Age, declared by the shopper and NOT verified',
    average: "Shopper's average ticket, computed on the shopper's device from their own receipts and NOT proven on-chain",
    amounts: ['under 20 EUR', '20 to 50 EUR', '50 to 100 EUR', '100 to 300 EUR', '300 EUR or more'],
    weekdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
    ages: ['18 to 24', '25 to 34', '35 to 44', '45 to 54', '55 to 64', '65 or older'],
  },
  es: {
    title: 'LO QUE LOS CLIENTES ELIGIERON COMPARTIR (toda la red Aegis, todas las categorías juntas; compras, no unidades; cada compra cuenta una vez por grupo y solo si el cliente eligió compartirlo)',
    amount: 'Importe del ticket, demostrado con el recibo sellado por la tienda',
    weekday: 'Día de la semana, demostrado con el recibo sellado (las compras que no compartieron la fecha suman un séptimo a cada día)',
    age: 'Edad, declarada por el cliente y NO verificada',
    average: 'Ticket medio del cliente, calculado en su móvil con sus propios recibos y NO demostrado en la cadena',
    amounts: ['menos de 20 EUR', '20 a 50 EUR', '50 a 100 EUR', '100 a 300 EUR', '300 EUR o más'],
    weekdays: ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'],
    ages: ['18 a 24', '25 a 34', '35 a 44', '45 a 54', '55 a 64', '65 o más'],
  },
};

/** Las cinco distribuciones de lo compartido, siempre de toda la red (también con sector). */
export function buildSharedDescription(state: AegisState, lang = 'en'): string {
  const l = SHARED_LABELS[lang as keyof typeof SHARED_LABELS] ?? SHARED_LABELS.en;
  const row = (title: string, labels: readonly string[], counts: readonly bigint[]) =>
    `${title}:\n  ${labels.map((label, i) => `${label}: ${counts[i]!.toString()}`).join(' | ')}`;
  return [
    l.title,
    row(l.amount, l.amounts, [state.ticketsUnder20, state.tickets20to50, state.tickets50to100, state.tickets100to300, state.ticketsOver300]),
    row(l.weekday, l.weekdays, [
      state.buysMonday, state.buysTuesday, state.buysWednesday, state.buysThursday,
      state.buysFriday, state.buysSaturday, state.buysSunday,
    ]),
    row(l.age, l.ages, [state.age18to24, state.age25to34, state.age35to44, state.age45to54, state.age55to64, state.age65plus]),
    row(l.average, l.amounts, [state.avgUnder20, state.avg20to50, state.avg50to100, state.avg100to300, state.avgOver300]),
  ].join('\n\n');
}

const DATE_LABELS = {
  en: {
    title: 'UNITS BY PURCHASE DATE in this period (all purchases; when the shopper shared the date, proven from the sealed receipt, it counts on that day; when not, it is spread evenly over the 7 days up to the day it was shared, since shoppers have about a week to share; counted on the day of the purchase, not the day it was shared; the most recent days can still grow because a purchase can be shared later)',
    byProduct: 'By product',
    byDay: 'By day',
    byDayAll: 'By day, all product categories together',
    none: 'none',
  },
  es: {
    title: 'UNIDADES POR FECHA DE COMPRA en este periodo (todas las compras; si el cliente compartió la fecha, demostrada con el recibo sellado, cuenta ese día; si no, se reparte a partes iguales entre los 7 días hasta el día en que se compartió, porque el cliente tiene más o menos una semana para compartirla; cuentan el día de la compra, no el día en que se compartió; los últimos días aún pueden crecer porque una compra se puede compartir más tarde)',
    byProduct: 'Por producto',
    byDay: 'Por día',
    byDayAll: 'Por día, todas las categorías de producto juntas',
    none: 'ninguna',
  },
};

/** Contador de productos (signalsShoes) a su clave en LABELS (shoes). */
const subcategoryKey = (field: string) => field.slice('signals'.length).toLowerCase() as keyof typeof LABELS.en;

/**
 * Lo comprado por fecha de compra en el periodo: por producto (con sector,
 * solo los suyos, como el resto de productos) y por día, de toda la red con
 * sector o sin él (como lo compartido). Los días sin compras no se listan.
 */
export function buildDatesDescription(dates: PurchaseDates, lang: string, sector: string | null): string {
  const l = LABELS[lang as keyof typeof LABELS] ?? LABELS.en;
  const d = DATE_LABELS[lang as keyof typeof DATE_LABELS] ?? DATE_LABELS.en;
  const { current } = dates;
  const allowed = sector && SECTOR_SUBCATS[sector] ? new Set<string>(SECTOR_SUBCATS[sector].subcats) : null;
  const products = SUBCATEGORY_FIELDS
    .filter((f) => current.units[f] !== undefined && (!allowed || allowed.has(subcategoryKey(f))))
    .map((f) => `${l[subcategoryKey(f)]}: ${current.units[f]}`);
  const fmt = new Intl.DateTimeFormat(lang === 'es' ? 'es-ES' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Etc/GMT-1' });
  // Los días llevan decimales (una compra sin fecha suma 1/7 en cada día de su semana): se redondean.
  const days = current.daily
    .map((units, i) => ({ units: Math.round(units), day: current.firstDay + i }))
    .filter((e) => e.units > 0)
    .map((e) => `${fmt.format(purchaseDayStart(e.day))}: ${e.units}`);
  return [
    d.title,
    `${d.byProduct}:\n  ${products.length ? products.join(' | ') : d.none}`,
    `${allowed ? d.byDayAll : d.byDay}:\n  ${days.length ? days.join(' | ') : d.none}`,
  ].join('\n\n');
}

/**
 * Todo lo que ve el modelo de un periodo: los productos (con sector, solo
 * los suyos) y, aparte, lo compartido, que es de toda la red.
 */
export function describeState(state: AegisState, lang: string, sector: string | null): string {
  const products = sector && SECTOR_SUBCATS[sector]
    ? buildSectorStateDescription(state, lang, sector)
    : buildStateDescription(state, lang);
  return `${products}\n\n${buildSharedDescription(state, lang)}`;
}

async function callClaude(systemPrompt: string, userMessage: string, schema: object): Promise<string> {
  const apiKey = process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY not set');

  const response = await fetch(ANTHROPIC_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      // Si el modelo rechaza la petición por sus filtros de seguridad, la
      // API la reintenta sola con otro modelo dentro de la misma llamada.
      'anthropic-beta': 'server-side-fallback-2026-07-01',
    },
    body: JSON.stringify({
      model: MODEL,
      // Sonnet 5.5 piensa antes de responder y ese razonamiento cuenta para
      // max_tokens: con 1024 podía cortarse el JSON a medias.
      max_tokens: 4000,
      // Esfuerzo bajo: piensa lo justo para elegir buenos consejos sin
      // disparar el coste ni el tiempo de respuesta.
      // La respuesta sigue el esquema JSON (salida estructurada); aun así la
      // oferta se valida después, porque el esquema no fija rangos.
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      fallbacks: 'default',
      system: systemPrompt,
      messages: [{ role: 'user', content: userMessage }],
    }),
  });

  if (!response.ok) {
    // El cuerpo del error solo va al log, recortado; quien llama recibe un error genérico.
    const body = (await response.text().catch(() => '')).slice(0, 1000);
    console.error(`[agent] Anthropic API error ${response.status}: ${body}`);
    throw new Error(`Anthropic API error: ${response.status}`);
  }

  const data = await response.json() as any;
  if (data.stop_reason === 'refusal') throw new Error('The model declined to answer');
  // Con el razonamiento activo, content[0] ya no es el texto (llegan antes
  // bloques "thinking"), así que hay que buscar el bloque de texto.
  const textBlock = (data.content as any[]).find(b => b.type === 'text');
  if (!textBlock) throw new Error('Empty response from model');
  const text = textBlock.text as string;
  return text.replace(/^```(?:json)?\n?/m, '').replace(/\n?```$/m, '').trim();
}

const SECTOR_SUBCATS: Record<string, { keywords: string[]; subcats: (keyof typeof LABELS.es)[] }> = {
  fashion:     { keywords: ['moda','fashion','ropa','calzado','zapatos','textil','clothing','apparel','boutique'], subcats: ['shoes','tops','bottoms','accessories','outerwear'] },
  electronics: { keywords: ['electrónica','electronics','tecnología','tech','móviles','ordenadores','gadget'],    subcats: ['mobile','tablet','computer','camera','audio','gaming'] },
  food:        { keywords: ['alimentación','food','comida','restaurante','cocina','supermercado','grocery'],      subcats: ['groceries','restaurant','cafes','fastfood','localshops'] },
  sports:      { keywords: ['deporte','sports','fitness','gym','gimnasio','atletismo'],                          subcats: ['equipment','clothing','footwear','supplements'] },
  home:        { keywords: ['hogar','home','decoración','muebles','casa','furniture'],                           subcats: ['furniture','appliances','decor','tools'] },
};

function detectSector(profile: string): string | null {
  const lower = profile.toLowerCase();
  for (const [sector, { keywords }] of Object.entries(SECTOR_SUBCATS)) {
    if (keywords.some(k => lower.includes(k))) return sector;
  }
  return null;
}

const CATEGORY_STATE_KEY: Record<string, keyof AegisState> = {
  electronics: 'signalsElectronics', fashion: 'signalsFashion', food: 'signalsFood',
  sports: 'signalsSports', home: 'signalsHome',
};

function subcategoryStateMap(state: AegisState): Record<string, bigint> {
  return {
    shoes: state.signalsShoes, tops: state.signalsTops, bottoms: state.signalsBottoms,
    accessories: state.signalsAccessories, outerwear: state.signalsOuterwear,
    mobile: state.signalsMobile, tablet: state.signalsTablet, computer: state.signalsComputer,
    camera: state.signalsCamera, audio: state.signalsAudio, gaming: state.signalsGaming,
    groceries: state.signalsGroceries, restaurant: state.signalsRestaurant,
    cafes: state.signalsCafes, fastfood: state.signalsFastfood, localshops: state.signalsLocalshops,
    equipment: state.signalsEquipment, clothing: state.signalsClothing,
    footwear: state.signalsFootwear, supplements: state.signalsSupplements,
    furniture: state.signalsFurniture, appliances: state.signalsAppliances,
    decor: state.signalsDecor, tools: state.signalsTools,
  };
}

/**
 * Igual que buildStateDescription pero recortada a la categoría del sector
 * detectado y sus subcategorías. Al modelo no le llegan las demás categorías
 * en absoluto, así que no puede hablar de ellas aunque se lo pidan, no basta
 * con instruirle a ignorarlas.
 */
function buildSectorStateDescription(state: AegisState, lang: string, sector: string): string {
  const l = LABELS[lang as keyof typeof LABELS] ?? LABELS.en;
  const s = (n: bigint) => n.toString();
  const stateMap = subcategoryStateMap(state);
  const rows = SECTOR_SUBCATS[sector].subcats
    .map(k => `  ${l[k as keyof typeof l]}: ${s(stateMap[k] ?? 0n)}`)
    .join('\n');
  const categoryTotal = state[CATEGORY_STATE_KEY[sector] as keyof AegisState];
  return `${(l[sector as keyof typeof l] as string).toUpperCase()} (${s(categoryTotal)} ${l.signals}):\n${rows}`;
}

function getSeasonContext(lang: string): string {
  const date = new Date().toLocaleDateString(lang === 'es' ? 'es-ES' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return lang === 'es'
    ? `Fecha actual: ${date}.`
    : `Current date: ${date}.`;
}

// Subcategorías por las que el agente puede proponer una oferta: "otros" no dice nada.
const OFFER_SUBCATS: string[] = Object.values(SECTOR_SUBCATS).flatMap(s => s.subcats);

/**
 * Esquema de la respuesta. Cada recomendación lleva "offer": null o una
 * oferta con las subcategorías por su nombre en el contrato. Con sector,
 * solo las suyas: el modelo no ve las demás.
 */
function responseSchema(subcats: readonly string[]): object {
  const subcategory = { anyOf: [{ type: 'string', enum: subcats }, { type: 'null' }] };
  const offer = {
    type: 'object',
    properties: {
      boughtSubcategory: subcategory,
      where: { type: 'string', enum: ['any', 'same', 'other'] },
      offerSubcategory: subcategory,
      discount: { type: 'integer' },
    },
    required: ['boughtSubcategory', 'where', 'offerSubcategory', 'discount'],
    additionalProperties: false,
  };
  return {
    type: 'object',
    properties: {
      summary: { type: 'string' },
      trending: { type: 'array', items: { type: 'string' } },
      recommendations: {
        type: 'array',
        items: {
          type: 'object',
          properties: { title: { type: 'string' }, detail: { type: 'string' }, offer: { anyOf: [offer, { type: 'null' }] } },
          required: ['title', 'detail', 'offer'],
          additionalProperties: false,
        },
      },
    },
    required: ['summary', 'trending', 'recommendations'],
    additionalProperties: false,
  };
}

/**
 * El informe tal y como lo sirve la API, a partir de lo que devolvió el
 * modelo. La oferta pasa por parseOfferProposal: se queda la primera válida
 * y las demás se quitan. Si una no es válida, el log dice qué campo falla
 * (nunca el valor) y la recomendación sale sin oferta, como antes.
 */
export function insightsFromModel(raw: unknown): MarketInsights {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  let proposed = false;
  const recommendations = (Array.isArray(r['recommendations']) ? r['recommendations'] : []).map((rec: any): Recommendation => {
    const out: Recommendation = { title: String(rec?.title ?? ''), detail: String(rec?.detail ?? '') };
    if (proposed || rec?.offer === null || rec?.offer === undefined) return out;
    try {
      out.offer = parseOfferProposal(rec.offer);
      proposed = true;
    } catch (err) {
      console.warn(`[agent] offer proposal rejected: ${err instanceof Error ? err.message : 'invalid offer'}`);
    }
    return out;
  });
  return {
    summary: String(r['summary'] ?? ''),
    trending: Array.isArray(r['trending']) ? r['trending'].map(String) : [],
    recommendations,
  };
}

const RANGE_LABELS: Record<TimeRange, { en: string; es: string }> = {
  '7d': { en: 'the last 7 days', es: 'los últimos 7 días' },
  '30d': { en: 'the last 28 days', es: 'los últimos 28 días' },
  '90d': { en: 'the last 3 months', es: 'los últimos 3 meses' },
  '365d': { en: 'the last 12 months', es: 'los últimos 12 meses' },
};

/**
 * Lo que decide el informe: rango, idioma, perfil de la tienda, contadores
 * (basta con el total: cualquier compra nueva lo cambia) y si hay periodo
 * anterior con el que comparar (mientras carga el historial no lo hay). El
 * perfil se compara sin mayúsculas ni espacios de sobra.
 */
export function insightsCacheKey(input: {
  range: TimeRange; lang: string; store?: string | undefined; totalSignals: bigint; compared: boolean;
}): string {
  const profile = (input.store ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  return JSON.stringify([input.range, input.lang, profile, input.totalSignals.toString(), input.compared]);
}

/**
 * Caché en memoria de los informes, por clave (insightsCacheKey). Guarda la
 * promesa, no el resultado: dos peticiones iguales a la vez comparten una
 * sola llamada al modelo. Un informe que falla se quita en cuanto falla.
 * Con más de `maxEntries` se olvida el más antiguo.
 */
export class InsightsCache {
  private readonly entries = new Map<string, { at: number; report: Promise<MarketInsights> }>();

  constructor(readonly ttlMs: number, readonly maxEntries: number) {}

  get(key: string, now = Date.now()): Promise<MarketInsights> | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (now - entry.at < this.ttlMs) return entry.report;
    this.entries.delete(key);
    return undefined;
  }

  /** Guarda el informe (aún por llegar) y lo devuelve. */
  add(key: string, report: Promise<MarketInsights>, now = Date.now()): Promise<MarketInsights> {
    this.entries.delete(key);
    this.entries.set(key, { at: now, report });
    while (this.entries.size > this.maxEntries) this.entries.delete(this.entries.keys().next().value!);
    report.catch(() => {
      if (this.entries.get(key)?.report === report) this.entries.delete(key);
    });
    return report;
  }

  get size(): number {
    return this.entries.size;
  }
}

/** La caché de GET /insights: 10 minutos por informe. */
export const insightsCache = new InsightsCache(10 * 60_000, 200);

export async function generateInsights(period: PeriodStates, storeProfile?: string, lang = 'en'): Promise<MarketInsights> {
  const state = period.current;
  const sector = storeProfile ? detectSector(storeProfile) : null;
  const l = LABELS[lang as keyof typeof LABELS] ?? LABELS.en;
  const rangeLabel = RANGE_LABELS[period.range].en;

  const storeContext = storeProfile
    ? `This analysis is for a store that describes itself as: "${storeProfile}". Use this only to tailor which recommendations are relevant to them.`
    : null;

  let trendingRule = '';
  let stateDescription: string;
  let previousDescription = '';
  let scopeRule = '';
  // Subcategorías que puede usar la oferta propuesta: las mismas que ve el modelo.
  const subcats: string[] = sector && SECTOR_SUBCATS[sector] ? SECTOR_SUBCATS[sector].subcats : OFFER_SUBCATS;

  if (sector && SECTOR_SUBCATS[sector]) {
    const subkeys = SECTOR_SUBCATS[sector].subcats;
    const stateMap = subcategoryStateMap(state);
    const sorted = subkeys
      .map(k => ({ name: l[k as keyof typeof l] as string, count: Number(stateMap[k] ?? 0n) }))
      .sort((a, b) => b.count - a.count);
    const trendingData = sorted.map(e => `${e.name}: ${e.count}`).join('\n');
    trendingRule = `trending: use EXACTLY these entries in this exact order (already sorted for you):\n${trendingData}\nCopy them verbatim into the JSON array. Do NOT add or remove entries.`;
    scopeRule = `\n- This store only sells ${l[sector as keyof typeof l]}. The product numbers above are the only category you have, do not mention or compare it against other product categories. The shopper profile figures (ticket amount, day, age, average ticket) are NOT specific to ${l[sector as keyof typeof l]}, they mix all categories: use them only as general context about shoppers and never present them as figures of this sector.`;
  } else {
    trendingRule = `trending: list the top 6 subcategories by signal count (highest first). Format: "Name: N".`;
  }
  stateDescription = describeState(state, lang, sector);
  if (period.dates) stateDescription += `\n\n${buildDatesDescription(period.dates, lang, sector)}`;
  if (period.previous) previousDescription = describeState(period.previous, lang, sector);

  // Sin periodo anterior comparable (ver PeriodStates) o sin compras en él no
  // hay con qué comparar: mejor no darle un periodo vacío o una carga de demo
  // de golpe, que la IA podría leer como un crecimiento enorme.
  const comparison = period.previous && period.previous.totalSignals > 0n
    ? `\n\nFor comparison, the same numbers in the period just before it (same length):\n${previousDescription}`
    : '';

  const system = `You are Aegis, an experienced retail advisor talking face to face with a shop owner.
You read anonymous, aggregated data about what shoppers are buying and turn it into a few sharp, useful tips.
Always respond ONLY with valid JSON matching exactly: { "summary": string, "trending": string[], "recommendations": [{ "title": string, "detail": string, "offer": object | null }] }`;

  const user = `${storeContext ? storeContext + '\n\n' : ''}The numbers below show how many purchases shoppers across the whole Aegis network made in each category during ${rangeLabel}. They are not this store's own sales, the store has no data of its own here. Look at them and tell the owner what is worth doing:

${stateDescription}${comparison}

Content rules:
- summary: TWO or THREE short sentences, max 60 words in total. Start with the most important takeaway for this store, said plainly. Then add the context that explains it: what is pulling the demand, what is falling behind, or what is coming with the season. Talk about this period in plain words (for example "${RANGE_LABELS[period.range].es}" in Spanish), and if there is a comparison, say what is growing or dropping.
- If there were very few or no purchases in this period, say so honestly and base the tips on the time of year instead of inventing trends.
- The shopper profile figures only count the purchases whose shoppers chose to share that detail, except day of the week and purchase date, where purchases that did not share the date are spread evenly over the 7 days up to the day they were shared. Ticket amount, day of the week and purchase date are proven from the receipt the store sealed, so you can state them as facts. In the units by purchase date, the most recent days can still go up because shoppers can share a purchase days later: do not read a low figure for the last days as a drop. Age is what shoppers say about themselves and nobody checks it: present it as what shoppers declare, never as a verified fact. Average ticket is computed on each shopper's device from their own receipts, not typed by them, but it is not proven on-chain: present it as computed by shoppers' phones, never as a verified fact. If a group has few or no purchases, do not draw conclusions from it.
- ${trendingRule}
- recommendations: exactly 3 tips, the ones with the most impact. Each one has:
  - title: a short action, 3 to 7 words, starting with a verb (e.g. "Pon las zapatillas a la vista").
  - detail: ONE sentence, max 25 words, saying why or how. Use a number from the data only if it really helps.
  - offer: null in all of them except ONE, the tip about winning new customers, which carries a discount the owner can publish in Aegis. Shoppers who meet its condition prove it with a verified purchase and get a coupon, and the shop never learns who they are. Fields:
    - boughtSubcategory: what the shopper must have bought, the subcategory that is growing or most relevant to this store, or null for any purchase.
    - where: "other" to reach shoppers who bought it at another store (new customers), "same" for this store's own customers, "any" for both.
    - offerSubcategory: what the discount applies to in this store, or null for the whole store.
    - discount: a whole percentage between ${PROPOSAL_DISCOUNT.min} and ${PROPOSAL_DISCOUNT.max}.
    Subcategories go by these keys only: ${subcats.join(', ')}. That tip's title and detail must describe this same offer.
- Take into account the time of year and what is coming next: ${getSeasonContext(lang)}${scopeRule}
- Never describe the numbers as this store's own sales or activity. They are what shoppers in general are buying.

Style rules (very important):
- Write like a person who knows retail talking to a friend who owns a shop: natural, direct, everyday words. Use "tú" in Spanish.
- No jargon or technical terms: never say "signals", "señales", "data", "ZK", "network", "blockchain", "KPI", "engagement", "insight", "segment", "conversion", "omnichannel".
- No corporate filler words like "optimize", "leverage", "boost", "strategy", "synergy", "potenciar", "aprovechar", "optimizar", "estrategia", "capitalizar", "impulsar".
- No slashes, no dashes of any kind, no parentheses, no semicolons, no colons inside sentences, no emojis, no bold or markdown.
- No vague advice. Every tip must be something the owner could do this week.
- Respond entirely in ${lang === 'es' ? 'Spanish from Spain. Do not use English words for category or product names.' : 'English.'}
- Do not include any text outside the JSON.`;

  const text = await callClaude(system, user, responseSchema(subcats));
  return insightsFromModel(JSON.parse(text));
}
