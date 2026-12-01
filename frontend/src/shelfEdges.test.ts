import { describe, expect, it } from 'vitest';
import { freeSpan, popLeft, stepTarget, trackEnds, trackSnaps, underArrow, type Span, type TrackBox } from './shelfEdges.ts';

// La fila del escritorio, con el catálogo a todo su ancho (Catalog.module.css):
// pista de 1200 px que empieza en x = 40, tarjetas de 281 con 12 de hueco y 4
// de margen, y las flechas en el margen de la página: de cada una solo entran
// 16 px en la pista, y la primera tarjeta queda 4 después (20). Entre las dos
// flechas caben justo cuatro tarjetas enteras.
const cardsOf = (width: number) => (count: number): Span[] => Array.from({ length: count }, (_, i) => ({ left: 4 + i * (width + 12), right: 4 + i * (width + 12) + width }));
const cards = cardsOf(281);
const widthOf = (items: readonly Span[]) => items[items.length - 1].right + 4;
const track = (scrollLeft: number, items: readonly Span[], clientWidth = 1200): TrackBox => ({
  left: 40, right: 40 + clientWidth, scrollLeft, clientWidth, max: Math.max(0, widthOf(items) - clientWidth), items, zone: 16, lead: 20,
});
// La fila con menos sitio (una ventana más estrecha, el tour): tarjetas de 284
// y las flechas dentro de la pista, encima de lo que asoma (56 px cada una).
const wideCards = cardsOf(284);
const inner = (scrollLeft: number, items: readonly Span[], clientWidth = 1060): TrackBox => ({
  ...track(scrollLeft, items, clientWidth), zone: 56, lead: 60,
});
/** Una pieza, de coordenadas del contenido a la ventana. */
const onScreen = (item: Span, box: TrackBox): Span => ({ left: item.left + box.left - box.scrollLeft, right: item.right + box.left - box.scrollLeft });
/** Las piezas que se ven enteras y libres de flechas (las que se amplían), por su puesto en la fila desde 1. */
const clearOnes = (box: TrackBox): number[] => {
  const free = freeSpan(box);
  return box.items
    .map((item, i) => ({ n: i + 1, span: onScreen(item, box) }))
    .filter(({ span }) => span.right > box.left && span.left < box.right && !underArrow(span, free))
    .map(({ n }) => n);
};
/** Pulsa una flecha: la fila, donde queda. */
const press = (direction: 1 | -1, box: TrackBox): TrackBox => ({ ...box, scrollLeft: stepTarget(direction, box) });
/** Pulsa la flecha hasta que deja de salir: por dónde pasa la fila y qué piezas quedan libres cada vez. */
const walk = (direction: 1 | -1, from: TrackBox) => {
  const stops: number[] = [];
  const clear: number[][] = [];
  for (let box = from; !trackEnds(box)[direction === 1 ? 'end' : 'start'];) {
    box = press(direction, box);
    stops.push(box.scrollLeft);
    clear.push(clearOnes(box));
  }
  return { stops, clear };
};

describe('hacia dónde sigue la fila (trackEnds)', () => {
  it('al principio no sigue hacia atrás y, si no cabe, sí hacia delante', () => {
    expect(trackEnds(track(0, cards(9)))).toEqual({ start: true, end: false });
  });

  it('en medio sigue hacia los dos lados y al final solo hacia atrás', () => {
    const items = cards(9);
    expect(trackEnds(track(1156, items))).toEqual({ start: false, end: false });
    expect(trackEnds(track(widthOf(items) - 1200, items))).toEqual({ start: false, end: true });
  });

  it('un decimal de menos en el extremo cuenta como extremo', () => {
    const items = cards(9);
    expect(trackEnds(track(0.6, items)).start).toBe(true);
    expect(trackEnds(track(widthOf(items) - 1200 - 0.6, items)).end).toBe(true);
  });

  it('cuatro tarjetas caben enteras, sin flechas; una quinta saca la de la derecha', () => {
    expect(cards(4)[3].right).toBeLessThanOrEqual(1200);
    expect(trackEnds(track(0, cards(4)))).toEqual({ start: true, end: true });
    expect(trackEnds(track(0, cards(5)))).toEqual({ start: true, end: false });
  });

  it('una tarjeta cortada, por poco que sea, saca su flecha: sin ella no habría cómo traerla', () => {
    // Cuatro tarjetas en 1150 px: a la 4.ª le faltan 14.
    expect(trackEnds(track(0, cards(4), 1150))).toEqual({ start: true, end: false });
    // Con la fila al final, es a la 1.ª a la que le faltan 14, por la izquierda.
    expect(trackEnds(track(18, cards(4), 1150))).toEqual({ start: false, end: true });
  });

  it('el margen de la pista no cuenta: no trae nada nuevo', () => {
    const items = cards(9);
    expect(trackEnds(track(3, items)).start).toBe(true);
    expect(trackEnds(track(widthOf(items) - 1200 - 3, items)).end).toBe(true);
  });

  it('si todo cabe, no sigue hacia ningún lado', () => {
    expect(trackEnds(track(0, cards(2)))).toEqual({ start: true, end: true });
  });
});

