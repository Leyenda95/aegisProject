import { useEffect, useState } from 'react';

// Algo más que lo que dura la entrada de una gráfica (1,1 s, en el CSS).
const ENTER_MS = 1400;

/**
 * Si una gráfica está apareciendo por primera vez (`ready`: si ya hay algo que
 * pintar). La clase de entrada va solo mientras es true: así lo que cambia o se
 * monta después (otro periodo, otro sector, una señal en directo) no la repite.
 */
export function useEntrance(ready = true): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(() => setDone(true), ENTER_MS);
    return () => { clearTimeout(timer); setDone(false); };
  }, [ready]);
  return !done;
}
