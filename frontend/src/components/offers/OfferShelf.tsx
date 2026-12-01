import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
import { readTrack, stepTarget, trackEnds, trackSnaps } from '../../shelfEdges.ts';
import styles from './Catalog.module.css';

type Props = {
  lang: Lang;
  title: string;
  /** Una nota corta junto al título. */
  sub?: string;
  /** «Ver más»: la fila sola, en rejilla. */
  onMore?: () => void;
  /** En rejilla (la fila elegida con su pastilla) en vez de en carrusel. */
  grid: boolean;
  /** Las tarjetas. */
  children: ReactNode;
};

const Chevron = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d={d} stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
);

/**
 * Una fila del catálogo: el título (con «Ver más» si hay más de tres) y las
 * tarjetas en un carrusel que se desliza con el dedo o el ratón. En
 * escritorio, al pasar por la fila, flechas a los lados que la mueven una
 * tarjeta cada vez; la de cada extremo no sale al llegar a él. Entre las dos
 * flechas caben siempre tarjetas enteras (cuatro con el catálogo a todo su
 * ancho, con las flechas medio fuera de la fila, en el margen; menos si es
 * más estrecho), así que una flecha solo tapa lo que asoma por su borde.
 * Ningún panel ampliado las tapa (ver shelfEdges.ts, CatalogPop y
 * Catalog.module.css). Elegida sola, en rejilla.
 *
 * Con el dedo, la fila acaba cada deslizamiento en una tarjeta (scroll-snap),
 * pero solo mientras se toca o ya desplazada: parada en su principio no
 * ajusta, y así sigue en su primera tarjeta cuando las tarjetas cambian de
 * orden (ver trackSnaps).
 */
export default function OfferShelf({ lang, title, sub, onMore, grid, children }: Props) {
  const t = T[lang];
  const track = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });
  // Si hay un dedo en la pista, y si ahora ajusta a las tarjetas.
  const held = useRef(false);
  const [snaps, setSnaps] = useState(false);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const next = trackEnds(readTrack(el));
    setEnds(prev => (prev.start === next.start && prev.end === next.end ? prev : next));
    setSnaps(trackSnaps(el.scrollLeft, held.current));
  }, []);

  // El dedo llega a la pista o la deja (touchend sigue llegando mientras el
  // navegador la desplaza; pointerup no: ahí se cancela).
  const hold = (on: boolean) => () => {
    held.current = on;
    measure();
  };

  // Se vuelve a medir al desplazarla (onScroll), si cambia de tamaño la pista
  // o alguna pieza (el número del top 10 crece al cargar la fuente) y si
  // entran o salen tarjetas: «Para ti» pierde la oferta a la que se acaba de
  // aplicar, y eso no cambia la caja de la pista.
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const sizes = new ResizeObserver(measure);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(el);
      for (const child of el.children) sizes.observe(child);
    };
    const content = new MutationObserver(() => {
      watch();
      measure();
    });
    content.observe(el, { childList: true });
    watch();
    measure();
    return () => {
      sizes.disconnect();
      content.disconnect();
    };
  }, [measure, grid]);

  // Cada flecha mueve la fila una tarjeta, sin pasarse de los extremos (ver stepTarget).
  const step = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left: stepTarget(direction, readTrack(el)), behavior: 'smooth' });
  };

  return (
    <section className={styles.shelf} aria-label={title}>
      <div className={styles.shelfHead}>
        <h3>{title}</h3>
        {sub && <span className={styles.shelfSub}>{sub}</span>}
        {onMore && (
          <button type="button" className={styles.more} onClick={onMore}>
            {t.offersHub.seeMore}
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
      </div>
      {grid ? <div className={styles.gridCards}>{children}</div> : (
        <>
          {!ends.start && (
            <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} aria-label={t.story.ui.previous} onClick={() => step(-1)}>
              <Chevron d="M15 5l-7 7 7 7" />
            </button>
          )}
          <div
            ref={track} className={styles.track} data-shelf-track data-snap={snaps || undefined}
            onScroll={measure} onTouchStart={hold(true)} onTouchEnd={hold(false)} onTouchCancel={hold(false)}
          >
            {children}
          </div>
          {!ends.end && (
            <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} aria-label={t.story.ui.next} onClick={() => step(1)}>
              <Chevron d="M9 5l7 7-7 7" />
            </button>
          )}
        </>
      )}
    </section>
  );
}
