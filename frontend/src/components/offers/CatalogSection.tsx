import { useState } from 'react';
import { CATEGORY_LABELS, type Category, type History, type Lang } from '../../api.ts';
import type { Catalog } from '../../hooks/useCatalog.ts';
import { T } from '../../i18n.ts';
import { CATALOG_ROWS, type CatalogRow, type HubState } from '../../offersHub.ts';
import {
  catalogShelves, chosenShelf, featuredOffer, newestIds, visibleShelves, type CardPlace, type ShelfId,
} from '../../offerShelves.ts';
import { describeReward, storeName } from '../../offers.ts';
import lab from '../lab/Lab.module.css';
import CatalogActivity from './CatalogActivity.tsx';
import { PopFrame, useCatalogPop } from './CatalogPop.tsx';
import {
  CatalogContext, OfferActions, OfferCard, OfferConditions, OfferFace, SoonExpiry, StoreLine,
  useCatalogView, useChecks, useCornerTag, type CatalogItem, type CatalogView, type SheetMode,
} from './OfferCard.tsx';
import type { FlowActions } from './OfferFlow.tsx';
import OfferSheet from './OfferSheet.tsx';
import OfferShelf from './OfferShelf.tsx';
import styles from './Catalog.module.css';

type Props = {
  lang: Lang;
  catalog: Catalog;
  hub: HubState;
  set: (patch: Partial<HubState>) => void;
  history: History | undefined;
  /** Aplicar, publicar y canjear; sin esto (en el tour) solo se mira. */
  actions?: FlowActions;
};

// Con más de estas tarjetas, la fila lleva «Ver más».
const MORE_AFTER = 3;

const isRow = (id: ShelfId): id is CatalogRow => (CATALOG_ROWS as readonly string[]).includes(id);

/**
 * El catálogo, para el cliente, como en docs/maqueta-ofertas-streaming.html:
 * pastillas para ver una fila sola, la oferta destacada a lo ancho y, debajo,
 * las filas («Para ti», las 10 más pedidas, una por categoría, toda la
 * tienda) con las tarjetas en carrusel. Al pasar el ratón por una tarjeta se
 * despliega su panel (CatalogPop); al pulsarla, su ficha (OfferSheet).
 */
export default function CatalogSection({ lang, catalog, hub, set, history, actions }: Props) {
  const t = T[lang];
  const h = t.offersHub;
  const pop = useCatalogPop();
  const [mode, setMode] = useState<SheetMode>('offer');
  const now = Date.now();
  const ready = catalog.ready;

  const store = hub.store ? catalog.stores.find(s => s.id === hub.store) : undefined;
  const list = store ? catalog.offers.filter(o => o.campaign.store === store.publicKey) : catalog.offers;
  const shelves = catalogShelves(list, ready);
  const chosen = chosenShelf(hub.row, hub.category);
  const shown = visibleShelves(shelves, chosen);
  const featured = chosen === null ? featuredOffer(list, ready, now) : null;
  const sheetOffer = hub.offer !== null ? catalog.offers.find(o => o.campaign.id === hub.offer) : undefined;

  const openSheet = (id: string, next: SheetMode) => {
    pop.close(true);
    setMode(next);
    set({ offer: id });
  };
  const choose = (id: ShelfId | null) => {
    pop.close(true);
    if (id === null || id === chosen) set({ row: null, category: null });
    else if (isRow(id)) set({ row: id, category: null });
    else set({ row: null, category: id });
  };

  const view: CatalogView = {
    lang, stores: catalog.stores, entries: catalog.entries, ready, actions, now,
    top: new Set((shelves.find(s => s.id === 'top')?.offers ?? []).map(o => o.campaign.id)),
    newest: newestIds(catalog.offers),
    openSheet,
  };
  const title = (id: ShelfId) => (id === 'forYou' ? h.fit.label : id === 'top' ? h.topTen : id === 'whole' ? t.offerRewardWhole : CATEGORY_LABELS[lang][id as Category]);
  const card = (offer: CatalogItem, place: CardPlace) => (
    <OfferCard key={offer.campaign.id} offer={offer} place={place} hover={pop.cardHandlers({ offerId: offer.campaign.id, place })} />
  );

  return (
    <CatalogContext.Provider value={view}>
      <div className={styles.catalog}>
        <div className={styles.pills} role="group" aria-label={h.filterCategory}>
          <button type="button" className={styles.pill} aria-pressed={chosen === null} onClick={() => choose(null)}>{h.fit.all}</button>
          {shelves.map(s => (
            <button key={s.id} type="button" className={styles.pill} aria-pressed={chosen === s.id} onClick={() => choose(s.id)}>
              {s.id === 'top' ? h.tags.top : title(s.id)}
            </button>
          ))}
          {store && (
            <button type="button" className={styles.pill} aria-pressed="true" onClick={() => set({ store: null })}>
              {storeName(store.publicKey, catalog.stores, lang)} <span aria-hidden="true">×</span>
            </button>
          )}
        </div>

        {catalog.failed ? (
          <p className={lab.empty}>{t.offersLoadError}</p>
        ) : catalog.loaded && catalog.offers.length === 0 ? (
          <p className={lab.empty}>{t.offersEmpty}</p>
        ) : catalog.loaded && shown.length === 0 ? (
          <p className={lab.empty}>{h.noMatches}</p>
        ) : (
          <>
            {featured && <OfferHero offer={featured.offer} forYou={featured.forYou} />}
            <div className={styles.shelves}>
              {shown.map(shelf => {
                const grid = chosen !== null;
                return (
                  <OfferShelf
                    key={shelf.id} lang={lang} title={title(shelf.id)} grid={grid}
                    sub={shelf.id === 'forYou' ? h.privacy : undefined}
                    onMore={!grid && shelf.offers.length > MORE_AFTER ? () => { choose(shelf.id); window.scrollTo({ top: 0 }); } : undefined}
                  >
                    {shelf.offers.map((offer, i) => (shelf.id === 'top' && !grid ? (
                      <div key={offer.campaign.id} className={styles.rank}>
                        <span className={styles.rankN} aria-hidden="true">{i + 1}</span>
                        {card(offer, shelf.id)}
                      </div>
                    ) : card(offer, shelf.id)))}
                  </OfferShelf>
                );
              })}
            </div>
          </>
        )}

        <CatalogActivity lang={lang} catalog={catalog} redeemed={history?.ledger ? Number(history.ledger.couponsRedeemed) : null} onOpen={id => openSheet(id, 'offer')} />
      </div>

      {pop.entries.map(entry => {
        const offer = catalog.offers.find(o => o.campaign.id === entry.offerId);
        if (!offer) return null;
        return (
          <PopFrame
            key={entry.key} entry={entry} onRemoved={pop.removed} onMouseLeave={pop.popLeave(entry)}
            face={<PopFace offer={offer} place={entry.place} />}
          >
            <PopBody offer={offer} />
          </PopFrame>
        );
      })}

      {sheetOffer && (
        <OfferSheet
          offer={sheetOffer} mode={mode} pending={catalog.matches?.[sheetOffer.campaign.id]?.pending ?? null}
          sameStore={catalog.offers.filter(o => o.campaign.store === sheetOffer.campaign.store)}
          onClose={() => { setMode('offer'); set({ offer: null }); }}
        />
      )}
    </CatalogContext.Provider>
  );
}

