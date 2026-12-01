// Geometría de una fila en carrusel del catálogo de ofertas
// (components/offers/OfferShelf): la zona que ocupa cada flecha, qué tarjetas
// quedan debajo de una, dónde cabe el panel ampliado sin tapar ninguna y hasta
// dónde la lleva cada flecha. Las reglas:
// - Nada se abre encima de una flecha, así que siempre se puede llegar a ella
//   con el ratón.
// - Hay flecha hacia un lado mientras por ahí quede algo cortado, por poco que
//   sea: una tarjeta cortada sin flecha no se podría traer con el ratón.
// - Cada flecha mueve la fila una pieza: entra la siguiente y sale la
//   primera. La fila queda con una pieza entera justo después de la flecha
//   y nunca se pasa de sus extremos: el último clic deja la última tarjeta
//   entera, pegada al borde derecho, y sin flecha a ese lado.
// - Parada en su principio, la fila no ajusta su desplazamiento a las
//   tarjetas: así sigue en su primera tarjeta aunque cambien de orden.
// Sin React; solo `readTrack` y `trackItems` miran el DOM.

/** Un tramo horizontal: en la ventana o, donde se dice, en el contenido de la pista. */
export type Span = { left: number; right: number };

/** La pista de una fila en un momento: su caja en la ventana, su desplazamiento, sus piezas y lo que reserva a las flechas. */
export type TrackBox = Span & {
  scrollLeft: number;
  clientWidth: number;
  /** El desplazamiento con el que la fila llega a su final. */
  max: number;
  /** Las piezas de la fila (tarjetas, o número y tarjeta en el top 10), en coordenadas del contenido de la pista. */
  items: readonly Span[];
  /** Lo que ocupa una flecha dentro de la pista, desde cada borde (--arrow-zone en Catalog.module.css); 0 donde no hay flechas (pantallas táctiles). */
  zone: number;
  /** A qué distancia del borde queda la primera pieza tras pulsar una flecha (el scroll-padding de la pista): la zona de la flecha y 4 px. */
  lead: number;
};

// El desplazamiento puede quedarse en un decimal del extremo, y las cajas, en medio píxel.
const SLACK = 1;

/**
 * Hacia qué lados sigue la fila: los mismos en los que sale su flecha. Sigue
 * mientras alguna pieza quede cortada por ese borde, aunque sea por poco: sin
 * flecha, esa tarjeta se quedaría cortada y sin ampliarse. No cuenta el ancho
 * del contenido: el margen de la pista no trae nada nuevo.
 */
export function trackEnds(track: Pick<TrackBox, 'scrollLeft' | 'clientWidth' | 'items'>): { start: boolean; end: boolean } {
  const { scrollLeft: at, clientWidth: width, items } = track;
  return {
    start: !items.some(item => item.left < at - SLACK),
    end: !items.some(item => item.right > at + width + SLACK),
  };
}

/**
 * Si la pista ajusta su desplazamiento a las tarjetas (scroll-snap, en
 * pantallas táctiles): solo con un dedo encima o ya desplazada. Parada en su
 * principio, no: una pista ajustada a una tarjeta la sigue cuando cambia de
 * sitio (lo hacen Chromium y WebKit), y las tarjetas cambian de orden cuando
 * el dispositivo termina de comparar sus compras, así que la fila arrancaría
 * desplazada hasta donde hubiera ido a parar la que era la primera. Se
 * enciende al tocarla, antes de que empiece a moverse, para que también el
 * primer deslizamiento acabe en una tarjeta; desplazada se queda encendido,
 * y lo que pase entonces con un cambio de orden es cosa del navegador: a
 * quien ya la ha movido no se le devuelve al principio. El rebote de iOS más
 * allá del principio (desplazamiento negativo) cuenta como principio.
 */
export function trackSnaps(scrollLeft: number, held: boolean): boolean {
  return held || scrollLeft >= SLACK;
}

