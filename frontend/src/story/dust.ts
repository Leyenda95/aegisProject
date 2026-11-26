/*
 * Disolución en polvo (WebGL), traída del prototipo dusteffect (dust.js).
 *
 * Sin estado: cada fotograma sale de `progress` (y de `after`, los segundos
 * que lleva en el final, y de `time`, para la deriva), no se simula ni se
 * acumula nada, así que al bajar `progress` la tarjeta se recompone igual.
 *
 * Una sola función, release(uv), dice cuándo se suelta cada punto de la
 * tarjeta: la tarjeta se erosiona con ella y las partículas salen con ella.
 *
 * Cambios respecto al prototipo, solo para adaptarlo a la diapositiva:
 * - Los dorados salen de los tokens (--slide-reward y --slide-reward-light).
 * - La nube final y el aclarado sobre el mensaje se miden respecto a la
 *   tarjeta (un marco virtual con sus mismas proporciones en la pantalla del
 *   prototipo), no respecto a la ventana, porque aquí la tarjeta no está en
 *   el centro de la pantalla. El "mensaje" es el cupón, que ya está debajo de
 *   la tarjeta: el polvo aclara sobre él en cuanto la tarjeta se ha ido, y
 *   el resplandor no se pinta donde la tarjeta ya no está.
 * - uGlowIn enciende el resplandor antes de la disolución (en el prototipo el
 *   billete ya brilla desde el principio).
 * - El movimiento no sale de progress + "coast" (en el prototipo la edad
 *   dejaba de crecer de golpe al llegar a 1 y solo seguía con coast, nueve
 *   veces más lento: el frenazo se notaba), sino de uFlow, un reloj con
 *   velocidad continua que frena poco a poco (ver flowAt en DustReveal).
 * - uAdditive: cuánto suman luz las motas. El prototipo es sobre fondo
 *   oscuro (1); sobre el fondo claro del mazo la luz sumada se queda en blanco
 *   y no se vería, así que ahí las motas son materia dorada.
 */

const COMMON = `
  precision highp float;
  uniform float uProgress, uTime, uAspect;

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = p - i;   // no fract(): puede no cuadrar con floor() en los bordes de celda
    f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
               mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  // Momento en que se suelta cada punto, dentro de [.02, .56]. Primero los
  // bordes, el centro al final. Octavas deformadas y giradas para que el borde
  // nunca siga la rejilla del ruido.
  float release(vec2 uv, float detail) {
    const mat2 R = mat2(.8, .6, -.6, .8);
    vec2 c = uv - .5;
    float centre = 1. - length(c * vec2(1.5, 1.2)) / .97;
    vec2 q = R * vec2(uv.x * uAspect, uv.y);
    vec2 w = q + (vec2(noise(q * 5. + 3.), noise(q * 5. + 71.)) - .5) * .22;
    float n = noise(w * 3.4 + 7.) * .52;
    w = R * w;
    n += noise(w * 8. + 31.) * .24;
    w = R * w;
    n += mix(.12, noise(w * 21. + 5.) * .13 + noise(R * q * 190.) * .11, detail);
    float t = centre * .5 + (1. - uv.x) * .1 + n * .4;
    return .02 + .54 * smoothstep(-.1, 1.1, (t - .2) / .56);
  }`;

const QUAD_VS = `${COMMON}
  attribute vec2 aCorner;
  uniform vec2 uView;
  uniform vec4 uRect;
  uniform float uPad;
  varying vec2 vUv, vTex;
  void main() {
    vec2 size = uRect.zw + uPad * 2.;
    vec2 pos = uRect.xy - uPad + aCorner * size;
    vTex = aCorner;
    vUv = (aCorner * size - uPad) / uRect.zw;
    gl_Position = vec4(pos / uView * vec2(2, -2) + vec2(-1, 1), 0, 1);
  }`;

