/**
 * Lectura y validación de los cuerpos de las peticiones de la API. Funciones
 * puras: reciben el JSON ya decodificado y devuelven los valores con la forma
 * que espera el contrato, o lanzan RequestError (un 400).
 *
 * Que lleguen bien formados al circuito no es solo cortesía: el runtime de
 * Compact, ante un valor con la forma equivocada, lo escribe entero en el
 * mensaje de error. Aquí los errores dicen qué campo falla y nunca su valor,
 * así un recibo o un secreto no acaban en un log.
 */
import {
  Color, SizeScale, StoreRule, Subcategory, type Condition, type Receipt, type Reward,
} from '../../contract/managed/aegis/contract/index.js';
import {
  conditionFromJSON, conditionToJSON, rewardFromJSON, rewardToJSON, type ConditionJSON, type RewardJSON,
} from '../../contract/offer.js';
import { MAX_LINE_QTY, MAX_RECEIPT_LINES, MAX_RECEIPT_QTY, receiptFromJSON, type ReceiptLineInput } from '../../contract/receipt.js';
import { NOTHING_SHARED, signalArgsFromJSON, type SignalArgs } from '../../contract/signal.js';
import { isStoreId, type SeedData, type SetupOffer, type StoreId } from './contract.js';

/** Petición mal formada: la API responde 400 con este mensaje. */
export class RequestError extends Error {}

const MAX_UINT8 = 255;
const MAX_UINT16 = 65_535;
const MAX_UINT64 = 2n ** 64n - 1n;

/**
 * Último instante (ms) que vale como fecha de un recibo: el 1-1-2100. Con
 * shareDate, submitPurchase recibe el día de la compra como Uint<32>, y un
 * día que no cabe hace fallar al runtime con un error que escribe el valor
 * (la fecha del recibo). Ningún recibo de verdad se acerca a este tope.
 */
export const MAX_RECEIPT_TIMESTAMP = BigInt(Date.UTC(2100, 0, 1));

type Fields = Record<string, unknown>;

function fail(message: string): never {
  throw new RequestError(message);
}

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function objectOf(value: unknown, name: string): Fields {
  return isObject(value) ? value : fail(`Invalid ${name}`);
}

/** Posición de `name` en un enum del contrato. Solo valen los nombres: un enum de TypeScript también responde a sus índices. */
function enumByName(members: object, name: unknown, field: string): number {
  if (typeof name !== 'string' || !Object.hasOwn(members, name)) return fail(`Invalid ${field}`);
  const value = (members as Fields)[name];
  return typeof value === 'number' ? value : fail(`Invalid ${field}`);
}

/** Comprueba que `value` es la posición de algún miembro del enum. */
function enumByIndex(members: object, value: unknown, field: string): number {
  return typeof value === 'number' && typeof (members as Fields)[String(value)] === 'string' ? value : fail(`Invalid ${field}`);
}

function integer(value: unknown, min: number, max: number, field: string): number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max ? value : fail(`Invalid ${field}`);
}

/** Entero sin signo de 64 bits escrito en decimal. */
function uint64(value: unknown, field: string): bigint {
  if (typeof value !== 'string' || !/^\d{1,20}$/.test(value)) return fail(`Invalid ${field}`);
  const n = BigInt(value);
  return n <= MAX_UINT64 ? n : fail(`Invalid ${field}`);
}

/** 32 bytes en hexadecimal, sin 0x. */
function bytes32(value: unknown, field: string): Uint8Array {
  if (typeof value !== 'string' || !/^[0-9a-f]{64}$/i.test(value)) return fail(`Invalid ${field}`);
  return new Uint8Array(Buffer.from(value, 'hex'));
}

function storeId(value: unknown): StoreId {
  if (value === undefined) return 'a';
  return isStoreId(value) ? value : fail('Invalid store');
}

const sponsored = (body: Fields): boolean => body['sponsor'] === true;

/** POST /register-store: el cuerpo puede faltar o venir vacío. */
export function parseRegisterStoreRequest(body: unknown): { store: StoreId } {
  if (body === undefined || body === null || body === '') return { store: 'a' };
  return { store: storeId(objectOf(body, 'body')['store']) };
}

const SIZE_SCALES: Record<string, SizeScale> = { shoe: SizeScale.shoe, apparel: SizeScale.apparel };

