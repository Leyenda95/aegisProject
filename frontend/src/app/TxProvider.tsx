import { createContext, useContext, useState, type ReactNode } from 'react';

/** Una solicitud a una oferta en curso: a cuál y por qué paso va. */
export type Applying = { campaignId: string; step: 'proving' | 'confirming' };

/** La última solicitud a una oferta que falló, con el motivo. */
export type ApplyFailure = { campaignId: string; message: string };

type Tx = {
  /**
   * Aviso mientras se espera la confirmación on-chain de una transacción ya
   * enviada. Mientras hay uno, no se lanza otra: el backend probaría contra un
   * estado que el indexer todavía no ha puesto al día (ver pollUntil en lace.ts).
   */
  confirming: string | null;
  setConfirming: (message: string | null) => void;
  /**
   * La solicitud a una oferta en curso (ver useApplyOffer). Es una para toda
   * la página: la ficha del catálogo y la pestaña Ofertas del móvil de la
   * demo la ven igual, así que no se puede pedir dos veces el mismo cupón.
   */
  applying: Applying | null;
  setApplying: (applying: Applying | null) => void;
  applyFailed: ApplyFailure | null;
  setApplyFailed: (failed: ApplyFailure | null) => void;
};

const TxContext = createContext<Tx | null>(null);

/**
 * Las transacciones en curso, compartidas por toda la página: así una que se
 * lanza en la tienda bloquea también el móvil, y no se pierde al cambiar de
 * vista ni de página.
 */
export function TxProvider({ children }: { children: ReactNode }) {
  const [confirming, setConfirming] = useState<string | null>(null);
  const [applying, setApplying] = useState<Applying | null>(null);
  const [applyFailed, setApplyFailed] = useState<ApplyFailure | null>(null);
  return (
    <TxContext value={{ confirming, setConfirming, applying, setApplying, applyFailed, setApplyFailed }}>
      {children}
    </TxContext>
  );
}

export function useTx(): Tx {
  const value = useContext(TxContext);
  if (!value) throw new Error('useTx necesita TxProvider');
  return value;
}