/** La imagen ampliada del panel: lleva a la ficha. */
function PopFace({ offer, place }: { offer: CatalogItem; place: CardPlace }) {
  const { lang, stores, openSheet } = useCatalogView();
  const tag = useCornerTag(offer, place);
  return (
    <button type="button" className={styles.popFace} tabIndex={-1} aria-label={T[lang].offersHub.openSheet} onClick={() => openSheet(offer.campaign.id, 'offer')}>
      <OfferFace lang={lang} campaign={offer.campaign} stores={stores} tag={tag} />
    </button>
  );
}

/**
 * El cuerpo del panel: la tienda en pequeño, los requisitos con si los
 * cumple (lo principal) y, abajo, los botones. El descuento ya está en la imagen.
 */
function PopBody({ offer }: { offer: CatalogItem }) {
  const checks = useChecks(offer.campaign);
  return (
    <>
      <div className={styles.meta}>
        <StoreLine campaign={offer.campaign} />
        <SoonExpiry campaign={offer.campaign} />
      </div>
      <OfferConditions offer={offer} checks={checks} />
      <OfferActions offer={offer} brief />
    </>
  );
}

/**
 * La oferta destacada, arriba y a lo ancho: la imagen grande y encima, a la
 * izquierda, «Para ti» (o «Destacada»), el descuento, qué ofrece, la tienda,
 * los requisitos con su estado y los botones.
 */
function OfferHero({ offer, forYou }: { offer: CatalogItem; forYou: boolean }) {
  const { lang, stores } = useCatalogView();
  const t = T[lang];
  const tag = useCornerTag(offer, 'hero');
  const checks = useChecks(offer.campaign);
  const { campaign } = offer;
  return (
    <section className={styles.hero} aria-label={forYou ? t.offersHub.fit.label : t.offersHub.featured}>
      <OfferFace lang={lang} campaign={campaign} stores={stores} tag={tag} text={false} className={styles.heroFace} />
      <div className={styles.heroTxt}>
        <span className={styles.heroEyebrow}>{forYou ? t.offersHub.fit.label : t.offersHub.featured}</span>
        <span className={styles.heroDisc}>{t.offerDiscount(campaign.discount)}</span>
        <span className={styles.heroWhat}>{describeReward(campaign.reward, lang)}</span>
        <StoreLine campaign={campaign} />
        <OfferConditions offer={offer} checks={checks} />
        <OfferActions offer={offer} />
      </div>
    </section>
  );
}