function attestLine(raw: unknown): Required<ReceiptLineInput> {
  const line = objectOf(raw, 'line');
  const subcategory = enumByName(Subcategory, line['subcategory'], 'subcategory') as Subcategory;
  const qty = typeof line['qty'] === 'number' ? Math.round(line['qty']) : NaN;
  if (!(qty >= 1 && qty <= MAX_LINE_QTY)) fail('Invalid qty');
  const amount = typeof line['amount'] === 'number' ? Math.round(line['amount']) : NaN;
  if (!(amount >= 0 && Number.isSafeInteger(amount))) fail('Invalid amount');
  const color = line['color'] === undefined ? Color.none : enumByName(Color, line['color'], 'color') as Color;

  let sizeScale = SizeScale.none;
  let size = 0;
  if (line['size'] !== undefined) {
    const rawSize = objectOf(line['size'], 'size');
    const scale = rawSize['scale'];
    sizeScale = typeof scale === 'string' && Object.hasOwn(SIZE_SCALES, scale) ? SIZE_SCALES[scale]! : fail('Invalid size scale');
    size = integer(rawSize['value'], 0, MAX_UINT8, 'size value');
  }
  return { subcategory, qty: BigInt(qty), amount: BigInt(amount), color, sizeScale, size: BigInt(size) };
}

/**
 * POST /attest-receipt: las líneas del recibo que va a sellar la tienda. Se
 * ordenan por importe de mayor a menor y se queda con las 8 de más valor (lo
 * que cabe en un recibo); el resto no se sella.
 */
export function parseAttestRequest(body: unknown): { store: StoreId; sponsor: boolean; lines: Required<ReceiptLineInput>[] } {
  const fields = objectOf(body, 'body');
  const store = storeId(fields['store']);
  const rawLines = Array.isArray(fields['lines']) ? fields['lines'] : fail('Invalid lines');
  if (rawLines.length === 0) fail('Empty receipt');
  const lines = rawLines
    .map(attestLine)
    .sort((a, b) => Number(b.amount - a.amount) || a.subcategory - b.subcategory)
    .slice(0, MAX_RECEIPT_LINES);
  // El tope va sobre las líneas que se sellan, que son las que suman a los contadores.
  if (lines.reduce((sum, l) => sum + l.qty, 0n) > BigInt(MAX_RECEIPT_QTY)) fail('Invalid lines: too many units');
  return { store, sponsor: sponsored(fields), lines };
}

/** Un recibo con la forma de ReceiptJSON (contract/receipt.ts), tal y como lo devolvió /attest-receipt. */
function receipt(value: unknown): Receipt {
  const r = objectOf(value, 'receipt');
  const rawLines = r['lines'];
  if (!Array.isArray(rawLines) || rawLines.length === 0 || rawLines.length > MAX_RECEIPT_LINES) fail('Invalid receipt: lines');
  // Se valida todo antes de construir nada: un recibo a medias no sale de aquí.
  const store = bytes32(r['store'], 'receipt: store');
  const nonce = bytes32(r['nonce'], 'receipt: nonce');
  const timestamp = uint64(r['timestamp'], 'receipt: timestamp');
  if (timestamp > MAX_RECEIPT_TIMESTAMP) fail('Invalid receipt: timestamp');
  const lines = (rawLines as unknown[]).map((raw, i) => {
    const at = `receipt: lines[${i}]`;
    const line = objectOf(raw, at);
    return {
      subcategory: enumByIndex(Subcategory, line['subcategory'], `${at}.subcategory`),
      color: enumByIndex(Color, line['color'], `${at}.color`),
      sizeScale: enumByIndex(SizeScale, line['sizeScale'], `${at}.sizeScale`),
      size: integer(line['size'], 0, MAX_UINT8, `${at}.size`),
      qty: integer(line['qty'], 0, MAX_UINT16, `${at}.qty`),
      amount: uint64(line['amount'], `${at}.amount`).toString(),
    };
  });
  return receiptFromJSON({
    store: Buffer.from(store).toString('hex'),
    lines,
    timestamp: timestamp.toString(),
    nonce: Buffer.from(nonce).toString('hex'),
  });
}

/**
 * Lo que el cliente elige compartir, con la forma de SignalArgsJSON
 * (contract/signal.ts). Sin el campo no comparte nada más que los productos.
 */
function share(value: unknown): SignalArgs {
  if (value === undefined) return NOTHING_SHARED;
  try {
    return signalArgsFromJSON(objectOf(value, 'share'));
  } catch (err) {
    if (err instanceof RequestError) throw err;
    // signalArgsFromJSON ya nombra el campo y nunca el valor.
    return fail(`Invalid share: ${err instanceof Error ? err.message : 'invalid'}`);
  }
}

