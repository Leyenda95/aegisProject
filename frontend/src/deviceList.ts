import { useSyncExternalStore } from 'react';

/**
 * Una lista guardada solo en este dispositivo (localStorage): los tickets del
 * cliente y sus cupones. Sobrevive a las recargas, nunca sale del navegador y
 * otra pestaña abierta (la app en /app, p. ej.) se entera al momento.
 */
export type DeviceList<T> = {
  /** Lo guardado ahora. Devuelve el mismo array mientras no cambie. */
  read: () => T[];
  write: (items: T[]) => void;
  /** Lo guardado, como estado de React: se actualiza solo. */
  use: () => T[];
};

/** Lo que hay en el texto guardado: una lista, o nada si falta o está corrupto. */
function parseList<T>(raw: string | null): T[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed as T[] : [];
  } catch {
    return [];
  }
}

export function deviceList<T>(key: string): DeviceList<T> {
  const event = `device-list:${key}`;
  // Lo último leído, para devolver siempre el mismo array mientras no cambie
  // (useSyncExternalStore lo exige). Si localStorage está bloqueado, la lista
  // vive solo aquí, en memoria, hasta recargar.
  let cache: { raw: string | null; items: T[] } = { raw: null, items: [] };

  function read(): T[] {
    let raw: string | null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return cache.items;
    }
    if (raw !== cache.raw) cache = { raw, items: parseList<T>(raw) };
    return cache.items;
  }

  function write(items: T[]): void {
    const raw = JSON.stringify(items);
    try {
      localStorage.setItem(key, raw);
      cache = { raw, items };
    } catch {
      cache = { raw: null, items };
    }
    window.dispatchEvent(new Event(event));
  }

  function subscribe(onChange: () => void): () => void {
    const onStorage = (e: StorageEvent) => { if (e.key === key) onChange(); };
    window.addEventListener(event, onChange);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(event, onChange);
      window.removeEventListener('storage', onStorage);
    };
  }

  return { read, write, use: () => useSyncExternalStore(subscribe, read) };
}
