/*
 * Pinta un trozo del DOM en un canvas 2D, para que el polvo (dust.ts) salga
 * de los píxeles reales de la tarjeta. Solo lo que usa la tarjeta de la
 * oferta: cajas con fondo liso o degradado lineal, borde y esquinas
 * redondeadas, texto (con su fuente, color, espaciado y mayúsculas) e
 * iconos SVG de trazos simples. Las sombras no se pintan: en el prototipo el
 * billete tampoco las tiene y no darían partículas (quedan por debajo del
 * alfa que se muestrea).
 *
 * Todo es síncrono y no pasa por imágenes, así que el canvas nunca queda
 * "contaminado" y getImageData funciona en cualquier navegador.
 */

type Ctx = CanvasRenderingContext2D;

const TRANSPARENT = /^(transparent|rgba\([^)]*,\s*0\))$/;

/** Las cuatro esquinas de un recuadro, recortadas para que quepan. */
function radii(cs: CSSStyleDeclaration, w: number, h: number): [number, number, number, number] {
  const max = Math.min(w, h) / 2;
  const one = (v: string) => {
    const n = parseFloat(v) || 0;
    return Math.min(max, v.trim().endsWith('%') ? (n / 100) * Math.min(w, h) : n);
  };
  return [
    one(cs.borderTopLeftRadius),
    one(cs.borderTopRightRadius),
    one(cs.borderBottomRightRadius),
    one(cs.borderBottomLeftRadius),
  ];
}

function roundRect(p: Ctx | Path2D, x: number, y: number, w: number, h: number, r: readonly number[]) {
  const [tl, tr, br, bl] = r;
  p.moveTo(x + tl, y);
  p.lineTo(x + w - tr, y);
  p.arcTo(x + w, y, x + w, y + tr, tr);
  p.lineTo(x + w, y + h - br);
  p.arcTo(x + w, y + h, x + w - br, y + h, br);
  p.lineTo(x + bl, y + h);
  p.arcTo(x, y + h, x, y + h - bl, bl);
  p.lineTo(x, y + tl);
  p.arcTo(x, y, x + tl, y, tl);
  p.closePath();
}

/** Parte por comas de primer nivel (las de dentro de paréntesis no cuentan). */
function splitTop(s: string): string[] {
  const out: string[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') depth++;
    else if (s[i] === ')') depth--;
    else if (s[i] === ',' && depth === 0) {
      out.push(s.slice(from, i).trim());
      from = i + 1;
    }
  }
  out.push(s.slice(from).trim());
  return out;
}

const SIDES: Record<string, number> = { top: 0, right: 90, bottom: 180, left: 270 };

/** Un linear-gradient(...) del estilo calculado como degradado del canvas; null si es otra cosa. */
function linearGradient(ctx: Ctx, image: string, x: number, y: number, w: number, h: number): CanvasGradient | null {
  const m = /^linear-gradient\((.*)\)$/.exec(image.trim());
  if (!m) return null;
  const parts = splitTop(m[1]);
  let angle = 180;
  const first = parts[0];
  if (/^-?[\d.]+(deg|turn|rad)$/.test(first)) {
    const n = parseFloat(first);
    angle = first.endsWith('turn') ? n * 360 : first.endsWith('rad') ? (n * 180) / Math.PI : n;
    parts.shift();
  } else if (first.startsWith('to ')) {
    // Hacia un lado o una esquina (esta, a 45 grados entre sus dos lados).
    const a = first.slice(3).split(/\s+/).map(word => ((SIDES[word] ?? 180) * Math.PI) / 180);
    const sx = a.reduce((s, v) => s + Math.sin(v), 0), sy = a.reduce((s, v) => s + Math.cos(v), 0);
    angle = (Math.atan2(sx, sy) * 180) / Math.PI;
    parts.shift();
  }
  const rad = (angle * Math.PI) / 180;
  const dx = Math.sin(rad), dy = -Math.cos(rad);
  const len = Math.abs(w * dx) + Math.abs(h * dy);
  const cx = x + w / 2, cy = y + h / 2;
  const g = ctx.createLinearGradient(cx - (dx * len) / 2, cy - (dy * len) / 2, cx + (dx * len) / 2, cy + (dy * len) / 2);
  const stops = parts.map(p => {
    const pm = /\s([\d.]+)%$/.exec(p);
    return { color: pm ? p.slice(0, pm.index).trim() : p, at: pm ? parseFloat(pm[1]) / 100 : NaN };
  });
  stops.forEach((s, i) => {
    const at = Number.isNaN(s.at) ? (stops.length > 1 ? i / (stops.length - 1) : 0) : s.at;
    try {
      g.addColorStop(Math.min(1, Math.max(0, at)), s.color);
    } catch {
      // Un color que el canvas no entiende: se queda sin esa parada.
    }
  });
  return g;
}

