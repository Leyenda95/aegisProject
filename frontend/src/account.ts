import { deviceList } from './deviceList.ts';

// La cuenta simulada del cliente: de momento solo su edad, que escribe él en
// la pestaña Privacidad. Se guarda solo en este dispositivo, como los tickets
// y los cupones; de ella solo sale el tramo (ageBand en contract/signal.ts)
// cuando el cliente decide compartirlo. "Borrar mis datos" la borra.
//
// Una lista de un elemento para reutilizar deviceList: vacía, sin edad.
const store = deviceList<number>('aegis-account-age-v1');

export const MIN_AGE = 18;
export const MAX_AGE = 120;

/** La edad que se puede guardar a partir de lo escrito, o null si no vale (vacío, menor de 18, no entero...). */
export function parseAge(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{1,3}$/.test(trimmed)) return null;
  const age = Number(trimmed);
  return age >= MIN_AGE && age <= MAX_AGE ? age : null;
}

/** Lo guardado, si es una edad válida. */
function validAge(items: readonly number[]): number | null {
  const age = items[0];
  return typeof age === 'number' && Number.isInteger(age) && age >= MIN_AGE && age <= MAX_AGE ? age : null;
}

export function setAge(age: number | null): void {
  store.write(age === null ? [] : [age]);
}

/** "Borrar mis datos": olvida la edad. */
export function forgetAge(): void {
  store.write([]);
}

/** La edad guardada en este dispositivo, o null; se actualiza sola. */
export function useAge(): number | null {
  return validAge(store.use());
}