/** El tramo de la pista (en la ventana) libre de flechas: entero por el lado en que la fila ya no sigue. */
export function freeSpan(track: TrackBox): Span {
  const ends = trackEnds(track);
  return {
    left: track.left + (ends.start ? 0 : track.zone),
    right: track.right - (ends.end ? 0 : track.zone),
  };
}

/**
 * Si una tarjeta pisa la zona de una flecha (cortada por el borde, o entera
 * pero pegada a él). Su panel ampliado taparía la flecha, así que no se abre
 * al pasar el ratón: la tarjeta se sigue pudiendo pulsar.
 */
export function underArrow(card: Span, free: Span): boolean {
  return card.left < free.left - SLACK || card.right > free.right + SLACK;
}

/**
 * Dónde empieza (en la ventana) el panel ampliado de una tarjeta: centrado
 * en ella y, si no cabe, recolocado. Por orden de importancia: no se sale de
 * la ventana, tapa su tarjeta entera y no entra en la zona de una flecha
 * (`free`; sin fila en carrusel, null).
 */
export function popLeft(card: Span, width: number, viewport: Span, free: Span | null): number {
  const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(x, max));
  const centered = (card.left + card.right) / 2 - width / 2;
  const clear = free
    ? clamp(centered, Math.max(viewport.left, free.left), Math.min(viewport.right, free.right) - width)
    : centered;
  const covering = Math.max(Math.min(clear, card.left), card.right - width);
  return clamp(covering, viewport.left, viewport.right - width);
}

/**
 * Hasta dónde desplazar la fila al pulsar una flecha: una pieza cada vez.
 * La primera pieza de la fila es la primera que se ve entera por la
 * izquierda. Hacia delante esa sale y la siguiente pasa a ser la primera;
 * hacia atrás, entra la anterior. La que queda primera se coloca donde la
 * pista ajusta (`lead`: justo después de la flecha de la izquierda), siempre
 * entera, así que el número del top 10 nunca queda cortado al principio.
 *
 * La fila no se pasa de sus extremos. Hacia delante, si con la fila en su
 * final (`max`) la pieza que tocaba aún se ve entera, se va al final: la
 * última tarjeta acaba entera y pegada al borde derecho, y ningún clic sirve
 * solo para mover la fila unos píxeles. Hacia atrás, la primera de todas
 * vuelve al principio (0).
 */
export function stepTarget(
  direction: 1 | -1,
  track: Pick<TrackBox, 'scrollLeft' | 'max' | 'items' | 'lead'>,
): number {
  const { scrollLeft: at, max, items, lead } = track;
  /** El desplazamiento con el que una pieza queda la primera. */
  const startOf = (item: Span) => item.left - lead;
  const first = items.findIndex(item => item.left >= at - SLACK);
  if (direction === 1) {
    // Tras la primera (si ninguna se ve entera, cualquiera), la primera con la que la fila avanza.
    const next = items.slice(first + 1).find(item => startOf(item) > at + SLACK);
    return !next || next.left >= max - SLACK ? max : startOf(next);
  }
  const before = items[(first === -1 ? items.length : first) - 1];
  return before ? Math.max(0, startOf(before)) : 0;
}

/** La pista tal como está ahora. */
export function readTrack(el: HTMLElement): TrackBox {
  const box = el.getBoundingClientRect();
  const style = getComputedStyle(el);
  return {
    left: box.left,
    right: box.right,
    scrollLeft: el.scrollLeft,
    clientWidth: el.clientWidth,
    max: el.scrollWidth - el.clientWidth,
    items: trackItems(el),
    zone: parseFloat(style.getPropertyValue('--arrow-zone')) || 0,
    lead: parseFloat(style.scrollPaddingLeft) || 0,
  };
}

/** Las piezas de una pista, en coordenadas de su contenido. */
export function trackItems(el: HTMLElement): Span[] {
  const origin = el.getBoundingClientRect().left - el.scrollLeft;
  return Array.from(el.children, child => {
    const box = child.getBoundingClientRect();
    return { left: box.left - origin, right: box.right - origin };
  });
}
