import { createContext, useContext } from 'react';

/**
 * Hueco de la cabecera, entre el logo y los controles, para la navegación de
 * la página: la demo pinta ahí sus pestañas con un portal (ver DemoTabs). En
 * las rutas que no ponen nada (/setup) queda vacío y no ocupa sitio.
 */
export const HeaderNavContext = createContext<HTMLElement | null>(null);

export function useHeaderNav(): HTMLElement | null {
  return useContext(HeaderNavContext);
}
