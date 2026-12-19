// Reparto de un rectángulo en celdas de área proporcional a su valor y de
// forma lo más cuadrada posible (squarified treemap, Bruls y otros, 2000),
// para el mapa del mercado (components/lab/MarketMap.tsx). Puro.

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Coloca los elementos, en el orden en que llegan (conviene de mayor a
 * menor), dentro del rectángulo. Los valores no positivos no ocupan sitio.
 */
export function squarify<T extends { value: number }>(items: readonly T[], box: Rect): (T & Rect)[] {
  const out: (T & Rect)[] = [];
  const total = items.reduce((s, it) => s + Math.max(0, it.value), 0);
  if (total <= 0 || box.w <= 0 || box.h <= 0) return items.map(it => ({ ...it, x: box.x, y: box.y, w: 0, h: 0 }));
  const scale = (box.w * box.h) / total;
  let rest = items.map(it => ({ it, area: Math.max(0, it.value) * scale }));
  let { x, y, w, h } = box;

  // Peor proporción (lado largo / lado corto) de una fila apoyada en el lado corto.
  const worst = (row: { area: number }[], side: number) => {
    const sum = row.reduce((s, r) => s + r.area, 0);
    if (sum <= 0) return Infinity;
    const max = Math.max(...row.map(r => r.area));
    const min = Math.min(...row.map(r => r.area));
    if (min <= 0) return Infinity;
    return Math.max((side * side * max) / (sum * sum), (sum * sum) / (side * side * min));
  };

  while (rest.length > 0) {
    const side = Math.min(w, h);
    let k = 1;
    while (k < rest.length && worst(rest.slice(0, k + 1), side) <= worst(rest.slice(0, k), side)) k++;
    const row = rest.slice(0, k);
    const sum = row.reduce((s, r) => s + r.area, 0);
    // La última fila llena lo que quede, para que los redondeos no dejen huecos.
    const last = k === rest.length;
    if (w >= h) {
      const cw = last ? w : (h > 0 ? sum / h : 0);
      let cy = y;
      for (const r of row) {
        const ch = sum > 0 ? (r.area / sum) * h : 0;
        out.push({ ...r.it, x, y: cy, w: cw, h: ch });
        cy += ch;
      }
      x += cw;
      w -= cw;
    } else {
      const ch = last ? h : (w > 0 ? sum / w : 0);
      let cx = x;
      for (const r of row) {
        const cw = sum > 0 ? (r.area / sum) * w : 0;
        out.push({ ...r.it, x: cx, y, w: cw, h: ch });
        cx += cw;
      }
      y += ch;
      h -= ch;
    }
    rest = rest.slice(k);
  }
  return out;
}

/**
 * Coloca los elementos en columnas fijas, de izquierda a derecha y, en cada
 * una, de arriba abajo en el orden en que llegan: el ancho de una columna y el
 * alto de cada elemento, proporcionales a su valor.
 */
export function columnLayout<T extends { value: number }>(columns: readonly (readonly T[])[], box: Rect): (T & Rect)[] {
  const sum = (items: readonly T[]) => items.reduce((s, it) => s + Math.max(0, it.value), 0);
  const total = columns.reduce((s, items) => s + sum(items), 0);
  let x = box.x;
  return columns.flatMap(items => {
    const inColumn = sum(items);
    const w = total > 0 ? (inColumn / total) * box.w : 0;
    let y = box.y;
    const placed = items.map(it => {
      const h = inColumn > 0 ? (Math.max(0, it.value) / inColumn) * box.h : 0;
      const cell = { ...it, x, y, w, h };
      y += h;
      return cell;
    });
    x += w;
    return placed;
  });
}
