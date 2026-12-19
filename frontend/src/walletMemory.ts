// La última wallet conectada, por su rdns (la clave de window.midnight no
// sirve: Lace estrena una en cada carga). Mientras la reconexión automática
// espera respuesta se guarda "rdns|momento", y "rdns|momento|2" en su segunda
// oportunidad: si la página se recarga a medias, la siguiente carga lo sabe.
const SAVED_KEY = 'aegis.wallet';
// Recargar antes de esto es una recarga doble, no alguien cerrando la ventana de la wallet.
const QUICK_RELOAD_MS = 2000;

export function loadWallet(): string | null {
  try { return localStorage.getItem(SAVED_KEY); } catch { return null; }
}

export function saveWallet(value: string | null): void {
  try {
    if (value) localStorage.setItem(SAVED_KEY, value);
    else localStorage.removeItem(SAVED_KEY);
  } catch { /* sin almacenamiento: solo se pierde la reconexión al recargar */ }
}

/**
 * ¿Se reconecta sola al cargar? Sí con una wallet que conectó bien. Si la
 * carga anterior se quedó sin respuesta, solo si fue una recarga rápida, y
 * una vez: así nunca hay bucle. `pageStart`: cuándo empezó esta carga.
 */
export function planReconnect(saved: string | null, pageStart: number): { rdns: string; asking: (now: number) => string } | null {
  if (!saved) return null;
  const [rdns, askedAt, second] = saved.split('|');
  if (!askedAt) return { rdns, asking: now => `${rdns}|${now}` };
  if (second || pageStart - Number(askedAt) > QUICK_RELOAD_MS) return null;
  return { rdns, asking: now => `${rdns}|${now}|2` };
}
