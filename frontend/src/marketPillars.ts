// Lógica pura de los dos pilares del Mercado (ver components/MarketPillars.tsx):
// el catálogo público de ofertas y la inteligencia de mercado (los contadores
// públicos). Sin red ni React: qué parte está abierta, las cifras del
// catálogo y a dónde lleva cada botón.
import type { OfferStatus } from './offers.ts';

/** Las dos partes del Mercado: una por pilar. */
export type Pillar = 'offers' | 'insights';

export const PILLAR_PARAM = 'view';

/** Fuera del tour, la parte abierta va en la URL (/market?view=offers); sin nada, la inteligencia de mercado. */
export function pillarFromParam(param: string | null): Pillar {
  return param === 'offers' ? 'offers' : 'insights';
}

/**
 * En el tour la decide el paso: el que resalta el catálogo (board) lo abre;
 * el que resalta los datos del Mercado (market), la inteligencia de mercado.
 */
export function pillarForStep(focus: readonly string[]): Pillar {
  return focus.includes('board') ? 'offers' : 'insights';
}

/** Los parámetros de la URL con la parte elegida (solo la que no va por defecto); lo demás se conserva. */
export function withPillar(search: URLSearchParams, pillar: Pillar): URLSearchParams {
  const next = new URLSearchParams(search);
  if (pillar === 'offers') next.set(PILLAR_PARAM, 'offers');
  else next.delete(PILLAR_PARAM);
  return next;
}

/**
 * Las cifras del catálogo: cuántas ofertas hay, cuántas solicitudes suman,
 * en cuántas puede hacer algo este cliente (aplicar o enseñar su cupón) y
 * qué tiendas publican, cada una una vez y en el orden en que salen.
 */
export function catalogFigures(
  offers: readonly { campaign: { store: string; applications: number }; status: OfferStatus }[],
): { total: number; applications: number; forYou: number; stores: string[] } {
  return {
    total: offers.length,
    applications: offers.reduce((sum, o) => sum + o.campaign.applications, 0),
    forYou: offers.filter(o => o.status === 'eligible' || o.status === 'coupon').length,
    stores: [...new Set(offers.map(o => o.campaign.store))],
  };
}

/** Las iniciales de una tienda para su insignia: «Bazar Olmo» es BO; con una sola palabra, su inicial. */
export function monogram(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join('');
}

/**
 * A qué va quien sale del catálogo hacia la demo: a la pestaña Ofertas del
 * móvil (aplicar, enseñar el cupón), a sus tickets (publicar la señal de una
 * compra) o al formulario de crear una oferta. Va en el estado de la
 * navegación, no en la URL.
 */
export type DemoIntent = 'offers' | 'publish' | 'createOffer';

export function intentState(intent: DemoIntent): { aegisIntent: DemoIntent } {
  return { aegisIntent: intent };
}

export function demoIntent(state: unknown): DemoIntent | null {
  const intent = (state as { aegisIntent?: unknown } | null)?.aegisIntent;
  return intent === 'offers' || intent === 'publish' || intent === 'createOffer' ? intent : null;
}
