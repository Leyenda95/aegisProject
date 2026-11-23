// El secreto del cliente: 32 bytes generados en este dispositivo la primera
// vez que hacen falta. De él salen la clave pública a la que quedan ligadas
// sus compras verificadas y las llaves de sus cupones. Nunca viaja al
// publicar una señal; solo lo ve quien genera la prueba al aplicar a una
// oferta o al reseñar (ver proofs.ts y la pestaña Privacidad).
//
// Perderlo es perder lo que permiten demostrar las compras ya publicadas:
// "Borrar mis datos" lo borra junto con los tickets.
const KEY = 'aegis-customer-v1';

// Si localStorage está bloqueado, el secreto vive aquí hasta recargar.
let inMemory: string | null = null;

const isSecret = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);

function newSecret(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
}

/** El secreto de este dispositivo, en hex. Se crea la primera vez. */
export function customerSecret(): string {
  try {
    const stored = localStorage.getItem(KEY);
    if (isSecret(stored)) return stored;
    const created = inMemory ?? newSecret();
    localStorage.setItem(KEY, created);
    return created;
  } catch {
    inMemory ??= newSecret();
    return inMemory;
  }
}

/** "Borrar mis datos": olvida el secreto. El siguiente uso crea otro, sin relación con el anterior. */
export function forgetCustomer(): void {
  inMemory = null;
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Sin localStorage no había nada guardado.
  }
}
