import { useEffect, useRef, useState } from 'react';
import { catalogActivity, chainApplications, type CatalogEvent, type CatalogSnapshot } from '../offerCatalog.ts';

const KEEP = 12;

export type ActivityItem = CatalogEvent & { id: number; at: number };

/**
 * La actividad del catálogo desde que se abre la página: lo que cambia entre
 * dos lecturas seguidas de las ofertas, las tiendas y los cupones canjeados
 * (se vuelven a leer cada 15 s, ver useCatalog). Cada evento lleva la hora a
 * la que se vio, sin bloque ni nota de reseña: no se señala una transacción
 * concreta. La primera lectura no da eventos.
 */
export function useCatalogActivity(snapshot: CatalogSnapshot | null): ActivityItem[] {
  const previous = useRef<CatalogSnapshot | null>(null);
  const nextId = useRef(0);
  const [items, setItems] = useState<ActivityItem[]>([]);
  // Lo que se compara, en texto: solo cuando cambia hay algo que contar.
  const signature = snapshot === null ? '' : JSON.stringify([
    snapshot.campaigns.map(c => [c.id, chainApplications(c)]),
    snapshot.stores.map(s => [s.publicKey, s.reviews]),
    snapshot.redeemed,
  ]);

  useEffect(() => {
    if (snapshot === null) return;
    const events = catalogActivity(previous.current, snapshot);
    previous.current = snapshot;
    if (events.length === 0) return;
    const at = Date.now();
    setItems(list => [
      ...events.map(e => ({ ...e, id: nextId.current++, at })),
      ...list,
    ].slice(0, KEEP));
    // Solo cuando cambia lo leído (signature).
  }, [signature]);

  return items;
}
