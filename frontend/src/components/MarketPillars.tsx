import { useState, type CSSProperties, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import type { Lang } from '../api.ts';
import { cx } from '../cx.ts';
import { T } from '../i18n.ts';
import { useSyncedCoupons } from '../coupons.ts';
import {
  PILLAR_PARAM, catalogFigures, intentState, monogram, pillarForStep, pillarFromParam, withPillar,
  type DemoIntent, type Pillar,
} from '../marketPillars.ts';
import { offersWithStatus, useOfferMatches } from '../offerMatches.ts';
import { averageStars, describeCondition, describeReward, storeName, type OfferStatus } from '../offers.ts';
import { getCampaigns, getStores, type CampaignJSON, type DemoStore } from '../rewards.ts';
import { useVault } from '../vault.ts';
import { useChain } from '../app/ChainProvider.tsx';
import Art from '../story/art/Art.tsx';
import Icon from '../story/Icon.tsx';
import { useTourFocus, useTourStep } from '../story/tourFocus.ts';
import styles from './MarketPillars.module.css';
import VerifiedMark from './VerifiedMark.tsx';

const REFRESH_MS = 15_000;

/**
 * Las ofertas publicadas con el estado de cada una para este cliente. Hace
 * las mismas consultas que la pestaña Ofertas del móvil, con su misma clave
 * (GET /campaigns, GET /stores y, si hay cupones sin canjear, GET
 * /coupon-status), y el estado lo calcula este dispositivo con sus tickets y
 * cupones (offerMatches.ts): del móvil no sale nada.
 */
function useCatalog() {
  const { contractAddress } = useChain();
  const entries = useVault();
  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, refetchInterval: REFRESH_MS, enabled: !!contractAddress });
  const list = campaigns.data ?? [];
  const matches = useOfferMatches(list, entries);
  const coupons = useSyncedCoupons();
  return {
    offers: offersWithStatus(list, matches.data, coupons, Date.now()),
    stores: stores.data ?? [],
    loaded: campaigns.isSuccess,
    failed: campaigns.isError,
  };
}

type Catalog = ReturnType<typeof useCatalog>;
type Figures = ReturnType<typeof catalogFigures>;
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
          {figures.forYou > 0 && (
            <span className={styles.pillarBadge}><VerifiedMark className={styles.badgeMark} /> {figures.forYou}</span>
          )}
        </button>
      </div>

      {pillar === 'offers' ? <OffersShowcase lang={lang} catalog={catalog} figures={figures} onLeave={leave} /> : children}
    </>
  );
}

/**
 * El catálogo de ofertas como parte propia del Mercado: un cartel que dice
 * qué es (con el dibujo del recibo que hace de credencial), las ofertas de
 * todas las tiendas como tickets, primero las que este cliente cumple, y al
 * final la invitación a la tienda a publicar la suya. Aquí no se aplica: los
 * botones llevan a la pestaña Ofertas del móvil y a las herramientas de
 * tienda.
 */
