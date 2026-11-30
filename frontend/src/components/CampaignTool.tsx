import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SUBCATEGORY_INDEX, type Lang } from '../api.ts';
import { markRedeemed, useCoupons } from '../coupons.ts';
import { cx } from '../cx.ts';
import { T } from '../i18n.ts';
import { explainTxError } from '../lace.ts';
import {
  conditionFromForm, describeCondition, describeReward, EMPTY_OFFER_FORM, EMPTY_REWARD_FORM, offerFormFromMarket, rewardFromForm, storeName,
  subcategoryName, trendingSubcategories, type OfferDraft, type OfferForm, type RewardForm,
} from '../offers.ts';
import { createCampaign, getCampaigns, getStores, parseCouponCode, redeemCoupon, type StoreId } from '../rewards.ts';
import { useWallet } from '../app/WalletProvider.tsx';
import { useChain } from '../app/ChainProvider.tsx';
import { useHistory } from '../hooks/useHistory.ts';
import { useTx } from '../app/TxProvider.tsx';
import { useReportFlow } from '../routes/demoFlow.ts';
import { useTourFocus } from '../story/tourFocus.ts';
import storeStyles from './StoreView.module.css';
import styles from './CampaignTool.module.css';
import { ConditionFields, DiscountField, RewardFields } from './offers/OfferComposer.tsx';

const STORE_IDS: StoreId[] = ['b', 'a'];
const DEFAULT_DISCOUNT = 15;
// Ofertas publicadas que se listan: solo las más recientes, para no alargar la página.
const LIST_LIMIT = 5;

/**
 * Herramienta de tienda: publicar una oferta con condiciones, ver las
 * publicadas y canjear el cupón que enseña un cliente. La tienda nunca ve
 * quién aplica: solo que quien canjea cumple lo que pidió.
 */