const TICKET_FS = `${COMMON}
  uniform sampler2D uTex;
  uniform float uGlow, uGlowIn, uAdditive;
  uniform vec3 uGold;
  varying vec2 vUv, vTex;
  void main() {
    vec4 c = texture2D(uTex, vTex);
    if (uGlow > .5) {
      // Dentro de la silueta el resplandor solo queda bajo lo que aún hay de
      // tarjeta: así no tiñe lo que se va descubriendo debajo (el cupón).
      if (all(greaterThanEqual(vUv, vec2(0.))) && all(lessThanEqual(vUv, vec2(1.))) && release(vUv, 1.) < uProgress) discard;
      float left = release(vUv, 0.) - uProgress;
      float fade = smoothstep(0., .08, left);
      gl_FragColor = c * mix(1., fade, smoothstep(0., .06, uProgress)) * uGlowIn;
      return;
    }
    float left = release(vUv, 1.) - uProgress;
    if (left < 0.) discard;
    // La brasa a lo largo del borde que se deshace
    float ember = (1. - smoothstep(0., .016, left)) * smoothstep(0., .04, uProgress);
    vec3 lit = c.rgb + uGold * ember * .5 * c.a;
    // Sobre papel claro la luz sumada no se ve: ahí la brasa tiñe de oro
    c.rgb = mix(lit, uGold * c.a, ember * .6 * (1. - uAdditive));
    gl_FragColor = c;
  }`;

