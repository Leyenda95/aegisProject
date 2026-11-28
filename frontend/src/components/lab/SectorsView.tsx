import type { Category, Lang } from '../../api.ts';
import { offersBySubcategory } from '../../demand.ts';
import { T } from '../../i18n.ts';
import type { LabState } from '../../lab.ts';
import { sectorRows } from '../../sectors.ts';
import MarketMap, { MapScale } from './MarketMap.tsx';
import SectorTable from './SectorTable.tsx';
import { Badge, Source } from './parts.tsx';
import type { LabData } from './useLabData.ts';
import styles from './Lab.module.css';

/**
 * Sectores: el mercado desglosado por categoría y subcategoría. Arriba, el
 * mapa (tamaño por unidades, color por variación); debajo, la tabla con
 * varios periodos a la vez y las ofertas activas de cada subcategoría.
 */
export default function SectorsView({ lang, lab, data: labData, onPick, sparks }: {
  lang: Lang;
  lab: LabState;
  data: LabData;
  onPick: (category: Category) => void;
  sparks?: Partial<Record<string, readonly number[]>>;
}) {
  const t = T[lang];
  const { data, stale, short, campaigns, campaignsLoaded } = labData;
  if (!data) return <section className={styles.card}><p className={styles.empty}>{t.marketLoading}</p></section>;
  const rows = sectorRows(data, lab.compare ? short : {});
  const shown = lab.compare ? rows : rows.map(r => ({ ...r, change: null, subcategories: r.subcategories.map(s => ({ ...s, change: null })) }));
  const offers = offersBySubcategory(campaigns, Date.now());
  return (
    <>
      <section className={styles.card}>
        <div className={styles.cardHead}>
          <h2 className={styles.cardTitle}>{t.lab.marketMap}</h2>
          {lab.compare && <MapScale />}
        </div>
        <MarketMap lang={lang} rows={shown} category={lab.category} range={lab.range} compare={lab.compare} onPick={onPick} stale={stale} />
        <Source lang={lang} fields={['signals*']}><Badge kind="proven" lang={lang} /></Source>
      </section>
      <section className={styles.card}>
        <div className={styles.cardHead}><h2 className={styles.cardTitle}>{t.lab.tabs.sectors}</h2></div>
        <SectorTable
          lang={lang} rows={shown} category={lab.category} stale={stale} sparks={sparks}
          offers={campaignsLoaded ? sub => offers[sub] ?? 0 : undefined}
        />
        <Source lang={lang} fields={['signals*', 'campaigns']}><Badge kind="proven" lang={lang} /></Source>
      </section>
    </>
  );
}
