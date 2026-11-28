// Los conjuntos públicos del contrato que sirve GET /public-sets: anuladores
// de las señales publicadas (usedReceipts), cupones emitidos (coupons) y
// cupones canjeados (redeemedCoupons). El dispositivo se los descarga
// enteros, sin mandar nada suyo, y mira aquí si están sus identificadores:
// así el backend no ve qué señal ni qué cupón le interesa a cada cliente.
// Lógica pura, sin red.

export type PublicSets = {
  usedReceipts: ReadonlySet<string>;
  coupons: ReadonlySet<string>;
  redeemedCoupons: ReadonlySet<string>;
};

function hexSet(value: unknown): Set<string> {
  if (!Array.isArray(value)) return new Set();
  return new Set(value.filter((v): v is string => typeof v === 'string').map(v => v.toLowerCase()));
}

/** La respuesta de GET /public-sets; lo que no sea una lista de textos cuenta como vacío. */
export function publicSetsFromJSON(json: unknown): PublicSets {
  const o = (json && typeof json === 'object' ? json : {}) as Record<string, unknown>;
  return { usedReceipts: hexSet(o['usedReceipts']), coupons: hexSet(o['coupons']), redeemedCoupons: hexSet(o['redeemedCoupons']) };
}

/** ¿Está este identificador (hex, en mayúsculas o minúsculas) en el conjunto? */
export function hasId(set: ReadonlySet<string>, idHex: string): boolean {
  return set.has(idHex.toLowerCase());
}

/** Las campañas de los cupones abiertos cuyo id ya está entre los canjeados. */
export function redeemedCampaigns(
  open: readonly { campaignId: string; couponId: string }[],
  sets: PublicSets,
): string[] {
  return open.filter(c => hasId(sets.redeemedCoupons, c.couponId)).map(c => c.campaignId);
}
