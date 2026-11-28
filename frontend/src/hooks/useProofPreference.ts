import { useState } from 'react';
import { loadLocalProofPreference, saveLocalProofPreference, useLocalProofServer } from '../localProofServer.ts';

/**
 * Dónde se generan las pruebas del cliente (ver ProofLocationPicker): en
 * Aegis o en su propio equipo, con lo que eligió guardado en el navegador.
 * Si eligió su equipo y su proof server no responde, `blocked`: los botones
 * que prueban salen bloqueados.
 */
export function useProofPreference() {
  const [local, setLocal] = useState(loadLocalProofPreference);
  const { status, recheck } = useLocalProofServer(local);

  function choose(next: boolean) {
    setLocal(next);
    saveLocalProofPreference(next);
  }

  return { local, choose, status, recheck, blocked: local && status !== 'up' };
}