describe('cuándo ajusta la fila a las tarjetas (trackSnaps)', () => {
  it('parada en su principio y sin tocar, no: al cambiar de orden las tarjetas, la fila no sigue a ninguna', () => {
    expect(trackSnaps(0, false)).toBe(false);
  });

  it('con un dedo encima sí, también en su principio: el primer deslizamiento ya acaba en una tarjeta', () => {
    expect(trackSnaps(0, true)).toBe(true);
    expect(trackSnaps(220, true)).toBe(true);
  });

  it('ya desplazada sigue ajustando al soltarla', () => {
    expect(trackSnaps(220, false)).toBe(true);
    expect(trackSnaps(1, false)).toBe(true);
  });

  it('un decimal de desplazamiento y el rebote más allá del principio cuentan como principio', () => {
    expect(trackSnaps(0.6, false)).toBe(false);
    expect(trackSnaps(-24, false)).toBe(false);
  });
});

describe('el tramo libre de flechas (freeSpan)', () => {
  it('solo reserva sitio donde sale una flecha', () => {
    const items = cards(9);
    expect(freeSpan(track(0, items))).toEqual({ left: 40, right: 1224 });
    expect(freeSpan(track(1156, items))).toEqual({ left: 56, right: 1224 });
    expect(freeSpan(track(widthOf(items) - 1200, items))).toEqual({ left: 56, right: 1240 });
    expect(freeSpan(track(0, cards(2)))).toEqual({ left: 40, right: 1240 });
  });

  it('sin flechas (pantalla táctil) la pista entera queda libre', () => {
    expect(freeSpan({ ...track(1156, cards(9)), zone: 0 })).toEqual({ left: 40, right: 1240 });
  });
});

describe('la tarjeta bajo una flecha (underArrow)', () => {
  const items = cards(9);

  it('al principio las cuatro que se ven enteras quedan libres; solo la que asoma, no', () => {
    const box = track(0, items);
    const free = freeSpan(box);
    expect(items.slice(0, 5).map(item => underArrow(onScreen(item, box), free))).toEqual([false, false, false, false, true]);
  });

  it('con la fila en medio, cuatro libres entre las dos flechas', () => {
    const box = track(1156, items);
    const free = freeSpan(box);
    // De la 4.ª a la 9.ª: asoma, cuatro enteras, asoma.
    expect(items.slice(3, 9).map(item => underArrow(onScreen(item, box), free))).toEqual([true, false, false, false, false, true]);
  });

  it('al final, las cuatro últimas libres: la última llega al borde, donde ya no hay flecha', () => {
    const box = track(widthOf(items) - 1200, items);
    const free = freeSpan(box);
    expect(items.slice(4).map(item => underArrow(onScreen(item, box), free))).toEqual([true, false, false, false, false]);
  });

  it('una entera pegada al borde queda debajo, si ahí hay flecha', () => {
    expect(underArrow({ left: 900, right: 1196 }, { left: 40, right: 1184 })).toBe(true);
    expect(underArrow({ left: 888, right: 1184.5 }, { left: 40, right: 1184 })).toBe(false);
  });

  it('con las flechas dentro de la pista, la cortada por la derecha queda debajo', () => {
    const box = inner(0, wideCards(9));
    const free = freeSpan(box);
    expect(box.items.slice(0, 4).map(item => underArrow(onScreen(item, box), free))).toEqual([false, false, false, true]);
  });
});