function paintBox(ctx: Ctx, cs: CSSStyleDeclaration, x: number, y: number, w: number, h: number) {
  if (w <= 0 || h <= 0) return;
  const r = radii(cs, w, h);
  const fill = (style: string | CanvasGradient) => {
    ctx.beginPath();
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = style;
    ctx.fill();
  };
  if (!TRANSPARENT.test(cs.backgroundColor)) fill(cs.backgroundColor);
  if (cs.backgroundImage && cs.backgroundImage !== 'none') {
    // Las capas se pintan de la última (la de abajo) a la primera.
    for (const layer of splitTop(cs.backgroundImage).reverse()) {
      const g = linearGradient(ctx, layer, x, y, w, h);
      if (g) fill(g);
    }
  }
  const bw = parseFloat(cs.borderTopWidth) || 0;
  if (bw > 0 && cs.borderTopStyle !== 'none' && !TRANSPARENT.test(cs.borderTopColor)) {
    ctx.beginPath();
    roundRect(ctx, x + bw / 2, y + bw / 2, w - bw, h - bw, r.map(v => Math.max(0, v - bw / 2)));
    ctx.strokeStyle = cs.borderTopColor;
    ctx.lineWidth = bw;
    ctx.stroke();
  }
}

function transformText(text: string, how: string): string {
  if (how === 'uppercase') return text.toUpperCase();
  if (how === 'lowercase') return text.toLowerCase();
  if (how === 'capitalize') return text.replace(/(^|\s)(\S)/g, (_, s: string, c: string) => s + c.toUpperCase());
  return text;
}

/** El texto de un nodo, palabra a palabra en el sitio que ocupa en la página (respeta los saltos de línea). */
function paintText(ctx: Ctx, node: Text, cs: CSSStyleDeclaration, ox: number, oy: number) {
  const text = node.data;
  if (!text.trim() || TRANSPARENT.test(cs.color)) return;
  ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  ctx.fillStyle = cs.color;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  if ('letterSpacing' in ctx) {
    (ctx as Ctx & { letterSpacing: string }).letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
  }
  const range = document.createRange();
  for (const m of text.matchAll(/\S+/g)) {
    const at = m.index ?? 0;
    range.setStart(node, at);
    range.setEnd(node, at + m[0].length);
    const rect = range.getClientRects()[0];
    if (!rect || rect.width === 0) continue;
    const word = transformText(m[0], cs.textTransform);
    const metrics = ctx.measureText(word);
    const asc = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
    const desc = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
    // La caja de una línea de texto es la de la fuente (ascendente + descendente): la base va dentro.
    const base = rect.top - oy + (rect.height - (asc + desc)) / 2 + asc;
    ctx.fillText(word, rect.left - ox, base);
  }
}

const num = (el: Element, name: string) => parseFloat(el.getAttribute(name) ?? '') || 0;

/** La figura de un elemento SVG simple como Path2D; null si no es una figura. */
function shapePath(el: Element): Path2D | null {
  const p = new Path2D();
  switch (el.tagName.toLowerCase()) {
    case 'path':
      return new Path2D(el.getAttribute('d') ?? '');
    case 'circle':
      p.arc(num(el, 'cx'), num(el, 'cy'), num(el, 'r'), 0, Math.PI * 2);
      return p;
    case 'ellipse':
      p.ellipse(num(el, 'cx'), num(el, 'cy'), num(el, 'rx'), num(el, 'ry'), 0, 0, Math.PI * 2);
      return p;
    case 'rect': {
      const w = num(el, 'width'), h = num(el, 'height');
      const rx = Math.min(num(el, 'rx') || num(el, 'ry'), w / 2, h / 2);
      roundRect(p, num(el, 'x'), num(el, 'y'), w, h, [rx, rx, rx, rx]);
      return p;
    }
    case 'line':
      p.moveTo(num(el, 'x1'), num(el, 'y1'));
      p.lineTo(num(el, 'x2'), num(el, 'y2'));
      return p;
    case 'polyline':
    case 'polygon': {
      const pts = (el.getAttribute('points') ?? '').trim().split(/[\s,]+/).map(Number);
      for (let i = 0; i + 1 < pts.length; i += 2) {
        if (i === 0) p.moveTo(pts[i], pts[i + 1]);
        else p.lineTo(pts[i], pts[i + 1]);
      }
      if (el.tagName.toLowerCase() === 'polygon') p.closePath();
      return p;
    }
    default:
      return null;
  }
}

