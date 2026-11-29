import type { LabTab } from '../lab.ts';
import { reached, type Stage } from '../routes/demoFlow.ts';
import type { ArtId } from './ids.ts';
import { parsePosition } from './position.ts';

/**
 * Zonas que el tour puede resaltar. La caja (pos) contiene el catálogo, la
 * cesta, el recibo cobrado y el sello de tienda registrada; las demás no se
 * anidan, salvo el informe del agente (report) y crear oferta (campaign), que
 * van dentro de las herramientas de tienda, la pestaña de ofertas (offers),
 * dentro del móvil, y el catálogo de ofertas (board), una de las dos partes
 * del mercado.
 * La wallet está en la cabecera, fuera de la demo.
 */
export type TourTarget =
  | 'wallet' | 'ribbon' | 'pos' | 'registry' | 'catalog' | 'basket' | 'receipt'
  | 'tools' | 'report' | 'campaign' | 'phone' | 'sheet' | 'offers' | 'market' | 'board';

const PARENT: Partial<Record<TourTarget, TourTarget>> = {
  registry: 'pos', catalog: 'pos', basket: 'pos', receipt: 'pos', report: 'tools', campaign: 'tools', offers: 'phone',
  board: 'market',
};

/**
 * Lo que la demo ya ha hecho y que un paso con acción puede esperar: llegar
 * a una etapa de la compra o tener una wallet conectada. El patrocinio no cuenta como
 * wallet: llega al poco de cargar y haría saltar el primer paso sin leerlo.
 * La cesta cuenta unidades, y cartGoal es cuántas la dan por llena (ver cartGoal).
 * Las recompensas tienen sus dos hitos: oferta publicada y cupón obtenido.
 * Además, el móvil sabe si no le queda ninguna oferta a la que aplicar (ya
 * tiene el cupón de todas las que cumple, o no se han podido cargar).
 */
export type TourFacts = {
  stage: Stage; wallet: boolean; cartCount: number; cartGoal: number;
  offerPublished: boolean; couponIssued: boolean; nothingToApply: boolean;
};
export type Milestone = Stage | 'wallet' | 'offerPublished' | 'couponIssued' | 'nothingToApply';

export type TourStep = {
  id: string;
  /** Qué se ve: la demo (caja y móvil) o el mercado. */
  view: 'demo' | 'market';
  /** Qué columna se enseña cuando la caja y el móvil no caben juntos. */
  side: 'store' | 'user';
  /** Lo que se resalta; lo demás se apaga. Vacío: la demo tal cual. */
  focus: readonly TourTarget[];
  /** Paso con acción: avanza solo cuando la demo llega a esto. */
  waitFor?: Milestone;
  /** La acción solo adelanta el paso: «Siguiente» no espera a que se haga. */
  optional?: boolean;
  /**
   * «Siguiente» deja de esperar al llegar a esto: antes de que la acción
   * termine, o porque ya no se puede hacer.
   */
  nextFrom?: Milestone;
  /**
   * El paso solo tiene sentido desde esta etapa: si la demo vuelve atrás (se
   * cierra la ventana de publicar sin publicar), el tour vuelve al paso anterior.
   */
  needs?: Stage;
  /** Al entrar, la página vuelve arriba del todo en vez de encuadrar lo resaltado. */
  top?: boolean;
  /** En el mercado: la pestaña de la inteligencia de mercado que abre el paso. */
  lab?: LabTab;
  art: ArtId;
};

