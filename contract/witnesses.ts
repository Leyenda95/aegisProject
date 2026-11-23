/**
 * Estado privado del contrato Aegis: lo que necesita quien está actuando
 * para generar su prueba, y nada más. Cada papel lleva solo sus datos, así
 * que quien prueba una señal (`buyer`) nunca recibe el secreto del cliente.
 *
 * Nada de esto sale nunca del proceso que lo mantiene en memoria: el recibo
 * completo (importe, timestamp) y los secretos nunca deben persistirse en el
 * servidor ni registrarse en logs.
 */
import { pureCircuits, type Receipt, type Witnesses } from './managed/aegis/contract/index.js';
import { purchaseDay, purchaseWeek } from './signal.js';

export type AegisPrivateState =
  | { readonly as: 'nobody' }
  /** Admin del registro de tiendas. */
  | { readonly as: 'admin'; readonly secretKey: Uint8Array }
  /** Tienda: sella un recibo, crea una campaña o canjea un cupón. */
  | { readonly as: 'store'; readonly secretKey: Uint8Array; readonly receipt: Receipt | null }
  /** Cliente que publica la señal de una compra y guarda su crédito. */
  | { readonly as: 'buyer'; readonly receipt: Receipt; readonly customerKey: Uint8Array; readonly creditRand: Uint8Array }
  /** Cliente que usa el crédito de una compra (aplicar a una oferta, reseñar). */
  | { readonly as: 'holder'; readonly receipt: Receipt; readonly customerSecret: Uint8Array; readonly creditRand: Uint8Array };

export const emptyPrivateState: AegisPrivateState = { as: 'nobody' };

/** Estado de quien publica la señal: derivado del secreto, pero sin incluirlo. */
export function buyerState(receipt: Receipt, customerSecret: Uint8Array): AegisPrivateState {
  return {
    as: 'buyer',
    receipt,
    customerKey: pureCircuits.customerPublicKey(customerSecret),
    creditRand: pureCircuits.creditRand(customerSecret, pureCircuits.receiptCommitment(receipt)),
  };
}

/** Estado de quien usa el crédito de una compra ya publicada. */
export function holderState(receipt: Receipt, customerSecret: Uint8Array): AegisPrivateState {
  return {
    as: 'holder',
    receipt,
    customerSecret,
    creditRand: pureCircuits.creditRand(customerSecret, pureCircuits.receiptCommitment(receipt)),
  };
}

/** El crédito (hoja del árbol) que deja una compra para un cliente. */
export function creditOf(receipt: Receipt, customerSecret: Uint8Array): Uint8Array {
  const commitment = pureCircuits.receiptCommitment(receipt);
  return pureCircuits.creditCommitment(
    commitment,
    pureCircuits.customerPublicKey(customerSecret),
    pureCircuits.creditRand(customerSecret, commitment),
  );
}

const MAX_UINT32 = 2n ** 32n - 1n;

/** El valor si cabe en un Uint<32> del circuito; si no, 0. */
function fitsUint32(value: bigint): bigint {
  return value >= 0n && value <= MAX_UINT32 ? value : 0n;
}

function wrongRole(witness: string, state: AegisPrivateState): never {
  throw new Error(`${witness}: no disponible actuando como "${state.as}"`);
}

export const witnesses: Witnesses<AegisPrivateState> = {
  local_secret_key: ({ privateState }) => {
    if (privateState.as !== 'admin' && privateState.as !== 'store') return wrongRole('local_secret_key', privateState);
    return [privateState, privateState.secretKey];
  },

  // El árbol de tiendas ya está en el estado público (ledger); no hace
  // falta mantener una copia privada, basta con pedirle la ruta a la
  // tienda tal y como la ve el propio ledger ahora mismo.
  getStorePath: ({ ledger, privateState }, pk: Uint8Array) => {
    const path = ledger.registeredStores.findPathForLeaf(pk);
    if (!path) throw new Error('Store not registered in the Merkle tree');
    return [privateState, path];
  },

  getReceipt: ({ privateState }) => {
    if (privateState.as === 'nobody' || privateState.as === 'admin' || !privateState.receipt) {
      throw new Error('No receipt set in private state');
    }
    return [privateState, privateState.receipt];
  },

  getCustomerKey: ({ privateState }) => {
    if (privateState.as !== 'buyer') return wrongRole('getCustomerKey', privateState);
    return [privateState, privateState.customerKey];
  },

  getCreditRand: ({ privateState }) => {
    if (privateState.as !== 'buyer' && privateState.as !== 'holder') return wrongRole('getCreditRand', privateState);
    return [privateState, privateState.creditRand];
  },

  getCustomerSecret: ({ privateState }) => {
    if (privateState.as !== 'holder') return wrongRole('getCustomerSecret', privateState);
    return [privateState, privateState.customerSecret];
  },

  // Igual que getStorePath: el árbol de créditos es público, la hoja la
  // calcula el circuito y aquí solo se busca su ruta.
  getCreditPath: ({ ledger, privateState }, leaf: Uint8Array) => {
    const path = ledger.credits.findPathForLeaf(leaf);
    if (!path) throw new Error('No credit for this purchase in the Merkle tree');
    return [privateState, path];
  },

  // El árbol de sellos también es público: la hoja (el compromiso del
  // recibo) la calcula el circuito y aquí solo se busca su ruta. Sin ruta,
  // el recibo no está sellado; el mensaje es el mismo que el del circuito.
  getSealPath: ({ ledger, privateState }, leaf: Uint8Array) => {
    const path = ledger.sealedReceipts.findPathForLeaf(leaf);
    if (!path) throw new Error('Receipt not attested by a registered store');
    return [privateState, path];
  },

  // Día y semana de la compra (Compact no divide). Salen del recibo de
  // quien publica la señal; el circuito los comprueba multiplicando. Los
  // dos son Uint<32>: si el día no cabe, 0 en vez de lanzar, porque el
  // runtime escribiría el valor (la fecha del recibo) en el error. Sin
  // compartir la fecha no se usan; compartiéndola, el circuito falla con
  // "Wrong day", sin enseñar nada.
  getPurchaseDay: ({ privateState }) => {
    if (privateState.as !== 'buyer') return wrongRole('getPurchaseDay', privateState);
    return [privateState, fitsUint32(purchaseDay(privateState.receipt.timestamp))];
  },

  getPurchaseWeek: ({ privateState }) => {
    if (privateState.as !== 'buyer') return wrongRole('getPurchaseWeek', privateState);
    const day = purchaseDay(privateState.receipt.timestamp);
    return [privateState, fitsUint32(day) === day ? purchaseWeek(day) : 0n];
  },
};