export default function CampaignTool({ lang, proposal }: {
  lang: Lang;
  /** Oferta que propone el agente en el informe; cada `id` nuevo la vuelca en el formulario. */
  proposal?: { draft: OfferDraft; id: number } | null;
}) {
  const t = T[lang];
  const { wallet: lace } = useWallet();
  const { sponsored, contractAddress, recent } = useChain();
  const { confirming: confirmingMsg, setConfirming: setConfirmingMsg } = useTx();
  const queryClient = useQueryClient();
  const tourFocus = useTourFocus('campaign');
  const reportFlow = useReportFlow();

  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, refetchInterval: 15_000, enabled: !!contractAddress });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, enabled: !!contractAddress });
  const storeList = stores.data ?? [];

  const [store, setStore] = useState<StoreId>('b');
  // La oferta nace del mercado público: mientras la tienda no toca el
  // formulario, pide lo de la última señal publicada (null = sin tocar).
  const [edited, setForm] = useState<OfferForm | null>(null);
  const form = edited ?? offerFormFromMarket(recent);
  // Encima, lo que más sube en la semana: un toque lo pone como condición.
  const trending = trendingSubcategories(useHistory('7d').data);
  const [offered, setOffered] = useState<RewardForm>(EMPTY_REWARD_FORM);
  const [discount, setDiscount] = useState(DEFAULT_DISCOUNT);
  const [busy, setBusy] = useState<'publishing' | 'redeeming' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [redeemedNote, setRedeemedNote] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  // La propuesta del agente rellena el formulario (como si la tienda lo
  // hubiera editado) y nada más: revisarla y publicarla lo hace la tienda.
  // Empieza en la propuesta que ya hubiera: al cerrar y volver a abrir las
  // herramientas no se vuelve a volcar una propuesta vieja.
  const [appliedProposal, setAppliedProposal] = useState(() => proposal?.id ?? 0);
  if (proposal && proposal.id !== appliedProposal) {
    setAppliedProposal(proposal.id);
    setForm(proposal.draft.form);
    setOffered(proposal.draft.offered);
    setDiscount(proposal.draft.discount);
    setError(null);
  }
  // El formulario queda debajo del informe: se lleva a la vista, solo cuando
  // acaba de recibir una propuesta (no al montarse).
  const scrolledProposal = useRef(appliedProposal);
  useEffect(() => {
    if (appliedProposal === scrolledProposal.current) return;
    scrolledProposal.current = appliedProposal;
    rootRef.current?.scrollIntoView({ block: 'start' });
  }, [appliedProposal]);

  const set = (patch: Partial<OfferForm>) => setForm({ ...form, ...patch });
  const classes = { field: styles.field, label: styles.label };
  const condition = conditionFromForm(form, Date.now());
  const reward = rewardFromForm(offered);
  const cannotPay = !lace && !sponsored;
  const locked = !!busy || !!confirmingMsg || cannotPay || !contractAddress;

  async function publish() {
    if (locked) return;
    setBusy('publishing');
    setError(null);
    try {
      const updated = await createCampaign(lace, { store, condition, reward, discount }, lang, () => setConfirmingMsg(t.confirmCampaign));
      queryClient.setQueryData(['campaigns'], updated);
      setForm(EMPTY_OFFER_FORM);
      setOffered(EMPTY_REWARD_FORM);
      reportFlow({ offerPublished: true });
    } catch (e: any) {
      setError(e?.message ? explainTxError(e, lang) : t.campaignError);
    } finally {
      setBusy(null);
      setConfirmingMsg(null);
    }
  }

  async function redeem(campaignId: string, key: string) {
    if (locked) return;
    setBusy('redeeming');
    setError(null);
    setRedeemedNote(false);
    try {
      await redeemCoupon(lace, campaignId, key, lang, () => setConfirmingMsg(t.confirmRedeem));
      // En la demo el cliente es este mismo navegador: si la llave es la de su cupón, pasa a canjeado.
      markRedeemed(campaignId, key);
      setCode('');
      setRedeemedNote(true);
    } catch (e: any) {
      setError(e?.message ? explainTxError(e, lang) : t.redeemError);
    } finally {
      setBusy(null);
      setConfirmingMsg(null);
    }
  }

  function redeemTyped() {
    const parsed = parseCouponCode(code);
    if (!parsed) return setError(t.redeemInvalid);
    void redeem(parsed.campaignId, parsed.key);
  }

  // En la demo el cliente es este mismo navegador: la caja ve sus cupones sin canjear,
  // como si los estuviera enseñando. Fuera de ella, el código se escribe o se escanea.
  const presented = useCoupons().filter(c => !c.redeemedAt);

  return (
    <div ref={rootRef} className={cx(storeStyles.tool, styles.root)} data-tour={tourFocus}>
      <h3 className={storeStyles.toolTitle}>{t.campaignTitle}</h3>
      <p className={styles.intro}>{t.campaignIntro}</p>

      <div className={styles.fields}>
        <div className={styles.field}>
          <span className={styles.label} id="campaign-store">{t.campaignAs}</span>
          <div className={styles.segmented} role="group" aria-labelledby="campaign-store">
            {STORE_IDS.map(id => (
              <button key={id} type="button" className={styles.segment} aria-pressed={store === id} onClick={() => setStore(id)}>
                {id === 'a' ? t.storeNameA : t.storeNameB}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.grid}>
          <RewardFields lang={lang} offered={offered} onChange={setOffered} classes={classes} />
        </div>

        {trending.length > 0 && (
          <div className={styles.field}>
            <span className={styles.label} id="campaign-trending">{t.insightsTrending}</span>
            <div className={styles.trending} role="group" aria-labelledby="campaign-trending">
              {trending.map(sub => (
                <button
                  key={sub} type="button" className={styles.trend} aria-pressed={form.subcategory === sub}
                  onClick={() => set({ subcategory: sub, sizeMin: null, sizeMax: null })}
                >
                  {subcategoryName(SUBCATEGORY_INDEX.indexOf(sub), lang)}
                </button>
              ))}
            </div>
          </div>
        )}

        <span className={styles.label}>{t.campaignFor}</span>
        <div className={styles.grid}>
          <ConditionFields lang={lang} form={form} onChange={setForm} classes={classes} />
          <DiscountField lang={lang} discount={discount} onChange={setDiscount} classes={classes} />
        </div>

        <div className={styles.preview}>
          <p className={styles.previewReward}>{describeReward(reward, lang)} · {t.offerDiscount(discount)}</p>
          <span className={styles.label}>{t.campaignPreview}</span>
          <ul className={styles.clauses}>
            {describeCondition(condition, lang).map(clause => <li key={clause}>{clause}</li>)}
          </ul>
        </div>

        <button type="button" className={cx(storeStyles.campaignSubmit, styles.submit)} onClick={() => void publish()} disabled={locked}>
          {busy === 'publishing' && <span className="aegis-spinner" />}
          {busy === 'publishing' ? (confirmingMsg ?? t.campaignPublishing) : t.campaignSubmit}
        </button>
      </div>

      <h4 className={styles.subtitle}>{t.campaignList}</h4>
      {(campaigns.data ?? []).length === 0 ? (
        <p className={styles.intro}>{t.campaignNone}</p>
      ) : (
        <ul className={styles.list}>
          {[...(campaigns.data ?? [])].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, LIST_LIMIT).map(c => (
            <li key={c.id} className={styles.item}>
              <span className={styles.itemHead}>
                <strong>{storeName(c.store, storeList, lang)}</strong>
                <span className={styles.itemDiscount}>{t.offerDiscount(c.discount)}</span>
              </span>
              <span className={styles.itemText}><strong>{describeReward(c.reward, lang)}</strong> · {describeCondition(c.condition, lang).join(' · ')}</span>
              <span className={styles.itemMeta}>{t.offerApplications(c.applications)}</span>
            </li>
          ))}
        </ul>
      )}

      <h4 className={styles.subtitle}>{t.redeemTitle}</h4>
      {presented.map(c => (
        <div key={c.campaignId} className={styles.presented}>
          <span>
            {t.redeemPresented}
            <strong> {t.offerDiscount(c.discount)} · {storeName(c.store, storeList, lang)}</strong>
          </span>
          <button type="button" className={styles.redeemBtn} onClick={() => void redeem(c.campaignId, c.key)} disabled={locked}>
            {busy === 'redeeming' ? t.redeeming : t.redeemButton}
          </button>
        </div>
      ))}
      <div className={styles.redeem}>
        <input
          type="text" value={code} placeholder={t.redeemPlaceholder} aria-label={t.redeemPlaceholder}
          onChange={e => { setCode(e.target.value); setError(null); }}
        />
        <button type="button" className={styles.redeemBtn} onClick={redeemTyped} disabled={locked || code.trim() === ''}>
          {busy === 'redeeming' ? t.redeeming : t.redeemButton}
        </button>
      </div>
      {redeemedNote && <p className={styles.done}>{t.redeemDone}</p>}
      {error && <p className={styles.error}>{error}</p>}
    </div>
  );
}