/**
 * El tour va en dos partes, como la cabecera. Primero, solo mirando, los dos
 * pilares del Mercado: la inteligencia de mercado, en dos pestañas (la
 * actividad: qué se vende; y quién compra: lo que los clientes eligieron
 * compartir, en franjas), y el catálogo de ofertas. Después, la compra de la
 * que sale todo: la wallet (opcional, porque Aegis patrocina), la cesta,
 * cobrar (la tienda sella el recibo y demuestra que está en el registro, sin
 * pulsar nada más), el ticket en el móvil y publicar la señal. Publicar es un
 * solo paso: «Siguiente» se desbloquea en cuanto empieza la prueba, y el
 * paso avanza solo cuando llega la señal.
 * Luego la misma compra sirve de credencial: una tienda lee el informe del
 * agente y publica una oferta, y el cliente demuestra que la cumple.
 * Publicar la oferta y aplicar son obligatorios, como publicar la señal: si
 * la transacción falla, se reintenta. Para que aplicar no deje el tour sin
 * salida, «Siguiente» se desbloquea si al móvil no le queda ninguna oferta a
 * la que aplicar (la oferta de muestra de Bazar Olmo pide solo una compra
 * verificada en otra tienda, así que tras la compra del tour casi siempre
 * hay una). Canjear el cupón queda para la demo libre.
 */
export const TOURS = {
  tour: [
    { id: 'market', view: 'market', side: 'store', focus: ['market'], top: true, art: 'market', lab: 'pulse' },
    { id: 'buyers', view: 'market', side: 'store', focus: ['market'], top: true, art: 'buyers', lab: 'buyers' },
    { id: 'board', view: 'market', side: 'user', focus: ['board'], top: true, art: 'shelf' },
    { id: 'wallet', view: 'demo', side: 'store', focus: ['wallet'], waitFor: 'wallet', optional: true, top: true, art: 'wallet' },
    { id: 'addToCart', view: 'demo', side: 'store', focus: ['catalog'], waitFor: 'cart', art: 'cart' },
    { id: 'charge', view: 'demo', side: 'store', focus: ['basket'], waitFor: 'sealed', art: 'seal' },
    { id: 'ticket', view: 'demo', side: 'user', focus: ['phone'], waitFor: 'sharing', art: 'qr' },
    { id: 'share', view: 'demo', side: 'user', focus: ['sheet'], waitFor: 'sent', nextFrom: 'proving', needs: 'sharing', art: 'disclosure' },
    { id: 'offer', view: 'demo', side: 'store', focus: ['tools'], waitFor: 'offerPublished', art: 'offer' },
    { id: 'apply', view: 'demo', side: 'user', focus: ['offers'], waitFor: 'couponIssued', nextFrom: 'nothingToApply', art: 'coupon' },
    { id: 'explore', view: 'demo', side: 'store', focus: [], top: true, art: 'explore' },
  ],
} as const satisfies Record<string, readonly TourStep[]>;

export type TourId = keyof typeof TOURS;
export type TourStepIdOf<T extends TourId> = typeof TOURS[T][number]['id'];

/**
 * Cómo se pinta una zona en un paso: resaltada, apagada o sin cambios (sin
 * foco en el paso, o porque está dentro o alrededor de lo resaltado).
 */
export function focusState(step: TourStep, target: TourTarget): 'selected' | 'muted' | undefined {
  if (step.focus.length === 0) return undefined;
  if (step.focus.includes(target)) return 'selected';
  const parent = PARENT[target];
  const insideFocus = parent !== undefined && step.focus.includes(parent);
  const aroundFocus = step.focus.some(f => PARENT[f] === target);
  return insideFocus || aroundFocus ? undefined : 'muted';
}

/**
 * La pestaña de la inteligencia de mercado que se ve. En un paso del tour
 * que abre una, esa, o la que se haya elegido sin salir del paso; fuera del
 * tour, o en un paso que no abre ninguna, la de la URL.
 */
export function labTabShown(step: TourStep | null, picked: LabTab | null, fromUrl: LabTab): LabTab {
  if (step?.lab === undefined) return fromUrl;
  return picked ?? step.lab;
}

/** Si la demo ya ha hecho lo que pide el paso (un paso sin acción nunca lo está). */
export function isDone(step: TourStep, facts: TourFacts): boolean {
  return step.waitFor !== undefined && hasReached(step.waitFor, facts);
}

function hasReached(milestone: Milestone, facts: TourFacts): boolean {
  switch (milestone) {
    case 'wallet': return facts.wallet;
    case 'offerPublished': return facts.offerPublished;
    case 'couponIssued': return facts.couponIssued;
    case 'nothingToApply': return facts.nothingToApply;
    default: return reached(facts.stage, milestone);
  }
}

