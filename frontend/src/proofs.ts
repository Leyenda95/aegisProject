// Lo que el dispositivo calcula por su cuenta con las funciones puras del
// contrato: la clave pública del cliente, la aleatoriedad del crédito de una
// compra, la llave de un cupón y si una compra cumple la condición de una
// oferta. Es la MISMA definición que comprueba la prueba (circuito `meets`),
// no una copia: así la app nunca ofrece aplicar a algo que luego fallaría.
//
// Este módulo carga el runtime de Compact (~11 MB de WebAssembly) en cuanto
// se importa. Por eso solo se carga con import() dinámico, cuando hace falta.
import { pureCircuits } from '../../contract/managed/aegis/contract/index.js';
import { campaignFromJSON, type CampaignJSON } from '../../contract/offer.ts';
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

/** Sello (compromiso) de un recibo, en hex: con él se pregunta si su señal ya está publicada. */
export function commitmentOf(receipt: ReceiptJSON): string {
  return toHex(pureCircuits.receiptCommitment(receiptFromJSON(receipt)));
}

/** La primera compra (por orden de la lista) que cumple la condición de la campaña, o null. */
export function firstMeeting<R extends ReceiptJSON>(receipts: readonly R[], campaign: CampaignJSON): R | null {
  const { campaign: c } = campaignFromJSON(campaign);
  return receipts.find(r => pureCircuits.receiptMeets(receiptFromJSON(r), c.store, c.condition)) ?? null;
}

/** La llave del cupón de este cliente para una campaña: lo que enseña en la tienda para canjear. */
export function couponKey(secretHex: string, campaignId: string): string {
  return toHex(pureCircuits.couponKey(fromHex(secretHex), BigInt(campaignId)));
}