/**
 * POST /build-tx/signal: el recibo, lo que el cliente elige compartir y, del
 * cliente, solo su clave PÚBLICA y la aleatoriedad del crédito. El secreto
 * no viaja en esta llamada.
 */
export function parseSignalRequest(body: unknown): {
  receipt: Receipt; share: SignalArgs; customerKey: Uint8Array; creditRand: Uint8Array; sponsor: boolean;
} {
  const fields = objectOf(body, 'body');
  return {
    receipt: receipt(fields['receipt']),
    share: share(fields['share']),
    customerKey: bytes32(fields['customerKey'], 'customerKey'),
    creditRand: bytes32(fields['creditRand'], 'creditRand'),
    sponsor: sponsored(fields),
  };
}

/**
 * GET /receipt-status: un solo identificador por consulta. `commitment` (el
 * sello) lo usa la caja, que ya conoce el recibo, para saber si está
 * sellado; `nullifier` lo usa el móvil, después de enviar la señal, para
 * saber si ya está publicada. Pedir los dos a la vez uniría sello y señal en
 * una misma petición, que es justo lo que el anulador evita.
 */
export function parseReceiptStatusQuery(params: URLSearchParams):
  { commitment: Uint8Array; nullifier?: never } | { nullifier: Uint8Array; commitment?: never } {
  const commitment = params.get('commitment');
  const nullifier = params.get('nullifier');
  if (commitment !== null && nullifier !== null) fail('Ask for commitment or nullifier, not both');
  if (commitment !== null) return { commitment: bytes32(commitment, 'commitment') };
  if (nullifier !== null) return { nullifier: bytes32(nullifier, 'nullifier') };
  return fail('Missing commitment or nullifier');
}

/** Una condición con la forma de ConditionJSON (contract/offer.ts): lo que no se indica no se exige. */
function condition(value: unknown): Condition {
  const c = objectOf(value, 'condition');
  const json: ConditionJSON = {};
  if (c['subcategory'] !== undefined) json.subcategory = enumByIndex(Subcategory, c['subcategory'], 'condition: subcategory');
  if (c['color'] !== undefined) json.color = enumByIndex(Color, c['color'], 'condition: color');
  if (c['size'] !== undefined) {
    const size = objectOf(c['size'], 'condition: size');
    const scale = enumByIndex(SizeScale, size['scale'], 'condition: size.scale');
    if (scale === SizeScale.none) fail('Invalid condition: size.scale');
    const min = integer(size['min'], 0, MAX_UINT8, 'condition: size.min');
    const max = integer(size['max'], min, MAX_UINT8, 'condition: size.max');
    json.size = { scale, min, max };
  }
  if (c['minAmount'] !== undefined) json.minAmount = uint64(c['minAmount'], 'condition: minAmount').toString();
  if (c['purchasedAfter'] !== undefined) json.purchasedAfter = uint64(c['purchasedAfter'], 'condition: purchasedAfter').toString();
  if (c['store'] !== undefined) json.store = enumByIndex(StoreRule, c['store'], 'condition: store');
  return conditionFromJSON(json);
}

/** Lo que ofrece una campaña, con la forma de RewardJSON: sin nada (o sin el campo), toda la tienda. */
function reward(value: unknown): Reward {
  if (value === undefined) return rewardFromJSON({});
  const r = objectOf(value, 'reward');
  const json: RewardJSON = {};
  if (r['subcategory'] !== undefined) json.subcategory = enumByIndex(Subcategory, r['subcategory'], 'reward: subcategory');
  if (r['color'] !== undefined) json.color = enumByIndex(Color, r['color'], 'reward: color');
  return rewardFromJSON(json);
}

/** POST /campaigns: una tienda de demo publica una oferta. */
export function parseCampaignRequest(body: unknown): {
  store: StoreId; condition: Condition; reward: Reward; discount: bigint; expiry: bigint; sponsor: boolean;
} {
  const fields = objectOf(body, 'body');
  return {
    store: storeId(fields['store']),
    condition: condition(fields['condition']),
    reward: reward(fields['reward']),
    discount: BigInt(integer(fields['discount'], 1, 100, 'discount')),
    expiry: fields['expiry'] === undefined ? 0n : uint64(fields['expiry'], 'expiry'),
    sponsor: sponsored(fields),
  };
}