describe('dónde se abre el panel ampliado (popLeft)', () => {
  const viewport = { left: 16, right: 1264 };
  const free = { left: 96, right: 1184 };

  it('centrado en su tarjeta si cabe', () => {
    expect(popLeft({ left: 400, right: 696 }, 444, viewport, free)).toBe(326);
    expect(popLeft({ left: 400, right: 696 }, 444, viewport, null)).toBe(326);
  });

  it('no entra en la zona de una flecha', () => {
    // Centrado llegaría a 1234 y a 46: se queda en los límites del tramo libre.
    expect(popLeft({ left: 864, right: 1160 }, 444, viewport, free)).toBe(1184 - 444);
    expect(popLeft({ left: 120, right: 416 }, 444, viewport, free)).toBe(96);
  });

  it('sin fila en carrusel solo manda la ventana', () => {
    expect(popLeft({ left: 968, right: 1264 }, 444, viewport, null)).toBe(1264 - 444);
    expect(popLeft({ left: 20, right: 316 }, 444, viewport, null)).toBe(16);
  });

  it('antes tapa su tarjeta que respeta la flecha (una abierta con el teclado bajo una flecha)', () => {
    expect(popLeft({ left: 920, right: 1216 }, 444, viewport, free)).toBe(1216 - 444);
    expect(popLeft({ left: 60, right: 356 }, 444, viewport, free)).toBe(60);
  });

  it('y antes que nada, no se sale de la ventana', () => {
    expect(popLeft({ left: 1100, right: 1396 }, 444, viewport, free)).toBe(1264 - 444);
    expect(popLeft({ left: -100, right: 196 }, 444, viewport, free)).toBe(16);
  });

  it('si el tramo libre es más estrecho que el panel, sigue tapando su tarjeta', () => {
    expect(popLeft({ left: 200, right: 450 }, 325, { left: 16, right: 700 }, { left: 196, right: 444 })).toBe(196);
  });

  it('en el escritorio, el panel de la primera y de la última entre las flechas no las toca', () => {
    // Con la fila en medio: tarjetas de 281 desde x = 60 hasta 1220 y flechas hasta 56 y desde 1224.
    const between = { left: 56, right: 1224 };
    const wide = { left: 16, right: 1264 };
    expect(popLeft({ left: 60, right: 341 }, 351, wide, between)).toBe(56);
    expect(popLeft({ left: 939, right: 1220 }, 351, wide, between)).toBe(1224 - 351);
  });
});

