import {
  useCallback, useEffect, useLayoutEffect, useRef, useState,
  type FocusEvent, type MouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type WheelEvent as ReactWheelEvent,
} from 'react';
import { createPortal } from 'react-dom';
import type { CardPlace } from '../../offerShelves.ts';
import { freeSpan, popLeft, readTrack, underArrow } from '../../shelfEdges.ts';
import styles from './Catalog.module.css';

// El panel que se despliega al pasar el ratón por una tarjeta del catálogo.
// Para que el momento de ampliarse sea fluido:
// - El panel flota en una capa aparte (un portal en <body>, posicionado sobre
//   la tarjeta): la fila no se mueve ni cambia de tamaño.
// - Solo se animan transform y opacity. El panel nace ya a su tamaño final y
//   arranca encogido justo encima de la tarjeta (translate + scale con el
//   origen arriba a la izquierda), así que en el primer fotograma es la misma
//   tarjeta; la imagen va en unidades del ancho (cqw) y escala entera.
// - En los extremos de la ventana el panel se recoloca para no salirse, y la
//   traslación inicial lo tiene en cuenta: crece desde donde está la tarjeta.
// - Nunca tapa una flecha de su fila (shelfEdges.ts): se recoloca para no
//   entrar en su zona, y la tarjeta que queda debajo de una flecha no se
//   amplía con el ratón. Así siempre se puede llegar a la flecha.
// - El fondo y la sombra (una capa propia) y el cuerpo (con un ligero
//   desplazamiento) aparecen a la vez que el escalado, con la misma curva.
// - La entrada empieza en cuanto el ratón entra en la tarjeta, sin esperas; la
//   salida hace el camino inverso desde donde esté (también a medio entrar) y,
//   al acabar, la tarjeta vuelve a verse exactamente donde el panel la deja.
// - Pasar a la vecina no parpadea: el panel que sale y el que entra conviven
//   un momento, cada uno con su animación, y la tarjeta tapada sigue
//   recibiendo el ratón.
// - Ningún panel se queda colgado: mientras hay uno abierto, si el ratón se
//   mueve fuera de él y de su tarjeta, se cierra.
// - Desplazar una fila con la rueda o el panel táctil no se pelea con los
//   paneles: mientras la fila se mueve bajo un ratón quieto no se abre
//   ninguno (taparía la fila y se tragaría el gesto), y el gesto en
//   horizontal sobre un panel abierto lo quita de en medio.

const EASE = 'cubic-bezier(.2,.8,.2,1)';
const ENTER_MS = 280;
const EXIT_MS = 260;
// Al enfocar con el teclado la fila se desplaza para enseñar la tarjeta: ese
// scroll, si llega justo después de abrir, recoloca el panel en vez de cerrarlo.
const FOCUS_GRACE_MS = 200;
// Lo que ocupa la barra de arriba: el panel no sube por encima.
const TOP_LIMIT = 64;
const EDGE = 16;
// Cuánto más ancho que su tarjeta es el panel: lo justo para que se note.
const SCALE = 1.25;

const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Si un nodo está dentro de algún panel abierto. */
function inPop(node: EventTarget | null): boolean {
  const el = node instanceof Element ? node : node instanceof Node ? node.parentElement : null;
  return !!el?.closest('[data-catalog-pop]');
}

/** La pista de la fila en carrusel de una tarjeta; en rejilla o en la ficha, ninguna. */
const trackOf = (anchor: HTMLElement) => anchor.closest<HTMLElement>('[data-shelf-track]');

export type PopTarget = { offerId: string; place: CardPlace };
type Entry = PopTarget & { key: number; anchor: HTMLElement; animate: boolean; closing: boolean };

/**
 * El estado de los paneles: como mucho uno abierto y, durante un momento, el
 * anterior saliendo. `cardHandlers` va en cada tarjeta.
 */
