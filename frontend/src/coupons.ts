import { deviceList } from './deviceList.ts';

// Los cupones del cliente, guardados solo en este dispositivo, igual que sus
// tickets (ver vault.ts). La llave de un cupón se puede volver a calcular con
// el secreto del cliente; aquí se guarda para pintarlo sin cargar nada más.
const coupons = deviceList<Coupon>('aegis-coupons-v1');

export type Coupon = {
  campaignId: string;
  /** La llave que se enseña en la tienda para canjear. */
  key: string;
  /** Clave pública de la tienda que oferta y su descuento, para pintarlo aunque la oferta ya no esté. */
  store: string;
  discount: number;
  /** La compra con la que se aplicó (nonce del recibo). No sale del dispositivo. */
  receiptNonce: string;
  appliedAt: number;
  redeemedAt?: number;
};

/** Guarda un cupón recién obtenido (uno por campaña: si ya estaba, no hace nada). */
export function addCoupon(coupon: Coupon): void {
  const stored = coupons.read();
  if (stored.some(c => c.campaignId === coupon.campaignId)) return;
  coupons.write([coupon, ...stored]);
}

/** La tienda ha canjeado el cupón de esa campaña. */
export function markRedeemed(campaignId: string): void {
  coupons.write(coupons.read().map(c => (c.campaignId === campaignId ? { ...c, redeemedAt: Date.now() } : c)));
}

/** "Borrar mis datos": todos los cupones de este dispositivo. */
export function clearCoupons(): void {
  coupons.write([]);
}

/** Los cupones del dispositivo, el más nuevo primero; se actualiza solo. */
export const useCoupons = coupons.use;