const DUST_VS = `${COMMON}
  attribute vec2 aUv;
  attribute vec4 aColor;
  attribute vec4 aSeed;
  uniform vec2 uView;
  uniform vec4 uRect;
  uniform vec4 uFrame;   // el marco virtual de la tarjeta (ver frameOf)
  uniform vec4 uMsg;     // centro y medida del mensaje (el cupón)
  uniform float uCell, uDpr;
  uniform float uAfter;  // segundos desde que progress llegó a 1
  // El reloj del movimiento: igual a progress mientras la tarjeta se deshace
  // y después sigue creciendo cada vez más despacio, sin salto de velocidad.
  uniform float uFlow;
  uniform vec3 uGold, uGoldLight;
  varying vec4 vColor;   // rgb + opacidad
  varying vec2 vLook;    // suavidad, cuánto suma luz

  vec2 flow(vec2 q) {
    return vec2(noise(q) + .5 * noise(q * 2.3 + 11.), noise(q + 53.) + .5 * noise(q * 2.3 + 87.)) - .75;
  }

  void main() {
    float age = uFlow - release(aUv, 1.);

    // --- Apagado: largo y no lineal ----------------------------------------
    // Parte del polvo muere durante la disolución; el resto empieza a
    // atenuarse pronto y sigue atenuándose en progress = 1, pero nunca del
    // todo: una parte queda como una nube tenue que flota mientras dure el final.
    float residual = step(.42, aSeed.y);
    float dying = 1. - smoothstep(.12, 1., age / mix(.28, .5, aSeed.x));
    float lasting = mix(1., .6, smoothstep(.04, .7, age));
    float fade = mix(dying, lasting, residual);
    float life = mix(2.2, 5.5, aSeed.w * aSeed.w);
    float pick = hash(aUv * 811. + 3.);
    float remain = step(.8, pick) * mix(.45, 1., aSeed.z);
    float burn = mix(remain, 1., pow(1. - smoothstep(0., 1., uAfter / life), 1.25));
    fade *= burn;

    if (age <= 0. || fade < .003) {
      gl_Position = vec4(2, 2, 2, 1);
      gl_PointSize = 0.;
      vColor = vec4(0);
      vLook = vec2(0);
      return;
    }

    // --- Movimiento ----------------------------------------------------------
    // La edad sale de uFlow, un reloj con velocidad continua (ver flowAt en
    // DustReveal): no hay cambio de régimen al llegar al final.
    float t = age / mix(.3, .52, aSeed.x);
    float S = uRect.z;
    vec2 c = aUv - .5;
    vec2 q = vec2(aUv.x * uAspect, aUv.y);
    float ease = pow(t, 1.4);
    ease /= 1. + .3 * ease;   // rozamiento del aire

    // Hacia fuera desde el centro, con un poco de dispersión
    vec2 scatter = vec2(aSeed.y, aSeed.z) - .5;
    vec2 move = (c * vec2(1., c.y > 0. ? .4 : .75) * .5 + scatter * .13) * (.35 + aSeed.x) * ease;
    // Un poco hacia arriba
    move.y -= (.03 + .1 * aSeed.y * aSeed.y) * ease;
    // Corrientes de aire compartidas: las vecinas viajan juntas y hacen cintas
    move += flow(q * 2.6 + vec2(t * .5, -t * .6)) * .16 * ease;
    move += flow(q * 9. + vec2(aSeed.z * .4, t * 1.2)) * .03 * ease;
    // Turbulencia viva, que crece hacia el final
    float alive = smoothstep(.5, 2., t) * (1. + .6 * smoothstep(0., 5., uAfter));
    move += flow(q * 3.1 + move * 2. + vec2(uTime * .13, -uTime * .1)) * .055 * alive;
    move += flow(q * 8. + aSeed.xz * 2. + vec2(-uTime * .24, uTime * .19)) * .022 * alive;
    move += vec2(sin(uTime * .9 + aSeed.w * 40.), cos(uTime * .7 + aSeed.z * 40.)) * .0035 * smoothstep(0., 1., t);   // sin el codo de min(t, 1.)

    vec2 pos = uRect.xy + aUv * uRect.zw + move * S;

    gl_Position = vec4(pos / uView * vec2(2, -2) + vec2(-1, 1), 0, 1);

    float hot = smoothstep(0., .25, t);
    float size = uCell * mix(1.45, mix(1.9, 3.6, aSeed.z * aSeed.z), hot);
    size *= (1. - .3 * smoothstep(0., 2., t)) * mix(.3, 1., sqrt(burn));
    size = mix(size, uCell * mix(1.5, 2.9, aSeed.z * aSeed.z), step(.972, pick) * smoothstep(0., 3.5, uAfter));
    gl_PointSize = max(size, 1.) * uDpr;

    // De su propio píxel de la tarjeta al oro encendido
    vec3 gold = mix(uGold, uGoldLight, aSeed.y);
    vec3 col = mix(aColor.rgb, gold * (.72 + .5 * aColor.r), hot * .85);
    float twinkle = 1. - hot * (.32 + .32 * sin(uTime * (1.5 + aSeed.x * 3.) + aSeed.w * 60. + min(t, 1.) * 14.));
    // El polvo recién suelto es denso: se atenúa para que el brillo no se queme
    fade *= mix(1., mix(.5, 1., smoothstep(.1, .6, t)), hot);
    // Una de cada siete motas de las que quedan acaba brillando
    float shine = step(.972, pick) * smoothstep(0., 3.5, uAfter);
    fade = mix(fade, mix(.75, 1.35, aSeed.x * aSeed.x), shine);
    twinkle = mix(twinkle, .82 + .18 * sin(uTime * (1.2 + aSeed.x * 2.) + aSeed.w * 60.), shine);
    col = mix(col, mix(uGold, uGoldLight, aSeed.z), shine);

    // Más claro justo encima del mensaje, para que se lea. Aquí el cupón ya
    // está debajo: empieza a aclarar en cuanto la tarjeta se ha ido del
    // todo (release acaba en .56), sin esperar al final.
    vec2 m = (pos - uMsg.xy) / uMsg.zw;
    float clear = max(smoothstep(.5, 3., uAfter), smoothstep(.6, 1., uProgress));
    fade *= 1. - .55 * (1. - smoothstep(.5, 1.25, length(m))) * clear;
    // La nube final vive en la parte de arriba, con un borde de abajo
    // irregular: cuelga más a la izquierda, ondula despacio y deja pasar a
    // alguna rezagada.
    vec2 at = (pos - uFrame.xy) / uFrame.zw;
    float edge = .4 + .24 * pow(clamp(1. - at.x, 0., 1.), 1.8);
    edge += (noise(vec2(at.x * 3.2 + 5., uTime * .05)) - .5) * .22;
    edge += (noise(vec2(at.x * 9. + 40., uTime * .08)) - .5) * .09;
    float stray = hash(aUv * 523. + 41.);
    edge += (stray - .5) * .1 + .16 * pow(stray, 7.);
    fade *= 1. - smoothstep(edge - .1, edge + .07, at.y) * smoothstep(0., 3., uAfter);
    vColor = vec4(col, fade * twinkle);
    vLook = vec2(hot, hot);
  }`;