/** POST /build-tx/apply: aquí sí viaja el secreto del cliente, hace falta para usar su crédito. */
export function parseApplyRequest(body: unknown): { campaignId: bigint; receipt: Receipt; customerSecret: Uint8Array; sponsor: boolean } {
  const fields = objectOf(body, 'body');
  return {
    campaignId: uint64(fields['campaignId'], 'campaignId'),
    receipt: receipt(fields['receipt']),
    customerSecret: bytes32(fields['customerSecret'], 'customerSecret'),
    sponsor: sponsored(fields),
  };
}

/** POST /redeem-coupon: la tienda canjea con la llave que le enseña el cliente. */
export function parseRedeemRequest(body: unknown): { campaignId: bigint; key: Uint8Array; sponsor: boolean } {
  const fields = objectOf(body, 'body');
  return {
    campaignId: uint64(fields['campaignId'], 'campaignId'),
    key: bytes32(fields['key'], 'key'),
    sponsor: sponsored(fields),
  };
}

/** GET /coupon-status?campaign=<id>&key=<hex> */
export function parseCouponStatusQuery(params: URLSearchParams): { campaignId: bigint; key: Uint8Array } {
  return {
    campaignId: uint64(params.get('campaign') ?? undefined, 'campaign'),
    key: bytes32(params.get('key') ?? undefined, 'key'),
  };
}

/**
 * Lo más largo que puede ser, en hexadecimal, la transacción de POST
 * /submit-tx: 1 MiB de texto, o sea 512 KiB de transacción. Una llamada al
 * contrato ronda los 16 KB en hexadecimal y el despliegue no llega a 100.
 */
export const MAX_TX_HEX_CHARS = 1024 * 1024;

/**
 * POST /submit-tx: la transacción que la wallet ya pagó y selló, en
 * hexadecimal (con o sin 0x delante). Devuelve sus bytes; que sea de verdad
 * una transacción lo comprueba quien la envía (ver submitTx.ts).
 */
export function parseSubmitTxRequest(body: unknown): { tx: Uint8Array } {
  const raw = objectOf(body, 'body')['tx'];
  if (typeof raw !== 'string') return fail('Invalid tx');
  const hex = /^0x/i.test(raw) ? raw.slice(2) : raw;
  // El tamaño se mira antes que el contenido, para no recorrer un texto enorme.
  if (hex.length === 0 || hex.length > MAX_TX_HEX_CHARS || hex.length % 2 !== 0) return fail('Invalid tx');
  if (!/^[0-9a-f]+$/i.test(hex)) return fail('Invalid tx');
  return { tx: new Uint8Array(Buffer.from(hex, 'hex')) };
}

/** Caracteres del perfil de la tienda que llegan al agente: lo que pasa de ahí se corta. */
export const MAX_STORE_PROFILE = 200;

/**
 * GET /insights?lang=en|es&store=<perfil>: el idioma (sin él, inglés; otro
 * cualquiera es un 400) y el perfil de la tienda, sin espacios en los bordes
 * y recortado a MAX_STORE_PROFILE caracteres. Vacío es como no mandarlo.
 */
export function parseInsightsQuery(params: URLSearchParams): { lang: 'en' | 'es'; store: string | undefined } {
  const lang = params.get('lang') ?? 'en';
  if (lang !== 'en' && lang !== 'es') fail('Invalid lang');
  // Por puntos de código, para no partir un emoji o un carácter fuera del plano básico.
  const store = Array.from((params.get('store') ?? '').trim()).slice(0, MAX_STORE_PROFILE).join('').trim();
  return { lang, store: store || undefined };
}

const CROSS_DIMENSIONS = ['cat', 'sub', 'amount', 'weekday', 'age', 'avg'] as const;
const CROSS_RANGES = ['7d', '30d', '90d', '365d'] as const;
const CROSS_CATEGORIES = ['signalsElectronics', 'signalsFashion', 'signalsFood', 'signalsSports', 'signalsHome', 'signalsOther'] as const;

/**
 * GET /crosses?range=&a=&b=&cat=: periodo (por defecto 7d), dimensión de
 * las filas (obligatoria), la de las columnas (opcional, distinta y que no
 * sea otro producto: categoría y subcategoría no se cruzan) y la categoría
 * del filtro, por el nombre de su contador (opcional).
 */
