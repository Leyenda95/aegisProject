import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { deviceList } from './deviceList.ts';
import { getCouponStatus } from './rewards.ts';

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

/**
 * La tienda ha canjeado el cupón de esa campaña; si ya constaba, conserva su
 * fecha. Con la llave canjeada (la caja de la demo), solo si es la de este
 * dispositivo: canjear el código de otro cliente no toca el cupón propio.
 */
export function markRedeemed(campaignId: string, key?: string): void {
  const stored = coupons.read();
  const hit = (c: Coupon) => c.campaignId === campaignId && !c.redeemedAt && (key === undefined || c.key.toLowerCase() === key.toLowerCase());
  if (!stored.some(hit)) return;
  coupons.write(stored.map(c => (hit(c) ? { ...c, redeemedAt: Date.now() } : c)));
}

/** "Borrar mis datos": todos los cupones de este dispositivo. */
export function clearCoupons(): void {
  coupons.write([]);
}

/** Los cupones del dispositivo, el más nuevo primero; se actualiza solo. */
export const useCoupons = coupons.use;

const REFRESH_MS = 15_000;

/**
 * useCoupons, y además pregunta por los que siguen sin canjear: un cupón
 * enseñado en otra caja se canjea sin que este móvil se entere. Solo envía
 * la campaña y la llave de cada cupón abierto a GET /coupon-status. La
 * pestaña Ofertas y el catálogo del Mercado comparten la clave de la
 * consulta, así que se pregunta una vez aunque estén los dos a la vista.
 */
export function useSyncedCoupons(): Coupon[] {
  const list = coupons.use();
  const open = list.filter(c => !c.redeemedAt);
  const redeemed = useQuery({
    queryKey: ['coupons-redeemed', open.map(c => c.campaignId).join(',')],
    queryFn: async () => {
      const states = await Promise.all(open.map(async c => [c.campaignId, (await getCouponStatus(c.campaignId, c.key)).redeemed] as const));
      return states.filter(([, done]) => done).map(([id]) => id);
    },
    refetchInterval: REFRESH_MS,
    enabled: open.length > 0,
  });
  useEffect(() => {
    redeemed.data?.forEach(id => markRedeemed(id));
  }, [redeemed.data]);
  return list;
}