export function useCatalogPop() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const seq = useRef(0);
  // La tarjeta con el panel abierto (no el que sale), al momento: el estado
  // tarda un render y el ratón puede salir antes.
  const current = useRef<HTMLElement | null>(null);
  // El último abierto con el foco, para recolocarlo si la fila se desplaza al enfocar.
  const focused = useRef<{ anchor: HTMLElement; target: PopTarget; at: number } | null>(null);

  /** Cierra los abiertos: con su salida o, si `instant`, de golpe (al hacer scroll en una fila, al abrir la ficha). */
  const close = useCallback((instant = false) => {
    current.current = null;
    focused.current = null;
    setEntries(list => (instant ? [] : list.map(e => (e.closing ? e : { ...e, closing: true }))));
  }, []);
  /** Abre el de una tarjeta; el que hubiera abierto sale a la vez. */
  const open = useCallback((anchor: HTMLElement, target: PopTarget, animate: boolean) => {
    if (!anchor.isConnected) return;
    current.current = anchor;
    setEntries(list => [...list.map(e => (e.closing ? e : { ...e, closing: true })), { ...target, key: ++seq.current, anchor, animate, closing: false }]);
  }, []);
  const removed = useCallback((key: number) => setEntries(list => list.filter(e => e.key !== key)), []);

  // Cuando una fila se desplaza (la rueda, el panel táctil, sus flechas), el
  // contenido cambia bajo un ratón quieto y el navegador avisa a la tarjeta
  // que queda debajo como si el ratón acabara de entrar; lo mismo al cerrar
  // un panel con Escape. Abrir ahí taparía la fila a medio gesto, o reabriría
  // lo recién cerrado: desde entonces no se abre nada hasta que el ratón se
  // mueve de verdad (ese aviso no trae pointermove).
  const waitMove = useRef(false);
  useEffect(() => {
    const onRowScroll = (e: Event) => {
      if (e.target instanceof Element && e.target.matches('[data-shelf-track]')) waitMove.current = true;
    };
    window.addEventListener('scroll', onRowScroll, { capture: true, passive: true });
    return () => window.removeEventListener('scroll', onRowScroll, { capture: true });
  }, []);

  // Con un panel abierto: Escape lo cierra; el scroll de la página, con su
  // salida (el panel va en coordenadas de la página y sigue en su sitio); el
  // de una fila o un cambio de tamaño, de golpe, porque la tarjeta se ha movido
  // (salvo justo después de enfocarla: entonces se recoloca). Y si el ratón se
  // mueve fuera del panel y de su tarjeta, se cierra: ninguno se queda colgado.
  const any = entries.length > 0;
  useEffect(() => {
    if (!any) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      waitMove.current = true;
      close();
    };
    const onScroll = (e: Event) => {
      if (inPop(e.target)) return;
      const f = focused.current;
      if (f && e.target !== document && performance.now() - f.at < FOCUS_GRACE_MS && f.anchor === current.current) {
        close(true);
        open(f.anchor, f.target, false);
        focused.current = f;
        return;
      }
      close(e.target !== document);
    };
    const onResize = () => close(true);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || !current.current || inPop(e.target)) return;
      if (e.target instanceof Node && current.current.contains(e.target)) return;
      close();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
    };
  }, [any, close, open]);

  /** Con el ratón en una tarjeta: abre su panel, salvo bajo una flecha. */
  const hover = (anchor: HTMLElement, target: PopTarget) => {
    if (current.current === anchor) return;
    // Bajo una flecha de su fila no se amplía: el panel la taparía y no se
    // podría llegar a ella (ver shelfEdges.ts). Pulsarla sigue abriendo su ficha.
    const track = trackOf(anchor);
    if (track && underArrow(anchor.getBoundingClientRect(), freeSpan(readTrack(track)))) return;
    open(anchor, target, true);
  };

  const cardHandlers = (target: PopTarget) => ({
    onPointerEnter: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType !== 'mouse' || !canHover() || waitMove.current) return;
      hover(e.currentTarget, target);
    },
    onPointerMove: (e: ReactPointerEvent<HTMLElement>) => {
      if (!waitMove.current || e.pointerType !== 'mouse' || !canHover()) return;
      waitMove.current = false;
      hover(e.currentTarget, target);
    },
    onPointerLeave: (e: ReactPointerEvent<HTMLElement>) => {
      if (inPop(e.relatedTarget)) return;
      if (current.current === e.currentTarget) close();
    },
    onFocus: (e: FocusEvent<HTMLElement>) => {
      const anchor = e.currentTarget;
      if (!canHover() || !anchor.matches(':focus-visible') || current.current === anchor) return;
      open(anchor, target, false);
      focused.current = { anchor, target, at: performance.now() };
    },
    onBlur: (e: FocusEvent<HTMLElement>) => {
      if (!inPop(e.relatedTarget)) close();
    },
  });

  /** Al salir el ratón del panel: se cierra, salvo que vuelva a su tarjeta. */
  const popLeave = (entry: Entry) => (e: MouseEvent<HTMLElement>) => {
    const to = e.relatedTarget;
    if (to instanceof Node && entry.anchor.contains(to)) return;
    if (current.current === entry.anchor) close();
  };

  /**
   * La rueda en horizontal (o el gesto del panel táctil) sobre el panel es
   * para la fila de su tarjeta: el panel flota fuera de ella y se tragaría el
   * gesto, así que se quita de en medio y lo que sigue ya desplaza la fila.
   */
  const popWheel = (entry: Entry) => (e: ReactWheelEvent<HTMLElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY) || !trackOf(entry.anchor)) return;
    waitMove.current = true;
    close(true);
  };

  return { entries, cardHandlers, close, removed, popLeave, popWheel };
}