/**
 * Cuántos productos llevan del catálogo a cobrar: la primera venta enseña el
 * camino con uno y, a partir de la segunda, se puede llenar un poco la cesta.
 */
export function cartGoal(soldInTour: boolean): number {
  return soldInTour ? 3 : 1;
}

/**
 * Si el paso ya no pide nada más. En la cesta no basta con empezarla: hay que
 * llegar a su meta (o haber pasado ya a cobrar).
 */
export function isComplete(step: TourStep, facts: TourFacts): boolean {
  if (!isDone(step, facts)) return false;
  return step.waitFor !== 'cart' || facts.cartCount >= facts.cartGoal || reached(facts.stage, 'sealing');
}

/**
 * El paso avanza solo cuando la demo pasa a haber hecho lo que pide. Solo
 * con ese cambio: al volver atrás a un paso ya hecho, no rebota.
 */
export function advancesOn(step: TourStep, before: TourFacts, now: TourFacts): boolean {
  return isComplete(step, now) && !isComplete(step, before);
}

/** El paso retrocede cuando la demo deja la etapa que necesita (ver needs). */
export function retreatsOn(step: TourStep, before: TourFacts, now: TourFacts): boolean {
  return step.needs !== undefined && reached(before.stage, step.needs) && !reached(now.stage, step.needs);
}

/** El paso (desde 1) donde empieza una venta: a él vuelve «Nueva venta». */
export function saleStart(tour: TourId): number {
  return TOURS[tour].findIndex(s => s.id === 'addToCart') + 1;
}

/**
 * Si «Siguiente» espera a que se haga la acción del paso: las opcionales no
 * esperan, y las que tienen nextFrom, solo hasta llegar a él.
 */
export function blocksNext(step: TourStep, facts: TourFacts): boolean {
  if (step.waitFor === undefined || step.optional === true || isDone(step, facts)) return false;
  return step.nextFrom === undefined || !hasReached(step.nextFrom, facts);
}

/**
 * Cuánto espera el paso, en ms, desde que la demo hace lo que pide hasta
 * avanzar: unos segundos tras enviar la señal para ver cómo se suma al
 * agregado (sin esperar a que llegue: el mercado la recibe en directo).
 */
const ADVANCE_DELAY: Partial<Record<Milestone, number>> = { sent: 3500 };

export function advanceDelay(step: TourStep): number {
  return (step.waitFor && ADVANCE_DELAY[step.waitFor]) ?? 0;
}

/** Lo que ocupa algo en vertical: lo resaltado, o la parte de la ventana que no tapan cabecera ni panel. */
export type Span = { top: number; bottom: number };

/**
 * Cuánto bajar la página (en px; negativo, subir) para poner a la vista lo
 * resaltado, o null si ya se ve bien. Lo que cabe, con su margen alrededor,
 * se ve entero: si ya se ve no se mueve y si no se centra. Lo que no cabe se
 * enseña desde su principio, justo bajo la cabecera.
 */
export function revealScroll(target: Span, visible: Span, margin: number): number | null {
  const top = visible.top + margin;
  const bottom = visible.bottom - margin;
  if (target.bottom - target.top <= bottom - top) {
    if (target.top >= top && target.bottom <= bottom) return null;
    return (target.top + target.bottom) / 2 - (top + bottom) / 2;
  }
  const delta = target.top - top;
  return Math.abs(delta) < 2 ? null : delta;
}

export function parseStep(tour: TourId, param: string | undefined): number | null {
  return parsePosition(param, TOURS[tour].length);
}

const TOUR_PATH = /^\/tour(?:\/([^/]*))?$/;

/**
 * El tour de una ruta (/tour/3) y su paso, o null si la ruta no es de un
 * tour. Con un paso que no existe, el tour sí y el paso null.
 */
export function parseTourPath(pathname: string): { tour: TourId; index: number | null } | null {
  const match = TOUR_PATH.exec(pathname);
  if (!match) return null;
  return { tour: 'tour', index: parseStep('tour', match[1]) };
}
