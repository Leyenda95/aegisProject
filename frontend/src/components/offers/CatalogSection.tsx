import type { ReactNode } from 'react';
import { CATEGORIES, CATEGORY_LABELS, type Category, type History, type Lang, type TimeRange } from '../../api.ts';
import type { Catalog } from '../../hooks/useCatalog.ts';
import { T } from '../../i18n.ts';
import { filterOffers, hubFigures, sortCatalog } from '../../offerCatalog.ts';
import { CATALOG_SORTS, FITS, LIST_MODES, type HubState } from '../../offersHub.ts';
import { storeName } from '../../offers.ts';
import type { StoreId } from '../../rewards.ts';
import { Badge } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';
import CatalogActivity from './CatalogActivity.tsx';
import OfferCard from './OfferCard.tsx';
import OfferFlow, { type FlowActions } from './OfferFlow.tsx';
import OfferSheet from './OfferSheet.tsx';
import OfferTable from './OfferTable.tsx';
import styles from './Offers.module.css';

type Props = {
  lang: Lang;
  catalog: Catalog;
  hub: HubState;
  set: (patch: Partial<HubState>) => void;
  history: History | undefined;
  range: TimeRange;
  /** Aplicar, publicar y canjear; sin esto (en el tour) solo se mira. */
  actions?: FlowActions;
  onOpen: (id: string) => void;
  onFilterStore: (publicKey: string) => void;
};

/**
 * El catálogo: cifras arriba, la fila de filtros y, en tarjetas, la lista
 * con la ficha de la oferta elegida al lado (en escritorio siempre hay una:
 * la primera de la lista); en tabla, el catálogo como explorador.
 */