export function parseCrossesQuery(params: URLSearchParams): {
  range: typeof CROSS_RANGES[number];
  a: typeof CROSS_DIMENSIONS[number];
  b: typeof CROSS_DIMENSIONS[number] | null;
  category: typeof CROSS_CATEGORIES[number] | null;
} {
  const oneOf = <T extends string>(list: readonly T[], value: string | null, name: string): T => {
    if (value === null || !(list as readonly string[]).includes(value)) fail(`Invalid ${name}`);
    return value as T;
  };
  const range = oneOf(CROSS_RANGES, params.get('range') ?? '7d', 'range');
  const a = oneOf(CROSS_DIMENSIONS, params.get('a'), 'a');
  const b = params.get('b') ? oneOf(CROSS_DIMENSIONS, params.get('b'), 'b') : null;
  const product = (d: string) => d === 'cat' || d === 'sub';
  if (b !== null && (b === a || (product(a) && product(b)))) fail('Invalid b');
  const category = params.get('cat') ? oneOf(CROSS_CATEGORIES, params.get('cat'), 'cat') : null;
  return { range, a, b, category };
}

/** POST /build-tx/review: reseña de una tienda (por su clave pública) con el crédito de una compra en ella. */
export function parseReviewRequest(body: unknown): { store: Uint8Array; stars: bigint; receipt: Receipt; customerSecret: Uint8Array; sponsor: boolean } {
  const fields = objectOf(body, 'body');
  return {
    store: bytes32(fields['store'], 'store'),
    stars: BigInt(integer(fields['stars'], 1, 5, 'stars')),
    receipt: receipt(fields['receipt']),
    customerSecret: bytes32(fields['customerSecret'], 'customerSecret'),
    sponsor: sponsored(fields),
  };
}

/**
 * Campos de POST /build-tx/seed agrupados por categoría. El circuito recibe
 * cada subcategoría, el total de cada categoría y el total general como
 * Uint<16>: si alguno pasa de 65535, el runtime falla al probar (un 500).
 */
const SEED_CATEGORIES: Record<string, ReadonlyArray<keyof SeedData>> = {
  electronics: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming'],
  fashion: ['shoes', 'tops', 'bottoms', 'accessories', 'outerwear'],
  food: ['groceries', 'restaurant', 'cafes', 'fastfood', 'localshops'],
  sports: ['equipment', 'clothing', 'footwear', 'supplements'],
  home: ['furniture', 'appliances', 'decor', 'tools'],
  other: ['other'],
};

/**
 * Campos de POST /build-tx/seed con lo que se comparte además de los
 * productos, con el nombre de su contador en el contrato: tramo del importe,
 * día de la semana de la compra, tramo de edad y tramo de ticket medio. Cada uno
 * va a su contador como Uint<16> y no suma a ningún total, así que solo se
 * comprueba que cada uno quepa.
 */
const SEED_SHARED: ReadonlyArray<keyof SeedData> = [
  'ticketsUnder20', 'tickets20to50', 'tickets50to100', 'tickets100to300', 'ticketsOver300',
  'buysSunday', 'buysMonday', 'buysTuesday', 'buysWednesday', 'buysThursday', 'buysFriday', 'buysSaturday',
  'age18to24', 'age25to34', 'age35to44', 'age45to54', 'age55to64', 'age65plus',
  'avgUnder20', 'avg20to50', 'avg50to100', 'avg100to300', 'avgOver300',
];

/** POST /build-tx/seed: un entero 0-65535 por campo, y que las sumas de productos también quepan. */
export function parseSeedRequest(body: unknown): SeedData {
  const fields = objectOf(body, 'body');
  const data = {} as SeedData;
  let total = 0;
  for (const [category, names] of Object.entries(SEED_CATEGORIES)) {
    let sum = 0;
    for (const name of names) {
      data[name] = integer(fields[name], 0, MAX_UINT16, name);
      sum += data[name];
    }
    if (sum > MAX_UINT16) fail(`Invalid ${category}: total over ${MAX_UINT16}`);
    total += sum;
  }
  if (total > MAX_UINT16) fail(`Invalid total: over ${MAX_UINT16}`);
  for (const name of SEED_SHARED) data[name] = integer(fields[name], 0, MAX_UINT16, name);
  return data;
}

/**
 * POST /register-stores: el cuerpo puede faltar o venir vacío. Con `seed`
 * (los campos de POST /build-tx/seed), los contadores de partida van en la
 * misma transacción que las altas; `offers` (como en POST
 * /build-tx/setup-data) son las ofertas de muestra que pueden ir detrás de
 * las altas para que la transacción quepa (ver buildRegisterStoresTx).
 */
