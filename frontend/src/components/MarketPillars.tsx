import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { Lang } from '../api.ts';
import { intentState, type DemoIntent, type Pillar } from '../marketPillars.ts';
import { useCatalog } from '../hooks/useCatalog.ts';
import { useTourStep } from '../story/tourFocus.ts';
import OffersHub from './offers/OffersHub.tsx';

/** Salir del catálogo hacia la demo; en el tour no se sale (lo lleva el paso). */
type Leave = ((intent: DemoIntent) => void) | undefined;

/**
 * Las dos partes del Mercado, una por pilar: el catálogo público de ofertas,
 * donde el cliente demuestra que cumple, y la inteligencia de mercado sobre
 * datos verificables (lo que llega por `children`, tal cual). Cuál se ve lo
 * decide quien la abre (DemoPage): fuera del tour, la entrada de la cabecera
 * (/market o /market?view=offers); en el tour, el paso.
 */
export default function MarketPillars({ lang, pillar, children }: { lang: Lang; pillar: Pillar; children: ReactNode }) {
  const step = useTourStep();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const leave: Leave = step ? undefined : intent => navigate('/demo', { state: intentState(intent) });

  return pillar === 'offers' ? <OffersHub lang={lang} catalog={catalog} onLeave={leave} /> : children;
}