type FrameProps = {
  entry: Entry;
  onRemoved: (key: number) => void;
  onMouseLeave: (e: MouseEvent<HTMLElement>) => void;
  onWheel: (e: ReactWheelEvent<HTMLElement>) => void;
  face: ReactNode;
  children: ReactNode;
};

/** Un panel: la imagen ampliada arriba y el cuerpo debajo, con su entrada y su salida. */
export function PopFrame({ entry, onRemoved, onMouseLeave, onWheel, face, children }: FrameProps) {
  const ref = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLSpanElement>(null);
  const body = useRef<HTMLDivElement>(null);
  // La transformación que lo deja encima de la tarjeta.
  const from = useRef('none');

  useLayoutEffect(() => {
    const el = ref.current;
    const anchor = entry.anchor;
    if (!el) return;
    const r = anchor.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const width = Math.min(r.width * SCALE, vw - 2 * EDGE);
    const scale = width / r.width;
    const track = trackOf(anchor);
    const left = popLeft(r, width, { left: EDGE, right: vw - EDGE }, track && freeSpan(readTrack(track)));
    const top = Math.max(TOP_LIMIT, r.top - (r.height * scale - r.height) / 2);
    el.style.width = `${width}px`;
    el.style.left = `${left + window.scrollX}px`;
    el.style.top = `${top + window.scrollY}px`;
    from.current = `translate(${r.left - left}px, ${r.top - top}px) scale(${1 / scale})`;

    // La tarjeta tapada se oculta (sin dejar de recibir el ratón) mientras haya un panel suyo.
    anchor.dataset.popped = String(Number(anchor.dataset.popped ?? 0) + 1);

    if (entry.animate) {
      const timing = { duration: ENTER_MS, easing: EASE };
      el.animate([{ transform: from.current }, { transform: 'none' }], timing);
      shade.current?.animate([{ opacity: 0 }, { opacity: 1 }], timing);
      body.current?.animate([{ opacity: 0, transform: 'translateY(-8px)' }, { opacity: 1, transform: 'none' }], timing);
    }
    return () => {
      const n = Number(anchor.dataset.popped ?? 1) - 1;
      if (n > 0) anchor.dataset.popped = String(n);
      else delete anchor.dataset.popped;
    };
  }, [entry.anchor, entry.animate]);

  useEffect(() => {
    if (!entry.closing) return;
    const el = ref.current;
    if (!el || !entry.animate) { onRemoved(entry.key); return; }
    el.style.pointerEvents = 'none';
    // Desde donde esté ahora (quizá a medio entrar), sin saltos.
    const parts = [el, shade.current, body.current].filter((x): x is HTMLElement => !!x);
    const now = parts.map(p => getComputedStyle(p));
    const start = { el: now[0].transform, shade: now[1]?.opacity ?? '1', body: now[2]?.opacity ?? '1', bodyT: now[2]?.transform ?? 'none' };
    for (const p of parts) p.getAnimations().forEach(a => a.cancel());
    const timing = { duration: EXIT_MS, easing: EASE, fill: 'forwards' as const };
    const exit = el.animate([{ transform: start.el }, { transform: from.current }], timing);
    shade.current?.animate([{ opacity: start.shade }, { opacity: 0 }], timing);
    body.current?.animate([{ opacity: start.body, transform: start.bodyT }, { opacity: 0, transform: 'translateY(-8px)' }], { ...timing, duration: EXIT_MS * 0.7 });
    let done = false;
    exit.finished.then(() => { if (!done) onRemoved(entry.key); }, () => {});
    return () => { done = true; };
  }, [entry.closing, entry.animate, entry.key, onRemoved]);

  return createPortal(
    <div ref={ref} className={styles.pop} data-catalog-pop="" onMouseLeave={onMouseLeave} onWheel={onWheel}>
      <span ref={shade} className={styles.popShade} aria-hidden="true" />
      {face}
      <div ref={body} className={styles.popBody}>{children}</div>
    </div>,
    document.body,
  );
}