describe('mover la fila con las flechas (stepTarget)', () => {
  const items = cards(9);
  const end = widthOf(items) - 1200;
  /** Dónde queda la fila con cada pieza de primera. */
  const starts = (row: readonly Span[], lead = 20) => row.map(item => item.left - lead);

  it('hacia delante, una tarjeta por clic: sale la primera y entra la siguiente, todas enteras y libres', () => {
    expect(clearOnes(track(0, items))).toEqual([1, 2, 3, 4]);
    const second = press(1, track(0, items));
    expect(second.scrollLeft).toBe(items[1].left - 20);
    expect(clearOnes(second)).toEqual([2, 3, 4, 5]);
  });

  it('de principio a fin, cada clic deja cuatro enteras que se amplían, y el último no se pasa del final', () => {
    const { stops, clear } = walk(1, track(0, items));
    expect(stops).toEqual([...starts(items).slice(1, 5), end]);
    expect(clear).toEqual([[2, 3, 4, 5], [3, 4, 5, 6], [4, 5, 6, 7], [5, 6, 7, 8], [6, 7, 8, 9]]);
    // Al final la última llega entera al borde, sin flecha a la derecha.
    const last = track(end, items);
    expect(trackEnds(last)).toEqual({ start: false, end: true });
    expect(onScreen(items[8], last).right).toBe(last.right - 4);
  });

  it('hacia atrás, lo mismo de vuelta: una tarjeta por clic hasta el principio', () => {
    const { stops, clear } = walk(-1, track(end, items));
    expect(stops).toEqual([...starts(items).slice(1, 5).reverse(), 0]);
    expect(clear).toEqual([[5, 6, 7, 8], [4, 5, 6, 7], [3, 4, 5, 6], [2, 3, 4, 5], [1, 2, 3, 4]]);
  });

  it('si solo queda una tarjeta por ver, un clic la trae y acaba la fila', () => {
    const five = cards(5);
    const { stops, clear } = walk(1, track(0, five));
    expect(stops).toEqual([widthOf(five) - 1200]);
    expect(clear).toEqual([[2, 3, 4, 5]]);
    expect(walk(-1, track(stops[0], five)).stops).toEqual([0]);
  });

  it('desde una posición cualquiera (rueda, arrastre) también sale la primera entera y entra una', () => {
    const many = cards(12);
    expect(stepTarget(1, track(500, many))).toBe(many[3].left - 20);
    expect(stepTarget(-1, track(500, many))).toBe(many[1].left - 20);
    // A tres píxeles de una parada no hay clic de tres píxeles.
    expect(stepTarget(1, track(many[1].left - 23, many))).toBe(many[2].left - 20);
    expect(stepTarget(-1, track(many[1].left - 17, many))).toBe(0);
  });

  describe('con piezas de anchos distintos (el top 10)', () => {
    // Número y tarjeta: el 1 es más estrecho y el 10, más ancho.
    const top: Span[] = [];
    for (const width of [345, 371, 371, 372, 373, 369, 360, 372, 370, 420]) {
      const left = top.length ? top[top.length - 1].right + 12 : 4;
      top.push({ left, right: left + width });
    }
    const max = widthOf(top) - 1200;

    it('una pieza por clic, tres enteras cada vez, y la primera siempre con su número entero', () => {
      const { stops, clear } = walk(1, track(0, top));
      expect(stops).toEqual([...starts(top).slice(1, 7), max]);
      // En la última parada, el final de la fila, la pieza del 8 empieza bajo la flecha (solo su número).
      expect(clear).toEqual([[2, 3, 4], [3, 4, 5], [4, 5, 6], [5, 6, 7], [6, 7, 8], [7, 8, 9], [9, 10]]);
      expect(onScreen(top[7], track(max, top)).left).toBeGreaterThanOrEqual(40);
    });

    it('del 7 al final hay un solo clic, aunque al 8 le falten unos píxeles para quedar donde ajusta la pista', () => {
      expect(max - (top[7].left - 20)).toBe(10);
      expect(stepTarget(1, track(top[6].left - 20, top))).toBe(max);
      expect(stepTarget(-1, track(max, top))).toBe(top[6].left - 20);
    });
  });

  describe('con las flechas dentro de la pista', () => {
    it('la primera queda tras la flecha y la que no cabe, cortada bajo la otra, hasta que le toca', () => {
      const row = wideCards(9);
      const { stops, clear } = walk(1, inner(0, row));
      expect(stops).toEqual([...starts(row, 60).slice(1, 6), 1600]);
      expect(clear).toEqual([[2, 3, 4], [3, 4, 5], [4, 5, 6], [5, 6, 7], [6, 7, 8], [7, 8, 9]]);
    });

    it('ningún clic deja la última cortada por poco: si la que tocaba cabe entera con la fila al final, se va al final', () => {
      // Siete de 284 en 1200 px: con la 4.ª tras la flecha, a la 7.ª le faltarían 32 px.
      const seven = wideCards(7);
      const { stops } = walk(1, inner(0, seven, 1200));
      expect(stops).toEqual([seven[1].left - 60, seven[2].left - 60, 868]);
      expect(seven[3].left).toBeGreaterThanOrEqual(868);
    });
  });

  it('si una pieza no cabe en la pista, la siguiente pasa a ser la primera', () => {
    const wide: Span[] = [{ left: 4, right: 1504 }, { left: 1516, right: 3016 }];
    const second = press(1, track(0, wide));
    expect(second.scrollLeft).toBe(1496);
    expect(press(1, second).scrollLeft).toBe(second.max);
    expect(stepTarget(-1, track(second.max, wide))).toBe(1496);
    expect(stepTarget(-1, second)).toBe(0);
  });

  it('sin piezas no hay adónde ir', () => {
    const empty = { scrollLeft: 0, max: 0, items: [], lead: 20 };
    expect(stepTarget(1, empty)).toBe(0);
    expect(stepTarget(-1, empty)).toBe(0);
  });

  it('sin flechas (pantalla táctil) la primera queda en el margen de la pista', () => {
    const row = wideCards(9);
    const touch: TrackBox = { ...inner(0, row, 1200), zone: 0, lead: 4 };
    expect(stepTarget(1, touch)).toBe(row[1].left - 4);
  });
});
