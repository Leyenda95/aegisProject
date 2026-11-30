import { useEffect } from 'react';

// Cuántas capas piden ahora mismo cada clase de bloqueo (la portada y la
// presentación, .landing-open; la ventana de publicar, .sheet-open; ver
// index.css), y cuántas en total, para el bloqueo táctil.
const locks = new Map<string, number>();
let touchLocks = 0;

/**
 * Si el dedo está sobre algo que se puede desplazar por sí mismo (la propia
 * capa, cuando su contenido no cabe): desde el elemento tocado hacia arriba,
 * sin contar la página.
 */
function insideScroller(target: EventTarget | null): boolean {
  for (let node = target instanceof Element ? target : null; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (/auto|scroll/.test(overflowY) && node.scrollHeight > node.clientHeight) return true;
    if (/auto|scroll/.test(overflowX) && node.scrollWidth > node.clientWidth) return true;
  }
  return false;
}

/**
 * En iOS (también Chrome, que es WebKit), overflow: hidden en html y body no
 * impide arrastrar la página de detrás: se cancela aquí el gesto, salvo que
 * caiga sobre algo desplazable de la capa (que con overscroll-behavior:
 * contain tampoco lo pasa a la página) o sea un pellizco para ampliar. Así
 * los desplazamientos por código (el tour) siguen funcionando.
 */
function blockTouchScroll(e: TouchEvent) {
  if (e.touches.length > 1 || insideScroller(e.target)) return;
  if (e.cancelable) e.preventDefault();
}

/**
 * Mientras el componente está montado, la página de debajo no se desplaza:
 * ni con la rueda o la barra (la clase de html, ver index.css) ni con el dedo
 * (blockTouchScroll). Se cuentan los bloqueos para que, al pasar de una capa
 * a otra, la barra no aparezca y desaparezca entre las dos.
 */
export function useLockPageScroll(className: 'landing-open' | 'sheet-open' = 'landing-open') {
  useEffect(() => {
    const root = document.documentElement;
    locks.set(className, (locks.get(className) ?? 0) + 1);
    root.classList.add(className);
    if (touchLocks++ === 0) document.addEventListener('touchmove', blockTouchScroll, { passive: false });
    return () => {
      const left = (locks.get(className) ?? 1) - 1;
      locks.set(className, left);
      if (left === 0) root.classList.remove(className);
      if (--touchLocks === 0) document.removeEventListener('touchmove', blockTouchScroll);
    };
  }, [className]);
}