export function parseRegisterStoresRequest(body: unknown): { seed: SeedData | null; offers: SetupOffer[] } {
  if (body === undefined || body === null || body === '') return { seed: null, offers: [] };
  const fields = objectOf(body, 'body');
  const raw = fields['seed'];
  return { seed: raw === undefined ? null : parseSeedRequest(objectOf(raw, 'seed')), offers: parseSetupOffers(fields['offers'] ?? []) };
}

/**
 * Ofertas que caben en una petición de /setup (POST /build-tx/setup-data o
 * POST /register-stores). Cada una es una prueba más en la misma petición y
 * una llamada más en la misma transacción; las de muestra, más de veinte,
 * van en varias (ver loadDataViaLace en la web).
 */
export const MAX_SETUP_OFFERS = 10;

/**
 * Las ofertas de una petición de /setup: una lista (puede faltar o venir
 * vacía) de ofertas como las de POST /campaigns; su `sponsor` no cuenta, esas
 * transacciones las paga la wallet. El error de una oferta dice cuál es por
 * su posición.
 */
function parseSetupOffers(rawOffers: unknown): SetupOffer[] {
  if (!Array.isArray(rawOffers) || rawOffers.length > MAX_SETUP_OFFERS) return fail('Invalid offers');
  return rawOffers.map((raw, i): SetupOffer => {
    try {
      const { sponsor: _sponsor, ...offer } = parseCampaignRequest(objectOf(raw, 'offer'));
      return offer;
    } catch (err) {
      if (err instanceof RequestError) return fail(`offers[${i}]: ${err.message}`);
      throw err;
    }
  });
}

/**
 * POST /build-tx/setup-data: los datos de partida de la demo, que van en una
 * sola transacción. `seed` son los campos de POST /build-tx/seed y `offers`,
 * las ofertas (ver parseSetupOffers).
 */
export function parseSetupDataRequest(body: unknown): { seed: SeedData; offers: SetupOffer[] } {
  const fields = objectOf(body, 'body');
  const seed = parseSeedRequest(objectOf(fields['seed'], 'seed'));
  return { seed, offers: parseSetupOffers(fields['offers'] ?? []) };
}

/** Descuento que puede proponer el agente: ni simbólico ni ruinoso para una tienda pequeña. */
export const PROPOSAL_DISCOUNT = { min: 5, max: 50 } as const;

/**
 * Oferta propuesta por el agente, ya validada y con la forma de CampaignJSON
 * (contract/offer.ts): qué pide, qué ofrece y cuánto descuento. Solo rellena
 * el formulario; la tienda la revisa y la publica ella.
 */
export type OfferProposal = { condition: ConditionJSON; reward: RewardJSON; discount: number };

/** Nombre de subcategoría de la propuesta; null es "cualquiera". "other" no dice nada y no vale. */
function proposalSubcategory(value: unknown, field: string): number | undefined {
  if (value === null || value === undefined) return undefined;
  const index = enumByName(Subcategory, value, field);
  return index === Subcategory.other ? fail(`Invalid ${field}`) : index;
}

/**
 * La oferta que devuelve el modelo, con nombres y no posiciones:
 * { boughtSubcategory, where, offerSubcategory, discount }. Lo que no cuadra
 * con el contrato se rechaza entero (RequestError con el campo, nunca el
 * valor): una propuesta a medias no llega al formulario.
 */
export function parseOfferProposal(raw: unknown): OfferProposal {
  const o = objectOf(raw, 'offer');
  const bought = proposalSubcategory(o['boughtSubcategory'], 'offer: boughtSubcategory');
  const store = enumByName(StoreRule, o['where'], 'offer: where');
  const offered = proposalSubcategory(o['offerSubcategory'], 'offer: offerSubcategory');
  const discount = integer(o['discount'], PROPOSAL_DISCOUNT.min, PROPOSAL_DISCOUNT.max, 'offer: discount');
  // Se pasa por los mismos lectores que POST /campaigns y vuelta a JSON:
  // lo que sale es exactamente lo que el contrato aceptaría.
  const c = condition({
    ...(bought !== undefined ? { subcategory: bought } : {}),
    ...(store !== StoreRule.any ? { store } : {}),
  });
  const r = reward(offered !== undefined ? { subcategory: offered } : {});
  return { condition: conditionToJSON(c), reward: rewardToJSON(r), discount };
}
