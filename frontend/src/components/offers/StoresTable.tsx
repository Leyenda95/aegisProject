import { useState } from 'react';
import type { Lang } from '../../api.ts';
import { storeRows } from '../../demand.ts';
import type { Catalog } from '../../hooks/useCatalog.ts';
import { T } from '../../i18n.ts';
import { averageStars, storeName } from '../../offers.ts';
import { Badge, Source } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';
import { StoreMark } from './OfferBadges.tsx';
import styles from './Offers.module.css';

type Key = 'name' | 'offers' | 'applications' | 'rating' | 'reviews';

/**
 * El directorio público de tiendas: su registro, sus ofertas, las
 * solicitudes que suman y sus reseñas verificadas, ordenable por columna.
 * Una señal nunca dice en qué tienda se compró: de cada tienda solo se ven
 * sus ofertas y sus reseñas.
 */
export default function StoresTable({ lang, catalog, onFilterStore }: { lang: Lang; catalog: Catalog; onFilterStore: (publicKey: string) => void }) {
  const t = T[lang];
  const h = t.offersHub;
  const number = new Intl.NumberFormat(t.locale);
  const [sort, setSort] = useState<{ key: Key; dir: 1 | -1 }>({ key: 'applications', dir: -1 });

  const rows = storeRows(catalog.campaigns, catalog.stores).map(row => {
    const info = catalog.stores.find(s => s.publicKey === row.store);
    return { ...row, info, name: storeName(row.store, catalog.stores, lang), rating: row.reviews > 0 ? row.stars / row.reviews : 0 };
  });
  rows.sort((a, b) => (sort.key === 'name' ? a.name.localeCompare(b.name, t.locale) : a[sort.key] - b[sort.key]) * sort.dir);

  const cols: [Key, string, boolean][] = [
    ['name', h.factStore, false], ['offers', t.lab.tabs.offers, false], ['applications', h.factApplications, false],
    ['rating', h.rating, false], ['reviews', h.reviews, true],
  ];
  const toggle = (key: Key) => setSort(s => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === 'name' ? 1 : -1 }));

  return (
    <section className={lab.card}>
      <div className={lab.cardHead}><h3 className={lab.cardTitle}>{h.sections.stores}</h3></div>
      <div className={lab.tableWrap}>
        <table className={lab.table}>
          <thead>
            <tr>
              {cols.map(([key, label, optional]) => (
                <th
                  key={key} className={optional ? lab.optional : undefined}
                  aria-sort={sort.key === key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}
                >
                  <button type="button" onClick={() => toggle(key)}>
                    {label}{sort.key === key ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
                  </button>
                </th>
              ))}
              <th aria-hidden="true" />
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              const rating = averageStars(row.info, lang);
              return (
                <tr key={row.store}>
                  <td>
                    <StoreMark name={row.name} /> {row.name}
                    {row.info?.registered && <span className={`${lab.chip} ${lab.chipProven} ${lab.optional} ${styles.registered}`}>✓ {t.registryOk}</span>}
                  </td>
                  <td>{row.offers}</td>
                  <td>{number.format(row.applications)}</td>
                  <td>{rating ? `★ ${rating}` : <span className={lab.faint}>·</span>}</td>
                  <td className={lab.optional}>{number.format(row.reviews)}</td>
                  <td>
                    {row.offers > 0 && (
                      <button type="button" className={lab.btnSmall} onClick={() => onFilterStore(row.store)}>{h.seeOffers}</button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Source lang={lang} fields={['registeredStores', 'storeReviews', 'storeStars']}>
        <Badge kind="exact" lang={lang} />
        <span>{h.storesNote}</span>
      </Source>
    </section>
  );
}
