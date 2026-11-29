import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { CATEGORIES, CATEGORY_LABELS, type Category, type Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
import { LAB_RANGES, labFromParams, withLab, type LabState, type LabTab } from '../../lab.ts';
import BuyersView from './BuyersView.tsx';
import PulseView, { subSparks } from './PulseView.tsx';
import { bucketDays } from '../../periodFigures.ts';
import SectorsView from './SectorsView.tsx';
import OffersDataView from './OffersDataView.tsx';
import BuilderView from './BuilderView.tsx';
import { useLabData } from './useLabData.ts';
import { useTourStep } from '../../story/tourFocus.ts';
import { labTabShown } from '../../story/tour.ts';
import { ChainBand } from './parts.tsx';
import styles from './Lab.module.css';

const DAY_MS = 86_400_000;

// Las pestañas, en su orden.
const TABS: LabTab[] = ['pulse', 'buyers', 'sectors', 'lab', 'offers'];

/**
 * El laboratorio de inteligencia de mercado: presentación con la red, el
 * contrato y el último bloque; una fila de filtros (periodo, categoría,
 * comparar) que manda sobre todas las pestañas; y las pestañas. Lo elegido
 * va en la URL, para poder enlazar una vista concreta.
 */
export default function LabView({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [params, setParams] = useSearchParams();
  const step = useTourStep();
  // En un paso del tour que abre una pestaña, la que se elija vale solo
  // mientras dura ese paso: al cambiar de paso se olvida.
  const [picked, setPicked] = useState<LabTab | null>(null);
  const [pickedIn, setPickedIn] = useState(step?.id);
  if (pickedIn !== step?.id) {
    setPickedIn(step?.id);
    setPicked(null);
  }
  const fromUrl = labFromParams(params);
  const lab = { ...fromUrl, tab: labTabShown(step, pickedIn === step?.id ? picked : null, fromUrl.tab) };
  const tab = TABS.includes(lab.tab) ? lab.tab : 'pulse';
  const set = (patch: Partial<LabState>) => setParams(prev => withLab(prev, patch), { replace: true });
  const pick = (id: LabTab) => (step?.lab !== undefined ? setPicked(id) : set({ tab: id }));
  const data = useLabData(lab.range);

  return (
    <div className={styles.lab}>
      <section className={styles.intro}>
        <div>
          <h2 className={styles.title}>{t.insightsTitle}</h2>
          <p className={styles.lead}>{t.marketIntro}</p>
        </div>
        <ChainBand lang={lang} />
      </section>

      <div className={styles.filters}>
        <div className={styles.seg} role="group" aria-label={t.marketPeriod}>
          {LAB_RANGES.map(r => (
            <button key={r} type="button" aria-pressed={lab.range === r} onClick={() => set({ range: r })}>{t.insightsRanges[r]}</button>
          ))}
        </div>
        <label className={styles.field}>
          {t.shareCategory}
          <select
            className={styles.select}
            value={lab.category ?? ''}
            onChange={e => set({ category: (e.target.value || null) as Category | null })}
          >
            <option value="">{t.campaignAnyColor}</option>
            {CATEGORIES.map(c => <option key={c} value={c}>{CATEGORY_LABELS[lang][c]}</option>)}
          </select>
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={lab.compare} onChange={e => set({ compare: e.target.checked })} />
          {t.lab.compare}
        </label>
      </div>

      <div className={styles.tabs} role="tablist">
        {TABS.map(id => (
          <button key={id} type="button" role="tab" className={styles.tab} aria-selected={tab === id} onClick={() => pick(id)}>
            {t.lab.tabs[id]}
          </button>
        ))}
      </div>

      <div className={styles.view} role="tabpanel">
        {tab === 'pulse' && <PulseView lang={lang} lab={lab} data={data} />}
        {tab === 'sectors' && (
          <SectorsView
            lang={lang} lab={lab} data={data} onPick={category => set({ category })}
            sparks={data.data?.counters ? subSparks(data.data, bucketDays(lab.range) * DAY_MS) : undefined}
          />
        )}
        {tab === 'buyers' && <BuyersView lang={lang} lab={lab} data={data} />}
        {tab === 'lab' && <BuilderView lang={lang} lab={lab} data={data} />}
        {tab === 'offers' && <OffersDataView lang={lang} lab={lab} data={data} />}
      </div>
    </div>
  );
}
