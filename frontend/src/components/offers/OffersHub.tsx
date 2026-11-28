import { useSearchParams } from 'react-router';
import type { Lang } from '../../api.ts';
import { cx } from '../../cx.ts';
import type { Catalog } from '../../hooks/useCatalog.ts';
import { useHistory } from '../../hooks/useHistory.ts';
import { T } from '../../i18n.ts';
import { labFromParams } from '../../lab.ts';
import type { DemoIntent } from '../../marketPillars.ts';
import { HUB_SECTIONS as SECTIONS, hubFromParams, withHub, type HubState } from '../../offersHub.ts';
import { useTourFocus } from '../../story/tourFocus.ts';
import { ChainBand, LockIcon } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';
import { useApplyOffer } from '../../hooks/useApplyOffer.ts';
import { useProofPreference } from '../../hooks/useProofPreference.ts';
import CatalogSection from './CatalogSection.tsx';
import MyCoupons from './MyCoupons.tsx';
import StoreDesk from './StoreDesk.tsx';
import StoresTable from './StoresTable.tsx';
import type { FlowActions } from './OfferFlow.tsx';
import styles from './Offers.module.css';

type Props = {
  lang: Lang;
  catalog: Catalog;
  /** Salir hacia la demo (el móvil, las herramientas de tienda); sin esto, en el tour, solo se mira. */
  onLeave?: (intent: DemoIntent) => void;
};

/**
 * El catálogo de ofertas, la otra parte del Mercado: presentación con dos
 * bandas (lo público de la cadena y lo privado del dispositivo), las
 * secciones y la elegida. Lo elegido va en la URL para poder enlazar una
 * vista concreta (ver offersHub.ts).
 */
export default function OffersHub({ lang, catalog, onLeave }: Props) {
  const t = T[lang];
  const [params, setParams] = useSearchParams();
  const hub = hubFromParams(params);
  const range = labFromParams(params).range;
  const history = useHistory(range).data;
  const set = (patch: Partial<HubState>) => setParams(prev => withHub(prev, patch), { replace: true });
  const section = hub.section;
  const openCoupons = catalog.coupons.filter(c => !c.redeemedAt).length;
  // Aplicar, ver el cupón y reseñar se hacen aquí mismo: el dispositivo es este navegador.
  const proof = useProofPreference();
  const applier = useApplyOffer(lang, proof);
  const actions: FlowActions | undefined = onLeave && {
    applier, proof, onLeave, onRedeem: () => set({ section: 'store', offer: null }),
  };
  const filterStore = (publicKey: string) => {
    set({ section: 'catalog', store: catalog.stores.find(s => s.publicKey === publicKey)?.id ?? null, offer: null });
  };
  const open = (id: string) => {
    set({ section: 'catalog', offer: id, list: 'cards' });
    if (window.matchMedia('(max-width: 1100px)').matches) window.scrollTo({ top: 0 });
  };

  return (
    <section className={styles.hub} data-tour={useTourFocus('board')}>
      <div className={lab.intro}>
        <div>
          <p className={styles.eyebrow}>{t.offersHub.eyebrow}</p>
          <h2 className={lab.title}>{t.marketOffers}</h2>
          <p className={lab.lead}>{t.marketIntro}</p>
        </div>
        <div className={styles.bands}>
          <ChainBand lang={lang} />
          <div className={lab.chain}>
            <span className={styles.priv}><LockIcon /> {t.phonePrivate}</span>
            <span>{t.offersHub.devicePurchases} <b className={styles.bandValue}>{catalog.entries.length}</b></span>
            <span>{t.offersHub.deviceCoupons} <b className={styles.bandValue}>{catalog.coupons.length}</b></span>
          </div>
        </div>
      </div>

      {(
        <div className={lab.tabs} role="tablist">
          {SECTIONS.map(id => (
            <button
              key={id} type="button" role="tab" aria-selected={section === id}
              className={cx(lab.tab, id === 'store' && styles.tabRole)}
              onClick={() => set({ section: id, offer: null })}
            >
              {t.offersHub.sections[id]}
              {id === 'mine' && openCoupons > 0 && <span className={styles.count}>{openCoupons}</span>}
            </button>
          ))}
        </div>
      )}

      <div className={lab.view} role="tabpanel">
        {section === 'catalog' && (
          <CatalogSection
            lang={lang} catalog={catalog} hub={hub} set={set} history={history} range={range}
            actions={actions} onOpen={open} onFilterStore={filterStore}
          />
        )}
        {section === 'mine' && <MyCoupons lang={lang} catalog={catalog} onOpen={open} actions={actions} />}
        {section === 'stores' && <StoresTable lang={lang} catalog={catalog} onFilterStore={filterStore} />}
        {section === 'store' && <StoreDesk lang={lang} catalog={catalog} history={history} onOpen={open} readOnly={!onLeave} />}
      </div>
    </section>
  );
}
