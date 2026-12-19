// Pintar a mano, fuera de React: lo usan las gráficas y las cifras para
// moverse sin volver a renderizar en cada fotograma (hooks/useMotion.ts).
// React solo pone la caja vacía; sus hijos son de quien pinta.

/** El hijo `i` de `parent`, de esa etiqueta (SVG o HTML, como `parent`): el que hay, o uno nuevo en su sitio. */
export function child<K extends keyof SVGElementTagNameMap>(parent: SVGElement, i: number, tag: K): SVGElementTagNameMap[K];
export function child(parent: HTMLElement, i: number, tag: 'span'): HTMLSpanElement;
export function child(parent: Element, i: number, tag: string): Element {
  const now = parent.children[i];
  if (now?.localName === tag) return now;
  const made = document.createElementNS(parent.namespaceURI, tag);
  if (now) parent.replaceChild(made, now); else parent.appendChild(made);
  return made;
}

/** Deja `parent` con `count` hijos. */
export function trim(parent: Element, count: number): void {
  while (parent.children.length > count) parent.lastElementChild!.remove();
}

/** Pone los atributos que hayan cambiado; null o false lo quita. */
export function set(el: Element, attrs: Record<string, string | number | null | false>): void {
  for (const [name, value] of Object.entries(attrs)) {
    if (value === null || value === false) { if (el.hasAttribute(name)) el.removeAttribute(name); continue; }
    const text = String(value);
    if (el.getAttribute(name) !== text) el.setAttribute(name, text);
  }
}

/** Pone el texto si ha cambiado. */
export function write(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}
