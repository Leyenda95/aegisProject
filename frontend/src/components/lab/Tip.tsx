import { useCallback, useLayoutEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import styles from './Lab.module.css';

export type TipRow = { value: string; label: string; color?: string };
/** `text`: una explicación en frase, debajo del título (la «i» de qué es cada medida). */
export type TipContent = { title: string; rows: TipRow[]; text?: string };
type Shown = TipContent & { x: number; y: number };

/**
 * Cuadro de valores de una pieza (celda del mapa, del calendario, del mapa
 * de calor): sigue al puntero y también sale con el foco del teclado. Cada
 * elemento recibe `bind(contenido)` y la pieza pinta `<Tip />` una vez.
 */
export function useTip() {
  const [shown, setShown] = useState<Shown | null>(null);
  const hide = useCallback(() => setShown(null), []);
  const bind = (content: TipContent) => ({
    onPointerMove: (e: PointerEvent) => setShown({ ...content, x: e.clientX, y: e.clientY }),
    onPointerDown: (e: PointerEvent) => setShown({ ...content, x: e.clientX, y: e.clientY }),
    onPointerLeave: hide,
    onFocus: (e: FocusEvent<Element>) => {
      const r = e.currentTarget.getBoundingClientRect();
      setShown({ ...content, x: r.left + r.width / 2, y: r.top });
    },
    onBlur: hide,
  });
  return { shown, bind, hide };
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