export default function CatalogSection({ lang, catalog, hub, set, history, range, actions, onOpen: open, onFilterStore: filterStore }: Props) {
  const t = T[lang];
  const h = t.offersHub;
  const number = new Intl.NumberFormat(t.locale);
  const percent = new Intl.NumberFormat(t.locale, { style: 'percent', maximumFractionDigits: 0 });
  const figures = hubFigures(catalog.offers, catalog.stores, Date.now());
  const ledger = history?.ledger ?? null;
  const registered = ledger ? Number(ledger.stores) : catalog.stores.filter(s => s.registered).length;
  const storeKey = hub.store ? catalog.stores.find(s => s.id === hub.store)?.publicKey ?? null : null;

  // Sin el estado de cada oferta para este cliente (aún comparando sus compras), el filtro «Para ti» no deja ninguna.
  const ready = catalog.ready;
  const list = ready || hub.fit === 'all'
    ? sortCatalog(filterOffers(catalog.offers, { fit: hub.fit, category: hub.category, storeKey }), hub.sort)
    : [];
  const chosen = hub.offer !== null ? catalog.offers.find(o => o.campaign.id === hub.offer) : undefined;
  // La elegida por defecto, la primera de la lista, solo cuando el orden ya no depende de un estado por calcular.
  const selected = chosen ?? (ready ? list[0] : undefined);


  const redeemed = ledger ? Number(ledger.couponsRedeemed) : null;
  const issued = ledger ? Number(ledger.couponsIssued) : 0;

  return (
    <>
      {catalog.loaded && (
        <div className={lab.kpis}>
          <Kpi label={t.lab.stats.offers} value={number.format(figures.active)} foot={h.ofStores(figures.publishing)} />
          <Kpi label={h.stats.publishing} value={number.format(figures.publishing)} foot={h.ofRegistered(registered)} />
          <Kpi label={t.lab.stats.applications} value={number.format(figures.applications)} foot={h.perCoupon} />
          {redeemed !== null && (
            <Kpi label={t.lab.stats.redeemed} value={number.format(redeemed)} foot={issued > 0 ? h.ofIssued(percent.format(redeemed / issued)) : ''} />
          )}
          <Kpi label={h.stats.reviews} value={number.format(figures.reviews)} foot={h.ofStores(catalog.stores.length)} />
          <Kpi label={h.stats.forYou} value={ready ? number.format(figures.forYou) : '·'} foot={<Badge kind="device" lang={lang} />} you />
        </div>
      )}

      <div className={styles.toolbar}>
        <div className={lab.seg} role="group" aria-label={h.fit.label}>
          {FITS.map(fit => (
            <button key={fit} type="button" aria-pressed={hub.fit === fit} onClick={() => set({ fit, offer: null })}>{h.fit[fit]}</button>
          ))}
        </div>
        <label className={lab.field}>
          {h.filterCategory}
          <select className={lab.select} value={hub.category ?? ''} onChange={e => set({ category: (e.target.value || null) as Category | null, offer: null })}>
            <option value="">{h.fit.all}</option>
            {CATEGORIES.filter(c => c !== 'other').map(c => <option key={c} value={c}>{CATEGORY_LABELS[lang][c]}</option>)}
          </select>
        </label>
        <label className={lab.field}>
          {h.filterStore}
          <select className={lab.select} value={hub.store ?? ''} onChange={e => set({ store: (e.target.value || null) as StoreId | null, offer: null })}>
            <option value="">{h.fit.all}</option>
            {catalog.stores.map(s => <option key={s.id} value={s.id}>{storeName(s.publicKey, catalog.stores, lang)}</option>)}
          </select>
        </label>
        <label className={lab.field}>
          {h.sort.label}
          <select className={lab.select} value={hub.sort} onChange={e => set({ sort: e.target.value as HubState['sort'] })}>
            {CATALOG_SORTS.map(sort => <option key={sort} value={sort}>{h.sort[sort]}</option>)}
          </select>
        </label>
        <span className={styles.push}>
          <span className={lab.seg} role="group">
            {LIST_MODES.map(mode => (
              <button key={mode} type="button" aria-pressed={hub.list === mode} onClick={() => set({ list: mode })}>
                {mode === 'cards' ? h.cards : t.lab.table}
              </button>
            ))}
          </span>
        </span>
      </div>

      {catalog.failed ? (
        <p className={lab.empty}>{t.offersLoadError}</p>
      ) : catalog.loaded && catalog.offers.length === 0 ? (
        <p className={lab.empty}>{t.offersEmpty}</p>
      ) : hub.list === 'table' ? (
        <OfferTable lang={lang} offers={list} stores={catalog.stores} ready={ready} onOpen={open} />
      ) : (
        <div className={styles.split} data-open={hub.offer !== null}>
          <div className={styles.colList}>
            <ul className={styles.offers}>
              {list.map(({ campaign, status }) => (
                <li key={campaign.id}>
                  <OfferCard
                    lang={lang} campaign={campaign} stores={catalog.stores} status={ready ? status : undefined}
                    selected={selected?.campaign.id === campaign.id} onOpen={() => open(campaign.id)}
                  />
                </li>
              ))}
              {ready && list.length === 0 && <li className={lab.empty}>{h.noMatches}</li>}
            </ul>
            <CatalogActivity lang={lang} catalog={catalog} redeemed={redeemed} onOpen={open} />
          </div>
          {selected ? (
            <OfferSheet
              key={selected.campaign.id}
              lang={lang} offer={selected} ready={ready} campaigns={catalog.campaigns} stores={catalog.stores} entries={catalog.entries}
              history={history} range={range}
              onBack={() => set({ offer: null })} onOpen={open} onFilterStore={filterStore}
              flow={(
                <OfferFlow
                  lang={lang} offer={selected} ready={ready} stores={catalog.stores} entries={catalog.entries} actions={actions}
                  pending={catalog.matches?.[selected.campaign.id]?.pending ?? null}
                />
              )}
            />
          ) : (
            <section className={`${lab.card} ${styles.sheet}`}><p className={lab.empty}>{h.pick}</p></section>
          )}
        </div>
      )}
    </>
  );
}

function Kpi({ label, value, foot, you }: { label: string; value: string; foot: ReactNode; you?: boolean }) {
  return (
    <div className={`${lab.kpi} ${you ? styles.kpiYou : ''}`}>
      <div className={lab.kpiLabel}>{label}</div>
      <div className={lab.kpiValue}>{value}</div>
      <div className={lab.kpiFoot}><span>{foot}</span></div>
    </div>
  );
}
