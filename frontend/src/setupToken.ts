// Token de configuración del backend (SETUP_TOKEN), que exigen las rutas de
// /setup (desplegar, guardar la dirección, dar de alta las tiendas y cargar
// los datos de demo). Quien monta la demo abre /setup#token=<token>: lo que va
// tras el # nunca sale del navegador (ni a Vercel ni a sus logs), y la página
// lo guarda en memoria y lo quita de la barra de direcciones.

/** Lee el token de un fragmento de URL como `#token=abc`. */
export function setupTokenFromHash(hash: string): string | null {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('token');
  return token ? token : null;
}

/** Cabecera con la que el backend espera el token. */
export function setupAuthHeader(token: string | null): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}