const DUST_FS = `${COMMON}
  uniform float uAdditive;
  varying vec4 vColor;
  varying vec2 vLook;
  void main() {
    float d = length(gl_PointCoord - .5) * 2.;
    if (d > 1.) discard;
    float solid = 1. - smoothstep(.75, 1., d);
    float spark = exp(-d * d * 9.) * 1.15 + exp(-d * d * 2.6) * .3 * (1. - d);
    float a = mix(solid, spark, vLook.x) * vColor.a;
    // Premultiplicado: alfa 0 = luz que se suma, alfa 1 = materia opaca
    gl_FragColor = vec4(vColor.rgb * a, a * (1. - vLook.y * .9 * uAdditive));
  }`;

export type Rgb = readonly [number, number, number];

export interface DustColors {
  /** El dorado de fondo y el claro, de 0 a 1. */
  gold: Rgb;
  goldLight: Rgb;
  /** 1 sobre fondo oscuro (como el prototipo), 0 sobre fondo claro. */
  additive: number;
}

/** Lo que mide el lienzo y lo que se va a deshacer, en px CSS. */
export interface DustView {
  w: number;
  h: number;
  dpr: number;
  /** La tarjeta rasterizada a dpr (ver rasterize.ts) y su resplandor (a media resolución). */
  ticket: HTMLCanvasElement;
  glow: HTMLCanvasElement;
  glowPad: number;
}

export interface DustFrame {
  /** Lo que se ha deshecho la tarjeta, de 0 a 1 (min(flow, 1)). */
  progress: number;
  /** El reloj del movimiento de las partículas: sigue pasado 1 con velocidad continua. */
  flow: number;
  after: number;
  time: number;
  /** Encendido del resplandor, de 0 a 1. */
  glowIn: number;
  /** Esquina de la tarjeta dentro del lienzo, en px CSS. */
  x: number;
  y: number;
}

export interface Dust {
  resize(view: DustView): void;
  render(frame: DustFrame): void;
  /** Cuántas partículas hay. */
  readonly count: number;
  destroy(): void;
}

/**
 * El marco virtual: la pantalla del prototipo con la tarjeta en el sitio
 * del billete (un 56 % del ancho y un 43,5 % del alto, centrada en el 45,5 %
 * de la altura). La nube final se mide en él.
 */
function frameOf(x: number, y: number, w: number, h: number): [number, number, number, number] {
  const fw = w / 0.56;
  const fh = h / 0.435;
  return [x + w / 2 - fw / 2, y + h / 2 - 0.455 * fh, fw, fh];
}

/** Aleatorio con semilla: el mismo reparto en cada vuelta (el rng del prototipo). */
export function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Program {
  p: WebGLProgram;
  u: Record<string, WebGLUniformLocation | null>;
  attr: (name: string) => number;
}

function program(gl: WebGLRenderingContext, vs: string, fs: string): Program {
  const p = gl.createProgram();
  if (!p) throw new Error('createProgram');
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type);
    if (!s) throw new Error('createShader');
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    gl.attachShader(p, s);
    // Ya enlazado al programa: se puede marcar para borrar.
    gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  const u: Program['u'] = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i);
    if (info) u[info.name] = gl.getUniformLocation(p, info.name);
  }
  return { p, u, attr: name => gl.getAttribLocation(p, name) };
}

