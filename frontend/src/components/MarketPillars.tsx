import { useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { Lang } from '../api.ts';
import { T } from '../i18n.ts';
import {
  PILLAR_PARAM, catalogFigures, intentState, pillarForStep, pillarFromParam, withPillar,
  type DemoIntent, type Pillar,
} from '../marketPillars.ts';
import { useCatalog } from '../hooks/useCatalog.ts';
import { useChain } from '../app/ChainProvider.tsx';
import Icon from '../story/Icon.tsx';
import { useTourStep } from '../story/tourFocus.ts';
import OffersHub from './offers/OffersHub.tsx';
import styles from './MarketPillars.module.css';
import VerifiedMark from './VerifiedMark.tsx';

/** Salir del catálogo hacia la demo; en el tour no se sale (lo lleva el paso). */
type Leave = ((intent: DemoIntent) => void) | undefined;

/**
 * El Mercado en dos partes, una por pilar: el catálogo público de ofertas,
 * donde el cliente demuestra que cumple, y la inteligencia de mercado sobre
 * datos verificables (lo que llega por `children`, tal cual), con un
 * selector arriba que enseña las dos a la vez con su cifra. Fuera del tour
 * se abre la inteligencia de mercado, y el catálogo con /market?view=offers;
 * en el tour la parte la pone el paso, y quien lo sigue puede cambiarla
 * mientras dura ese paso.
 */
export default function MarketPillars({ lang, children }: { lang: Lang; children: ReactNode }) {
  const t = T[lang];
  const { state } = useChain();
  const step = useTourStep();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const catalog = useCatalog();
  const figures = catalogFigures(catalog.offers);
  const number = new Intl.NumberFormat(t.locale);

  const [picked, setPicked] = useState<{ step: string; pillar: Pillar } | null>(null);
  const pillar = !step ? pillarFromParam(params.get(PILLAR_PARAM))
    : picked?.step === step.id ? picked.pillar : pillarForStep(step.focus);

  function choose(next: Pillar) {
    if (step) setPicked({ step: step.id, pillar: next });
    else setParams(prev => withPillar(prev, next), { replace: true });
  }

  const leave: Leave = step ? undefined : intent => navigate('/demo', { state: intentState(intent) });

  return (
    <>
      <div className={styles.pillars} role="group" aria-label={t.tabMarket}>
        <button type="button" className={styles.pillar} aria-pressed={pillar === 'insights'} onClick={() => choose('insights')}>
          <span className={styles.pillarIcon} aria-hidden="true"><Icon id="chart" /></span>
          <span className={styles.pillarName}>{t.insightsTitle}</span>
          <span className={styles.pillarCaption}>{t.lab.stats.units}</span>
          <span className={styles.pillarFigure}>{state && number.format(Number(state.totalSignals))}</span>
        </button>
        <button type="button" className={styles.pillar} aria-pressed={pillar === 'offers'} onClick={() => choose('offers')}>
          <span className={styles.pillarIcon} aria-hidden="true"><TagIcon /></span>
          <span className={styles.pillarName}>{t.marketOffers}</span>
          <span className={styles.pillarCaption}>{t.campaignList}</span>
          <span className={styles.pillarFigure}>{catalog.loaded && number.format(figures.total)}</span>
          {/* Las ofertas en las que este cliente puede hacer algo: lo sabe solo su dispositivo. */}
          {catalog.ready && figures.forYou > 0 && (
            <span className={styles.pillarBadge}><VerifiedMark className={styles.badgeMark} /> {figures.forYou}</span>
          )}
        </button>
      </div>

      {pillar === 'offers' ? <OffersHub lang={lang} catalog={catalog} onLeave={leave} /> : children}
    </>
  );
}

// Iconos de línea con el trazo de los del recorrido (story/Icon.tsx): tamaño del font-size y color del texto.
const LINE = {
  viewBox: '0 0 24 24', width: '1em', height: '1em', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.75, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true,
} as const;

/** Etiqueta de precio, la misma de la pestaña Ofertas del móvil. */
function TagIcon() {
  return (
    <svg {...LINE}>
      <path d="M3 12V4h8l10 10-8 8z" />
      <path d="M7.5 8.5h.01" />
    </svg>
  );
}
