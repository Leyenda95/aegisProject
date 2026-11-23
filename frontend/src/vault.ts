import { deviceList } from './deviceList.ts';
import type { ReceiptJSON } from './lace.ts';

// Los tickets del cliente, guardados solo en este dispositivo: los que
// llegan de la caja de la demo, del escáner o de un enlace /r#. "Borrar mis
// datos" (pestaña Privacidad del móvil) los quita.
//
// v2: recibos con tienda, color y talla. Los del contrato anterior (v1) no
// se pueden publicar en este; se quedan donde estaban, sin leer.
const vault = deviceList<VaultEntry>('aegis-vault-v2');

export type VaultEntry = {
  receipt: ReceiptJSON;
  /** Cuándo llegó al móvil. */
  receivedAt: number;
  /** Cuándo se publicó su señal; sin esto, el ticket sigue pendiente. */
  publishedAt?: number;
  /** La comisión de la señal la pagó el patrocinio de Aegis. */
  sponsored?: boolean;
  /** Estrellas de la reseña enviada con esta compra (una por compra). */
  reviewStars?: number;
};

function patchEntry(nonce: string, patch: Partial<VaultEntry>): void {
  vault.write(vault.read().map(e => (e.receipt.nonce === nonce ? { ...e, ...patch } : e)));
}

/** Guarda un ticket recién recibido (si ya estaba, no hace nada). Los más nuevos, primero. */
export function addReceipt(receipt: ReceiptJSON): void {
  const entries = vault.read();
  if (entries.some(e => e.receipt.nonce === receipt.nonce)) return;
  vault.write([{ receipt, receivedAt: Date.now() }, ...entries]);
}

/** Marca un ticket como publicado: pasa de pendiente a la lista de compras con la señal enviada. */
export function markPublished(nonce: string, sponsored: boolean): void {
  patchEntry(nonce, { publishedAt: Date.now(), sponsored });
}

/** Apunta la reseña enviada con una compra: ya no se puede enviar otra con ella. */
export function markReviewed(nonce: string, stars: number): void {
  patchEntry(nonce, { reviewStars: stars });
}

/** "Borrar mis datos": todos los tickets de este dispositivo. */
export function clearVault(): void {
  vault.write([]);
}

/** Los tickets del dispositivo, el más nuevo primero; se actualiza solo. */
export const useVault = vault.use;
