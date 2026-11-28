import { useState } from 'react';
import { Outlet } from 'react-router';
import Header from './Header.tsx';
import { useTx } from './TxProvider.tsx';
import { HeaderNavContext } from './headerNav.ts';
import styles from './Layout.module.css';

/** Cabecera y aviso de transacción en curso, comunes a la demo y al alta. */
export default function Layout() {
  const { confirming } = useTx();
  // El hueco de navegación de la cabecera, donde la página pone sus pestañas.
  const [navSlot, setNavSlot] = useState<HTMLElement | null>(null);
  return (
    <HeaderNavContext value={navSlot}>
      <div className={styles.app}>
        <Header navRef={setNavSlot} />
        {confirming && (
          <div className={styles.confirming}>
            <span className="aegis-spinner" />
            {confirming}
          </div>
        )}
        <Outlet />
      </div>
    </HeaderNavContext>
  );
}