function paintSvgShapes(ctx: Ctx, el: Element, alpha: number) {
  for (const child of Array.from(el.children)) {
    const cs = getComputedStyle(child);
    if (cs.display === 'none' || cs.visibility !== 'visible') continue;
    const a = alpha * (parseFloat(cs.opacity) || 0);
    if (a <= 0) continue;
    if (child.tagName.toLowerCase() === 'g') {
      paintSvgShapes(ctx, child, a);
      continue;
    }
    const path = shapePath(child);
    if (!path) continue;
    ctx.globalAlpha = a;
    if (cs.fill && cs.fill !== 'none' && !cs.fill.startsWith('url(')) {
      ctx.fillStyle = cs.fill;
      ctx.fill(path, cs.fillRule === 'evenodd' ? 'evenodd' : 'nonzero');
    }
    if (cs.stroke && cs.stroke !== 'none' && !cs.stroke.startsWith('url(')) {
      ctx.strokeStyle = cs.stroke;
      ctx.lineWidth = parseFloat(cs.strokeWidth) || 1;
      ctx.lineCap = cs.strokeLinecap as CanvasLineCap;
      ctx.lineJoin = cs.strokeLinejoin as CanvasLineJoin;
      ctx.stroke(path);
    }
  }
}

function paintSvg(ctx: Ctx, svg: SVGSVGElement, x: number, y: number, w: number, h: number, alpha: number) {
  const vb = svg.viewBox.baseVal;
  const vw = vb && vb.width > 0 ? vb.width : w;
  const vh = vb && vb.height > 0 ? vb.height : h;
  // preserveAspectRatio por defecto: cabe entero y centrado.
  const s = Math.min(w / vw, h / vh);
  ctx.save();
  ctx.translate(x + (w - vw * s) / 2, y + (h - vh * s) / 2);
  ctx.scale(s, s);
  if (vb && vb.width > 0) ctx.translate(-vb.x, -vb.y);
  paintSvgShapes(ctx, svg, alpha);
  ctx.restore();
}

function paintElement(ctx: Ctx, el: Element, ox: number, oy: number, alpha: number, root: boolean) {
  const cs = getComputedStyle(el);
  if (cs.display === 'none') return;
  // La raíz se pinta aunque esté escondida: es lo que se está copiando.
  const a = root ? 1 : alpha * (parseFloat(cs.opacity) || 0);
  if (a <= 0) return;
  const visible = root || cs.visibility === 'visible';
  const r = el.getBoundingClientRect();
  const x = r.left - ox, y = r.top - oy;
  ctx.globalAlpha = a;
  if (el instanceof SVGSVGElement) {
    if (visible) paintSvg(ctx, el, x, y, r.width, r.height, a);
    return;
  }
  if (visible) paintBox(ctx, cs, x, y, r.width, r.height);
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      if (!visible) continue;
      ctx.globalAlpha = a;
      paintText(ctx, child as Text, cs, ox, oy);
    } else if (child instanceof Element) {
      paintElement(ctx, child, ox, oy, a, false);
    }
  }
}

/**
 * La caja `root` pintada en un canvas a `dpr`, transparente fuera de su
 * silueta. Mide un número entero de píxeles: su tamaño en CSS es
 * canvas.width / dpr (como el billete del prototipo, para que la textura
 * caiga 1:1 en la pantalla).
 */
export function rasterize(root: HTMLElement, dpr: number): HTMLCanvasElement {
  const r = root.getBoundingClientRect();
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(r.width * dpr));
  canvas.height = Math.max(1, Math.round(r.height * dpr));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  paintElement(ctx, root, r.left, r.top, 1, true);
  return canvas;
}
