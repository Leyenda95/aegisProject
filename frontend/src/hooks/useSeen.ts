import { useEffect, useRef, type RefObject } from 'react';
import { useSmall } from './useSmall.ts';

/** Si una caja está a la vista o a punto. En un móvil las gráficas van una debajo de otra, y mover solo las que se ven deja el paso fluido; en pantallas grandes, siempre true. */
export function useSeen(box: RefObject<HTMLElement | null>) {
  const seen = useRef(true);
  const small = useSmall();
  useEffect(() => {
    if (!small || !box.current) return;
    const observer = new IntersectionObserver(entries => { seen.current = entries[entries.length - 1].isIntersecting; }, { rootMargin: '120px 0px' });
    observer.observe(box.current);
    return () => { observer.disconnect(); seen.current = true; };
  }, [small, box]);
  return seen;
}
