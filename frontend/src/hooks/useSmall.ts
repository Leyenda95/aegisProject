import { useSyncExternalStore } from 'react';

// El mismo corte que Lab.module.css.
const SMALL = '(max-width: 760px)';

const isSmall = () => typeof window !== 'undefined' && window.matchMedia(SMALL).matches;

const follow = (change: () => void) => {
  const query = window.matchMedia(SMALL);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
};

/** Si la pantalla es de móvil: las gráficas ajustan alto, barras y celdas. */
export const useSmall = () => useSyncExternalStore(follow, isSmall, () => false);

/** Un dedo en una pantalla de móvil: el cuadro de valores sale al levantarlo o al arrastrar, y se queda. */
export const isFinger = (e: { pointerType: string }) => e.pointerType === 'touch' && isSmall();

let from = { x: 0, y: 0 };

/** Apunta dónde se apoya el dedo. */
export const press = (e: { clientX: number; clientY: number }) => { from = { x: e.clientX, y: e.clientY }; };

/** Si el dedo va de lado; hacia arriba o abajo está desplazando la página. */
export const slides = (e: { clientX: number; clientY: number }) => Math.abs(e.clientX - from.x) > Math.abs(e.clientY - from.y);
