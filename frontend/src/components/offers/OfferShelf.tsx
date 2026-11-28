import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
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
 * escritorio, al pasar por la fila, flechas a los lados para pasar de
 * página; la de cada extremo no sale al llegar a él. Elegida sola, en rejilla.
 */
export default function OfferShelf({ lang, title, sub, onMore, grid, children }: Props) {
  const t = T[lang];
  const track = useRef<HTMLDivElement>(null);
  const [ends, setEnds] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    // 1px de margen: el desplazamiento puede quedarse en un decimal del final.
    setEnds({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [measure, grid]);

  const page = (direction: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' });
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
            <button type="button" className={`${styles.arrow} ${styles.arrowPrev}`} aria-label={t.story.ui.previous} onClick={() => page(-1)}>
              <Chevron d="M15 5l-7 7 7 7" />
            </button>
          )}
          <div ref={track} className={styles.track} onScroll={measure}>{children}</div>
          {!ends.end && (
            <button type="button" className={`${styles.arrow} ${styles.arrowNext}`} aria-label={t.story.ui.next} onClick={() => page(1)}>
              <Chevron d="M9 5l7 7-7 7" />
            </button>
          )}
        </>
      )}
    </section>
  );
}
