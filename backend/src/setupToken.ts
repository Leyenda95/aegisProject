/**
 * Token de configuración: protege las rutas que solo debe usar quien monta
 * la demo desde /setup: GET /build-tx/deploy, POST /contract-address,
 * POST /register-store, POST /register-stores, POST /build-tx/seed, POST
 * /build-tx/setup-data y POST /campaigns con las tiendas de la c a la q (ver api.ts).
 *
 * El token llega en la cabecera `Authorization: Bearer <token>` y se compara
 * con SETUP_TOKEN. Sin SETUP_TOKEN configurado esas rutas quedan deshabilitadas.
 * El token nunca se registra ni se devuelve en un error.
 */
import { createHash, timingSafeEqual } from 'node:crypto';

export type SetupAccess = 'disabled' | 'denied' | 'ok';

const digest = (value: string) => createHash('sha256').update(value, 'utf8').digest();

/**
 * Decide si la petición puede usar una ruta de configuración. Compara los
 * hashes con timingSafeEqual: así la comparación tarda lo mismo sea cual sea
 * el token recibido, también si su longitud es distinta.
 */
export function checkSetupToken(configured: string | undefined, authorization: string | undefined): SetupAccess {
  if (!configured) return 'disabled';
  const match = /^Bearer (.+)$/.exec(authorization ?? '');
  const presented = match?.[1] ?? '';
  return timingSafeEqual(digest(presented), digest(configured)) ? 'ok' : 'denied';
}