interface Sampled {
  n: number;
  uv: Float32Array;
  color: Uint8Array;
  seed: Uint8Array;
}

/**
 * Lee los píxeles reales de la tarjeta: una partícula por celda de la
 * rejilla que tenga papel o tinta, con la posición y el color del píxel del
 * que sale.
 */
function sample(ticket: HTMLCanvasElement, cellPx: number): Sampled {
  const { width, height } = ticket;
  const ctx = ticket.getContext('2d');
  if (!ctx) throw new Error('2d');
  const px = ctx.getImageData(0, 0, width, height).data;
  const rand = rng(2024);
  const cols = Math.floor(width / cellPx), rows = Math.floor(height / cellPx);
  const uv = new Float32Array(cols * rows * 2);
  const color = new Uint8Array(cols * rows * 4);
  const seed = new Uint8Array(cols * rows * 4);
  let n = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = Math.min(width - 1, Math.floor((c + rand()) * cellPx));
      const y = Math.min(height - 1, Math.floor((r + rand()) * cellPx));
      const i = (y * width + x) * 4;
      if (px[i + 3] < 128) continue;
      uv[n * 2] = (x + 0.5) / width;
      uv[n * 2 + 1] = (y + 0.5) / height;
      for (let k = 0; k < 4; k++) {
        color[n * 4 + k] = px[i + k];
        seed[n * 4 + k] = rand() * 256;
      }
      n++;
    }
  }
  return { n, uv: uv.subarray(0, n * 2), color: color.subarray(0, n * 4), seed: seed.subarray(0, n * 4) };
}

type BufferName = 'corner' | 'uv' | 'color' | 'seed';