function OffersShowcase({ lang, catalog, figures, onLeave }: { lang: Lang; catalog: Catalog; figures: Figures; onLeave: Leave }) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);

  return (
    <section className={styles.showcase} data-tour={useTourFocus('board')}>
      <div className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.eyebrow}>{t.marketOffers}</p>
          <h2 className={styles.heroTitle}>{t.story.intro.rewards.title}</h2>
          <p className={styles.heroLead}>{t.offersIntro}</p>
          {catalog.loaded && (
            <div className={styles.heroStats}>
              <span className={styles.heroFigure}>{number.format(figures.total)}</span>
              <span className={styles.heroCaptions}>
                <span className={styles.heroCaption}>{t.campaignList}</span>
                {figures.applications > 0 && <span className={styles.heroNote}>{t.offerApplications(figures.applications)}</span>}
              </span>
            </div>
          )}
          {/* Las tiendas que publican, cuando ya se sabe su nombre. */}
          {catalog.stores.length > 0 && figures.stores.length > 0 && (
            <ul className={styles.shops}>
              {figures.stores.map(key => {
                const name = storeName(key, catalog.stores, lang);
                return (
                  <li key={key} className={styles.shopChip}>
                    <span className={styles.monogram} aria-hidden="true">{monogram(name)}</span>
                    {name}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Art id="credential" className={styles.heroArt} />
      </div>

      {catalog.failed ? (
        <p className={styles.empty}>{t.offersLoadError}</p>
      ) : (
        <ul className={styles.list}>
          {catalog.loaded && catalog.offers.length === 0 && <li className={styles.empty}>{t.offersEmpty}</li>}
          {catalog.offers.map(({ campaign, status }, index) => (
            <OfferTicket key={campaign.id} lang={lang} campaign={campaign} status={status} stores={catalog.stores} index={index} onLeave={onLeave} />
          ))}
          {onLeave && (
            <li className={styles.publish}>
              <span className={styles.publishIcon} aria-hidden="true"><Icon id="cart" /></span>
              <p className={styles.publishText}>{t.campaignIntro}</p>
              <button type="button" className={styles.cta} onClick={() => onLeave('createOffer')}>
                {t.campaignTitle}<GoIcon />
              </button>
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

type TicketProps = {
  lang: Lang;
  campaign: CampaignJSON;
  status: OfferStatus;
  stores: DemoStore[];
  /** Posición en la lista: los tickets entran uno detrás de otro. */
  index: number;
  onLeave: Leave;
};

/**
 * Una oferta como ticket: arriba, la tienda y lo que da; bajo el corte, lo
 * que hay que demostrar y cómo está para este cliente, con los mismos
 * estados y textos que la pestaña Ofertas. Con el cupón ya en la mano, la
 * parte de arriba pasa a ser el cupón de la intro: oscuro, con el descuento
 * en oro.
 */
function OfferTicket({ lang, campaign, status, stores, index, onLeave }: TicketProps) {
  const t = T[lang];
  const store = stores.find(s => s.publicKey === campaign.store);
  const name = storeName(campaign.store, stores, lang);
  const rating = averageStars(store, lang);
  const met = status === 'eligible' || status === 'coupon';
  const done = status === 'redeemed' || status === 'expired';

  return (
    <li
      className={cx(styles.ticket, met && styles.ticketMet, status === 'coupon' && styles.ticketCoupon, done && styles.ticketDone)}
      style={{ '--i': index } as CSSProperties}
    >
      <div className={styles.ticketHead}>
        <div className={styles.shop}>
          <span className={styles.monogram} aria-hidden="true">{monogram(name)}</span>
          <span className={styles.shopName}>
            {name}
            {rating && <span className={styles.rating}><span aria-hidden="true">★</span> {t.storeRating(rating, store?.reviews ?? 0)}</span>}
          </span>
        </div>
        <p className={styles.discount}>{t.offerDiscount(campaign.discount)}</p>
        <p className={styles.reward}>{describeReward(campaign.reward, lang)}</p>
      </div>

      <div className={styles.cut} aria-hidden="true" />

      <div className={styles.ticketBody}>
        <div className={styles.proveLabel}>{t.offerProve}</div>
        <ul className={styles.clauses}>
          {describeCondition(campaign.condition, lang).map(clause => <li key={clause}>{clause}</li>)}
        </ul>

        {status === 'eligible' && (
          <div className={styles.status}>
            <p className={styles.met}><VerifiedMark draw /> {t.offerEligible}</p>
            <p className={styles.hidden}>{t.offerHidden}</p>
            {onLeave && (
              <button type="button" className={styles.cta} onClick={() => onLeave('offers')}>{t.offerApply}<GoIcon /></button>
            )}
          </div>
        )}
        {status === 'coupon' && (
          <div className={styles.status}>
            <p className={styles.met}><VerifiedMark draw /> {t.offerCouponReady}</p>
            {onLeave && (
              <button type="button" className={styles.cta} onClick={() => onLeave('offers')}>{t.offerShowCoupon}<GoIcon /></button>
            )}
          </div>
        )}
        {status === 'redeemed' && (
          <div className={styles.status}>
            <p className={styles.met}><VerifiedMark /> {t.offerRedeemed}</p>
          </div>
        )}
        {status === 'publishFirst' && <p className={styles.note}>{t.offerPublishFirst}</p>}
        {status === 'notYet' && <p className={styles.note}>{t.offerNotYet}</p>}
        {status === 'expired' && <p className={styles.note}>{t.offerExpired}</p>}
        {campaign.applications > 0 && <p className={styles.applications}>{t.offerApplications(campaign.applications)}</p>}
      </div>
    </li>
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

/** Flecha de "esto te lleva a otro sitio" en los botones que salen del catálogo. */
function GoIcon() {
  return (
    <svg {...LINE}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  );
}
