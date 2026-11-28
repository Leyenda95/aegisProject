import { useSearchParams } from 'react-router';
import { CATEGORIES, CATEGORY_LABELS, type Category, type Lang } from '../../api.ts';
import { useChain } from '../../app/ChainProvider.tsx';
import { NETWORK_ID } from '../../chainConfig.ts';
import { T } from '../../i18n.ts';
import { LAB_RANGES, labFromParams, withLab, type LabState, type LabTab } from '../../lab.ts';
import BuyersView from './BuyersView.tsx';
import PulseView, { subSparks } from './PulseView.tsx';
import { bucketDays } from '../../periodFigures.ts';
import SectorsView from './SectorsView.tsx';
import OffersDataView from './OffersDataView.tsx';
import BuilderView from './BuilderView.tsx';
import { useLabData } from './useLabData.ts';
import styles from './Lab.module.css';

const DAY_MS = 86_400_000;

// Las pestañas, en su orden.
const TABS: LabTab[] = ['pulse', 'sectors', 'buyers', 'lab', 'offers'];

/** Una dirección larga, abreviada por los dos extremos: 7d1981…4f0b. */
function shortHex(hex: string): string {
  return hex.length > 12 ? `${hex.slice(0, 6)}…${hex.slice(-4)}` : hex;
}

/**
 * El laboratorio de inteligencia de mercado: presentación con la red, el
 * contrato y el último bloque; una fila de filtros (periodo, categoría,
 * comparar) que manda sobre todas las pestañas; y las pestañas. Lo elegido
 * va en la URL, para poder enlazar una vista concreta.
 */
export default function LabView({ lang }: { lang: Lang }) {
  const t = T[lang];
  const [params, setParams] = useSearchParams();
  const lab = labFromParams(params);
  const tab = TABS.includes(lab.tab) ? lab.tab : 'pulse';
  const set = (patch: Partial<LabState>) => setParams(prev => withLab(prev, patch), { replace: true });
  const data = useLabData(lab.range);
  const { contractAddress, live, recent } = useChain();
  const number = new Intl.NumberFormat(t.locale);
  const block = recent[0]?.height;

  return (
    <div className={styles.lab}>
      <section className={styles.intro}>
        <div>
          <h2 className={styles.title}>{t.insightsTitle}</h2>
          <p className={styles.lead}>{t.marketIntro}</p>
        </div>
        <div className={styles.chain}>
          {live && <span className={styles.live}>{t.signalsLive}</span>}
          <span className={styles.mono}>{NETWORK_ID}</span>
          {contractAddress && <span className={styles.mono} title={contractAddress}>{shortHex(contractAddress)}</span>}
          {block !== undefined && <span className={styles.mono}>#{number.format(block)}</span>}
        </div>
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
          <button key={id} type="button" role="tab" className={styles.tab} aria-selected={tab === id} onClick={() => set({ tab: id })}>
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
