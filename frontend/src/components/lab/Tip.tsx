import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { isFinger } from '../../hooks/useSmall.ts';
import styles from './Lab.module.css';

export type TipRow = { value: string; label: string; color?: string };
/** `text`: una explicación en frase, debajo del título (la «i» de qué es cada medida). */
export type TipContent = { title: string; rows: TipRow[]; text?: string };
/** `finger`: lo saca un dedo, así que el cuadro se aparta de él. */
type Shown = TipContent & { x: number; y: number; finger?: boolean };

// Lo que se aparta del dedo, en píxeles.
const FINGER = 36;

/**
 * Cuadro de valores de una pieza (celda del mapa, del calendario, del mapa
 * de calor): sigue al puntero y también sale con el foco del teclado. Cada
 * elemento recibe `bind(contenido)` y la pieza pinta `<Tip />` una vez. Con
 * el dedo en un móvil sale al tocar y se queda hasta el siguiente toque.
 */
export function useTip() {
  const [shown, setShown] = useState<Shown | null>(null);
  const hide = useCallback(() => setShown(null), []);
  // Tras un toque, el foco que llega después no mueve ni cierra el cuadro.
  const touched = useRef(false);
  const finger = shown?.finger === true;
  useEffect(() => {
    if (!finger) return;
    document.addEventListener('pointerdown', hide, true);
    return () => document.removeEventListener('pointerdown', hide, true);
  }, [finger, hide]);
  const bind = (content: TipContent) => ({
    onPointerMove: (e: PointerEvent) => { if (!isFinger(e)) setShown({ ...content, x: e.clientX, y: e.clientY }); },
    onPointerDown: (e: PointerEvent) => {
      touched.current = isFinger(e);
      // Puede ser el principio de un desplazamiento: se espera a que levante el dedo.
      if (!touched.current) setShown({ ...content, x: e.clientX, y: e.clientY });
    },
    onPointerUp: (e: PointerEvent) => { if (isFinger(e)) setShown({ ...content, x: e.clientX, y: e.clientY, finger: true }); },
    onPointerCancel: hide,
    onPointerLeave: (e: PointerEvent) => { if (!isFinger(e)) hide(); },
    onFocus: (e: FocusEvent<Element>) => {
      if (touched.current) return;
      const r = e.currentTarget.getBoundingClientRect();
      setShown({ ...content, x: r.left + r.width / 2, y: r.top });
    },
    onBlur: () => { if (!touched.current) hide(); },
  });
  /** Enseña el cuadro en un punto de la pantalla (gráficas, que buscan ellas el dato más cercano). */
  const show = useCallback((content: TipContent, x: number, y: number, finger = false) => setShown({ ...content, x, y, finger }), []);
  return { shown, bind, show, hide };
}

export function Tip({ shown }: { shown: Shown | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    if (!shown || !box.current) { setPos(null); return; }
    const w = box.current.offsetWidth;
    const h = box.current.offsetHeight;
    let left = shown.x + 14;
    let top = shown.y - h - 12;
    if (left + w > window.innerWidth - 8) left = shown.x - w - 14;
    if (left < 8) left = 8;
    if (top < 8) top = shown.y + 18;
    if (shown.finger) {
      const right = window.innerWidth - w - 8;
      left = Math.max(8, Math.min(right, shown.x - w / 2));
      top = shown.y - h - FINGER;
      // Sin sitio encima del dedo, a un lado; y si tampoco, debajo.
      if (top < 8) {
        const side = shown.x + FINGER <= right ? shown.x + FINGER : shown.x - w - FINGER;
        if (side >= 8) { left = side; top = 8; } else top = shown.y + FINGER;
      }
    }
    setPos({ left, top });
  }, [shown]);
  if (!shown) return null;
  return (
    <div ref={box} role="tooltip" className={styles.tip} style={pos ?? { left: -9999, top: -9999 }}>
      <div className={styles.tipTitle}>{shown.title}</div>
      {shown.text && <p className={styles.tipText}>{shown.text}</p>}
      {shown.rows.map(r => (
        <div key={r.label + r.value} className={styles.tipRow}>
          {r.color && <span className={styles.tipKey} style={{ background: r.color }} />}
          <strong>{r.value}</strong>
          <span>{r.label}</span>
        </div>
      ))}
    </div>
  );
}
