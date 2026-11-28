// Lo que el dispositivo calcula por su cuenta con las funciones puras del
// contrato: la clave pública del cliente, la aleatoriedad del crédito de una
// compra, la llave de un cupón y si una compra cumple la condición de una
// oferta. Es la MISMA definición que comprueba la prueba (circuito `meets`),
// no una copia: así la app nunca ofrece aplicar a algo que luego fallaría.
//
// Este módulo carga el runtime de Compact (~11 MB de WebAssembly) en cuanto
// se importa. Por eso solo se carga con import() dinámico, cuando hace falta.
import { pureCircuits } from '../../contract/managed/aegis/contract/index.js';
import { campaignFromJSON, conditionFromJSON, type CampaignJSON, type ConditionJSON } from '../../contract/offer.ts';
import { fromHex, receiptFromJSON, toHex, type ReceiptJSON } from '../../contract/receipt.ts';

/** Lo que acompaña al recibo al publicar su señal: clave pública del cliente y aleatoriedad del crédito. */
export async function buyerKeys(receipt: ReceiptJSON, secretHex: string): Promise<{ customerKey: string; creditRand: string }> {
  const secret = fromHex(secretHex);
  const commitment = pureCircuits.receiptCommitment(receiptFromJSON(receipt));
  return {
    customerKey: toHex(pureCircuits.customerPublicKey(secret)),
    creditRand: toHex(pureCircuits.creditRand(secret, commitment)),
  };
}

/**
 * Anulador de un recibo, en hex: lo que deja on-chain su señal. Con él (y
 * nunca con el sello, que uniría la señal con el sellado) mira el móvil, en
 * los conjuntos públicos que descarga, si la señal ya está publicada.
 */
export function nullifierOf(receipt: ReceiptJSON): string {
  return toHex(pureCircuits.receiptNullifier(receiptFromJSON(receipt)));
}

/** La primera compra (por orden de la lista) que cumple la condición de la campaña, o null. */
export function firstMeeting<R extends ReceiptJSON>(receipts: readonly R[], campaign: CampaignJSON): R | null {
  const { campaign: c } = campaignFromJSON(campaign);
  return receipts.find(r => pureCircuits.receiptMeets(receiptFromJSON(r), c.store, c.condition)) ?? null;
}

/**
 * Requisito a requisito: qué cumple la línea de compra que más se acerca a
 * la oferta. Cada requisito llega como una condición que pide solo eso (ver
 * conditionClauses en offers.ts) y se comprueba con el circuito puro `meets`,
 * el mismo de la prueba. Las marcas salen todas de la misma línea: dos
 * líneas que cumplen cosas distintas no se suman. Sin compras, nada se cumple.
 */
export function clauseChecks(receipts: readonly ReceiptJSON[], campaign: CampaignJSON, clauses: readonly ConditionJSON[]): boolean[] {
  const { campaign: c } = campaignFromJSON(campaign);
  const conditions = clauses.map(conditionFromJSON);
  let best: boolean[] = clauses.map(() => false);
  let bestScore = -1;
  for (const json of receipts) {
    const r = receiptFromJSON(json);
    for (const line of r.lines.slice(0, Number(r.lineCount))) {
      const checks = conditions.map(cond => pureCircuits.meets(line, r.store, r.timestamp, c.store, cond));
      const score = checks.filter(Boolean).length;
      if (score > bestScore) [best, bestScore] = [checks, score];
      if (score === checks.length) return best;
    }
  }
  return best;
}

/** La llave del cupón de este cliente para una campaña: lo que enseña en la tienda para canjear. */
export function couponKey(secretHex: string, campaignId: string): string {
  return toHex(pureCircuits.couponKey(fromHex(secretHex), BigInt(campaignId)));
}

/**
 * El id público del cupón de esa llave en esa campaña: lo que guarda el
 * contrato en coupons y redeemedCoupons. Con él el dispositivo busca su
 * cupón en los conjuntos públicos sin preguntar por él al backend.
 */
export function couponIdOf(campaignId: string, keyHex: string): string {
  return toHex(pureCircuits.couponId(BigInt(campaignId), fromHex(keyHex)));
}