/** Prepara el efecto en el lienzo; null si no hay WebGL o los shaders no compilan. */
export function createDust(canvas: HTMLCanvasElement, colors: DustColors): Dust | null {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, depth: false });
  if (!gl) return null;

  let quad: Program;
  let dust: Program;
  let buffers: Record<BufferName, WebGLBuffer | null>;
  let textures: { ticket: WebGLTexture | null; glow: WebGLTexture | null };
  let view: (DustView & { cell: number }) | null = null;
  let count = 0;

  function init() {
    quad = program(gl!, QUAD_VS, TICKET_FS);
    dust = program(gl!, DUST_VS, DUST_FS);
    buffers = { corner: gl!.createBuffer(), uv: gl!.createBuffer(), color: gl!.createBuffer(), seed: gl!.createBuffer() };
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffers.corner);
    gl!.bufferData(gl!.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl!.STATIC_DRAW);
    textures = { ticket: gl!.createTexture(), glow: gl!.createTexture() };
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.pixelStorei(gl!.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  }

  function upload(texture: WebGLTexture | null, source: HTMLCanvasElement) {
    const g = gl!;
    g.bindTexture(g.TEXTURE_2D, texture);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, source);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
  }

  function attribute(prog: Program, name: string, buffer: WebGLBuffer | null, size: number, type: number, normalized: boolean) {
    const loc = prog.attr(name);
    if (loc < 0) return;
    gl!.bindBuffer(gl!.ARRAY_BUFFER, buffer);
    gl!.enableVertexAttribArray(loc);
    gl!.vertexAttribPointer(loc, size, type, normalized, 0, 0);
  }

  function resize(v: DustView) {
    const tw = v.ticket.width / v.dpr, th = v.ticket.height / v.dpr;
    // ~60k partículas en una tarjeta grande; nunca más finas que 2 px CSS
    view = { ...v, cell: Math.max(2, Math.sqrt((tw * th) / 60000)) };
    canvas.width = Math.round(v.w * v.dpr);
    canvas.height = Math.round(v.h * v.dpr);
    if (gl!.isContextLost()) return;
    gl!.viewport(0, 0, canvas.width, canvas.height);
    upload(textures.ticket, v.ticket);
    upload(textures.glow, v.glow);

    const s = sample(v.ticket, view.cell * v.dpr);
    count = s.n;
    for (const k of ['uv', 'color', 'seed'] as const) {
      gl!.bindBuffer(gl!.ARRAY_BUFFER, buffers[k]);
      gl!.bufferData(gl!.ARRAY_BUFFER, s[k], gl!.STATIC_DRAW);
    }
  }

  function shared(prog: Program, f: DustFrame, w: number, h: number) {
    const g = gl!;
    const v = view!;
    g.useProgram(prog.p);
    g.uniform1f(prog.u.uProgress, f.progress);
    g.uniform1f(prog.u.uTime, f.time);
    g.uniform1f(prog.u.uAspect, w / h);
    g.uniform2f(prog.u.uView, v.w, v.h);
    g.uniform4f(prog.u.uRect, f.x, f.y, w, h);
    g.uniform1f(prog.u.uAdditive, colors.additive);
    g.uniform3f(prog.u.uGold, ...colors.gold);
  }

  function render(f: DustFrame) {
    if (!view || gl!.isContextLost()) return;
    const g = gl!;
    const w = view.ticket.width / view.dpr, h = view.ticket.height / view.dpr;
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT);
    shared(quad, f, w, h);
    g.uniform1f(quad.u.uGlowIn, f.glowIn);
    attribute(quad, 'aCorner', buffers.corner, 2, g.FLOAT, false);
    const layers: [WebGLTexture | null, number, number][] =
      f.progress < 1 ? [[textures.glow, view.glowPad, 1], [textures.ticket, 0, 0]] : [];
    for (const [texture, pad, glow] of layers) {
      g.bindTexture(g.TEXTURE_2D, texture);
      g.uniform1f(quad.u.uPad, pad);
      g.uniform1f(quad.u.uGlow, glow);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    }

    if (f.progress <= 0) return;
    shared(dust, f, w, h);
    g.uniform3f(dust.u.uGoldLight, ...colors.goldLight);
    g.uniform4f(dust.u.uFrame, ...frameOf(f.x, f.y, w, h));
    // El mensaje es el cupón, en el sitio de la tarjeta: la misma proporción
    // que en el prototipo (medio ancho del texto, todo su alto).
    g.uniform4f(dust.u.uMsg, f.x + w / 2, f.y + h / 2, w * 0.5, h);
    g.uniform1f(dust.u.uCell, view.cell);
    g.uniform1f(dust.u.uDpr, view.dpr);
    g.uniform1f(dust.u.uAfter, f.after);
    g.uniform1f(dust.u.uFlow, f.flow);
    attribute(dust, 'aUv', buffers.uv, 2, g.FLOAT, false);
    attribute(dust, 'aColor', buffers.color, 4, g.UNSIGNED_BYTE, true);
    attribute(dust, 'aSeed', buffers.seed, 4, g.UNSIGNED_BYTE, true);
    g.drawArrays(g.POINTS, 0, count);
  }

  const onLost = (e: Event) => e.preventDefault();
  const onRestored = () => {
    try {
      init();
      if (view) resize(view);
    } catch (err) {
      console.warn('Dissolve effect unavailable:', err);
    }
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function destroy() {
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    const g = gl!;
    if (!g.isContextLost()) {
      for (const b of Object.values(buffers ?? {})) g.deleteBuffer(b);
      for (const t of Object.values(textures ?? {})) g.deleteTexture(t);
      if (quad) g.deleteProgram(quad.p);
      if (dust) g.deleteProgram(dust.p);
    }
    // Suelta el contexto ya: el navegador admite pocos a la vez y la diapositiva crea uno por vuelta.
    g.getExtension('WEBGL_lose_context')?.loseContext();
    view = null;
  }

  try {
    init();
  } catch (err) {
    console.warn('Dissolve effect unavailable:', err);
    destroy();
    return null;
  }

  return {
    resize,
    render,
    destroy,
    get count() { return count; },
  };
}
