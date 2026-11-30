import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { SUBCATEGORY_INDEX, type History, type Lang } from '../../api.ts';
import { useChain } from '../../app/ChainProvider.tsx';
import { useTx } from '../../app/TxProvider.tsx';
import { useWallet } from '../../app/WalletProvider.tsx';
import { markRedeemed } from '../../coupons.ts';
import { demandGap, offersBySubcategory, worthAnOffer } from '../../demand.ts';
import type { Catalog } from '../../hooks/useCatalog.ts';
import { T } from '../../i18n.ts';
import { explainTxError } from '../../lace.ts';
import { audienceFor } from '../../offerCatalog.ts';
import { draftFromParams, withoutDraft } from '../../offersHub.ts';
import {
  averageStars, conditionClauses, describeReward, EMPTY_OFFER_FORM, EMPTY_REWARD_FORM, rewardFromForm, conditionFromForm,
  storeName, subcategoryName, type OfferForm, type RewardForm,
} from '../../offers.ts';
import { createCampaign, parseCouponCode, redeemCoupon, withGenerated, type StoreId } from '../../rewards.ts';
import { useReportFlow } from '../../routes/demoFlow.ts';
import { sectorRows } from '../../sectors.ts';
import { Change, Source } from '../lab/parts.tsx';
import lab from '../lab/Lab.module.css';
import { OfferFace } from './OfferCard.tsx';
import { ConditionFields, DiscountField, RewardFields } from './OfferComposer.tsx';
import styles from './Offers.module.css';

// Las dos tiendas con las que un visitante puede publicar (OPEN_STORE_IDS del backend).
const OPEN_STORES: StoreId[] = ['b', 'a'];
const DEFAULT_DISCOUNT = 15;
// Plazos que ofrece el formulario para que caduque la oferta (días; 0 = no caduca).
const EXPIRY_DAYS = [0, 7, 30, 90];
const DAY_MS = 86_400_000;
// Ofertas publicadas que se listan (las más recientes); el total va en la cifra de arriba.
const LIST_LIMIT = 5;

type Props = {
  lang: Lang;
  catalog: Catalog;
  history: History | undefined;
  /** Abrir la ficha de una oferta en el catálogo. */
  onOpen: (id: string) => void;
  /** En el tour solo se mira: ni publicar ni canjear. */
  readOnly: boolean;
};

/**
 * Mi tienda: el otro lado del catálogo. La tienda elige con cuál oferta,
 * ve sus cifras, compone una oferta viendo cómo quedará en el catálogo y a
 * cuánta compra verificada llega (partiendo, si quiere, de lo que sube sin
 * oferta), sigue sus ofertas y canjea los cupones que le enseñan. La tienda
 * nunca ve quién aplica: solo que quien canjea cumple lo que pidió.
 */
export default function StoreDesk({ lang, catalog, history, onOpen, readOnly }: Props) {
  const t = T[lang];
  const h = t.offersHub;
  const number = new Intl.NumberFormat(t.locale);
  const { wallet: lace } = useWallet();
  const { sponsored, contractAddress } = useChain();
  const { confirming, setConfirming } = useTx();
  const queryClient = useQueryClient();
  const reportFlow = useReportFlow();
  const [params, setParams] = useSearchParams();

  const [store, setStore] = useState<StoreId>('b');
  const [form, setForm] = useState<OfferForm>(EMPTY_OFFER_FORM);
  const [offered, setOffered] = useState<RewardForm>(EMPTY_REWARD_FORM);
  const [discount, setDiscount] = useState(DEFAULT_DISCOUNT);
  const [expiryDays, setExpiryDays] = useState(0);
  const [busy, setBusy] = useState<'publishing' | 'redeeming' | null>(null);
  const [error, setError] = useState<{ where: 'publish' | 'redeem'; message: string } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [redeemedNote, setRedeemedNote] = useState(false);

  // Un enlace con borrador (la «Demanda sin oferta» del laboratorio, la
  // propuesta del agente) rellena el formulario una vez y sale de la URL.
  useEffect(() => {
    const draft = draftFromParams(params);
    if (!draft) return;
    setForm(draft.form);
    setOffered(draft.offered);
    setDiscount(draft.discount);
    setParams(prev => withoutDraft(prev), { replace: true });
  }, [params, setParams]);

  const storeKey = catalog.stores.find(s => s.id === store)?.publicKey ?? null;
  const info = catalog.stores.find(s => s.id === store);
  const mine = catalog.campaigns.filter(c => c.store === storeKey).sort((a, b) => Number(b.id) - Number(a.id));
  const applications = mine.reduce((sum, c) => sum + c.applications, 0);
  const rating = averageStars(info, lang);

  const now = Date.now();
  const gap = history ? demandGap(sectorRows(history), offersBySubcategory(catalog.campaigns, now), 5).filter(worthAnOffer) : [];
  const condition = conditionFromForm(form, now);
  const reward = rewardFromForm(offered);
  const audience = audienceFor(form, history);
  const preview = { id: String(catalog.campaigns.length), store: storeKey ?? '', condition, reward, discount, applications: 0 };

  const cannotPay = !lace && !sponsored;
  const locked = readOnly || !!busy || !!confirming || cannotPay || !contractAddress;
  const classes = { field: styles.formField, label: '' };
  // En la demo el cliente es este mismo navegador: la caja ve todos sus cupones sin canjear, sea
  // cual sea la tienda de la oferta (el backend canjea con la tienda de la campaña).
  const presented = catalog.coupons.filter(c => !c.redeemedAt);

  function pickDemand(sub: string) {
    setForm({ ...form, subcategory: sub, sizeMin: null, sizeMax: null, where: 'other' });
    setOffered({ subcategory: sub, color: '' });
  }

  async function publish() {
    if (locked) return;
    setBusy('publishing');
    setError(null);
    try {
      // La caducidad es informativa: el contrato no la comprueba; la web deja de ofrecer «Aplicar» cuando pasa.
      const expiry = expiryDays > 0 ? { expiry: String(Date.now() + expiryDays * DAY_MS) } : {};
      const updated = await createCampaign(lace, { store, condition, reward, discount, ...expiry }, lang, () => setConfirming(t.confirmCampaign));
      queryClient.setQueryData(['campaigns'], updated);
      setFresh(updated.reduce((max, c) => (Number(c.id) > Number(max) ? c.id : max), '0'));
      setForm(EMPTY_OFFER_FORM);
      setOffered(EMPTY_REWARD_FORM);
      setExpiryDays(0);
      reportFlow({ offerPublished: true });
    } catch (e: any) {
      setError({ where: 'publish', message: e?.message ? explainTxError(e, lang) : t.campaignError });
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  }

  async function redeem(campaignId: string, key: string) {
    if (locked) return;
    setBusy('redeeming');
    setError(null);
    setRedeemedNote(false);
    try {
      await redeemCoupon(lace, campaignId, key, lang, () => setConfirming(t.confirmRedeem));
      // En la demo el cliente es este mismo navegador: si la llave es la de su cupón, pasa a canjeado.
      markRedeemed(campaignId, key);
      setCode('');
      setRedeemedNote(true);
    } catch (e: any) {
      setError({ where: 'redeem', message: e?.message ? explainTxError(e, lang) : t.redeemError });
    } finally {
      setBusy(null);
      setConfirming(null);
    }
  }

  function redeemTyped() {
    const parsed = parseCouponCode(code);
    if (!parsed) return setError({ where: 'redeem', message: t.redeemInvalid });
    void redeem(parsed.campaignId, parsed.key);
  }

  return (
    <>
      <div className={styles.deskHead}>
        <span className={lab.field} id="desk-store">{t.campaignAs}</span>
        <div className={lab.seg} role="group" aria-labelledby="desk-store">
          {OPEN_STORES.map(id => (
            <button key={id} type="button" aria-pressed={store === id} onClick={() => setStore(id)}>
              {id === 'a' ? t.storeNameA : t.storeNameB}
            </button>
          ))}
        </div>
      </div>

      <div className={`${lab.kpis} ${styles.kpis4}`}>
        <Kpi label={t.campaignList} value={number.format(mine.length)} />
        <Kpi label={t.lab.stats.applications} value={number.format(applications)} foot={h.perCoupon} />
        <Kpi label={h.rating} value={rating ? `★ ${rating}` : '·'} />
        <Kpi label={h.stats.reviews} value={number.format(info?.reviews ?? 0)} />
      </div>

      <div className={styles.desk}>
        <section className={lab.card}>
          <div className={lab.cardHead}><h3 className={lab.cardTitle}>{t.campaignTitle}</h3></div>
          <p className={lab.cardSub}>{t.campaignIntro}</p>
          <div className={styles.form}>
            {gap.length > 0 && (
              <fieldset>
                <legend>{t.lab.demandGap}</legend>
                <div className={styles.demand}>
                  {gap.map(row => (
                    <button key={row.subcategory} type="button" aria-pressed={form.subcategory === row.subcategory} onClick={() => pickDemand(row.subcategory)}>
                      {subcategoryName(SUBCATEGORY_INDEX.indexOf(row.subcategory), lang)} <Change change={row.change} locale={t.locale} />
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <fieldset>
              <legend>{t.campaignFor}</legend>
              <div className={styles.fields}>
                <ConditionFields lang={lang} form={form} onChange={setForm} classes={classes} />
              </div>
            </fieldset>
            <fieldset>
              <legend>{t.campaignOffer}</legend>
              <div className={styles.fields}>
                <RewardFields lang={lang} offered={offered} onChange={setOffered} classes={classes} />
                <DiscountField lang={lang} discount={discount} onChange={setDiscount} classes={classes} />
                <label className={styles.formField}>
                  <span>{h.factExpires}</span>
                  <select value={expiryDays} onChange={e => setExpiryDays(Number(e.target.value))}>
                    {EXPIRY_DAYS.map(d => (
                      <option key={d} value={d}>
                        {d === 0 ? h.noExpiry : h.expires(new Date(now + d * DAY_MS).toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' }))}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </fieldset>
            {!readOnly && (
              <div className={styles.rowActions}>
                <button type="button" className={styles.btn} onClick={() => void publish()} disabled={locked}>
                  {busy === 'publishing' && <span className="aegis-spinner" />}
                  {busy === 'publishing' ? (confirming ?? t.campaignPublishing) : t.campaignSubmit}
                </button>
              </div>
            )}
            {error?.where === 'publish' && <p className={styles.error}>{error.message}</p>}
          </div>
          <Source lang={lang} fields={['createCampaign']}><span>{h.foot.create}</span></Source>
        </section>

        <div className={styles.side}>
          <section className={lab.card}>
            <div className={lab.cardHead}><h3 className={lab.cardTitle}>{h.preview}</h3></div>
            <div className={styles.previewPoster}><OfferFace lang={lang} campaign={preview} stores={catalog.stores} /></div>
            <div className={`${styles.formField} ${styles.previewChecks}`}>
              <span>{t.campaignPreview}</span>
              <ul className={styles.checks}>
                {conditionClauses(condition, lang).map(clause => (
                  <li key={clause.text}><span className={`${styles.tick} ${styles.tickOk}`} aria-hidden="true">✓</span><span>{clause.text}</span></li>
                ))}
              </ul>
            </div>
          </section>

          {audience && (
            <section className={lab.card}>
              <div className={lab.cardHead}>
                <h3 className={lab.cardTitle}>{h.audience}</h3>
                {audience.estimated && <span className={`${lab.badge} ${lab.estimated}`}>{h.estimated}</span>}
              </div>
              <div className={styles.aud}>
                <div>
                  <div className={lab.kpiValue}>{number.format(audience.value)}</div>
                  <div className={lab.kpiFoot}>
                    <span>{audience.metric === 'units' ? t.lab.stats.units : t.lab.stats.signals}</span>
                  </div>
                </div>
                <Change change={audience.change} locale={t.locale} />
              </div>
              <p className={styles.audNote}>{h.audienceNote}</p>
              <Source lang={lang} fields={[audience.source]} />
            </section>
          )}
        </div>
      </div>

      <div className={`${lab.grid} ${lab.grid2}`}>
        <section className={lab.card}>
          <div className={lab.cardHead}><h3 className={lab.cardTitle}>{t.campaignList}</h3></div>
          {mine.length === 0 ? <p className={lab.empty}>{t.campaignNone}</p> : (
            <div className={lab.tableWrap}>
              <table className={lab.table}>
                <thead>
                  <tr>
                    <th>#</th>
                    <th className={styles.cellLeft}>{h.gives}</th>
                    <th>{h.factApplications}</th>
                  </tr>
                </thead>
                <tbody>
                  {mine.slice(0, LIST_LIMIT).map(c => (
                    <tr
                      key={c.id} className={`${styles.row} ${fresh === c.id ? styles.fresh : ''}`} tabIndex={0}
                      onClick={() => onOpen(c.id)}
                      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(c.id); } }}
                    >
                      <td className={styles.factMono}>#{c.id}</td>
                      <td className={styles.cellLeft}><b>{t.offerDiscount(c.discount)}</b> {describeReward(c.reward, lang)}</td>
                      <td>{number.format(c.applications)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Source lang={lang} fields={withGenerated(catalog.campaigns) ? ['campaigns'] : ['campaigns', 'applications']} />
        </section>

        <section className={lab.card}>
          <div className={lab.cardHead}><h3 className={lab.cardTitle}>{t.redeemTitle}</h3></div>
          {presented.map(c => (
            <div key={c.campaignId} className={styles.presented}>
              <span>{t.redeemPresented} <strong>{t.offerDiscount(c.discount)} · {storeName(c.store, catalog.stores, lang)}</strong></span>
              {!readOnly && (
                <button type="button" className={lab.btnSmall} onClick={() => void redeem(c.campaignId, c.key)} disabled={locked}>
                  {busy === 'redeeming' ? t.redeeming : t.redeemButton}
                </button>
              )}
            </div>
          ))}
          {!readOnly && (
            <div className={styles.redeem}>
              <input
                type="text" value={code} placeholder={t.redeemPlaceholder} aria-label={t.redeemPlaceholder}
                onChange={e => { setCode(e.target.value); setError(null); }}
              />
              <button type="button" className={lab.btnSmall} onClick={redeemTyped} disabled={locked || code.trim() === ''}>
                {busy === 'redeeming' ? t.redeeming : t.redeemButton}
              </button>
            </div>
          )}
          {redeemedNote && <p className={styles.ok}>✓ {t.redeemDone}</p>}
          {error?.where === 'redeem' && <p className={styles.error}>{error.message}</p>}
          <Source lang={lang} fields={['redeemCoupon']}><span>{h.foot.redeem}</span></Source>
        </section>
      </div>
    </>
  );
}

function Kpi({ label, value, foot }: { label: string; value: string; foot?: string }) {
  return (
    <div className={lab.kpi}>
      <div className={lab.kpiLabel}>{label}</div>
      <div className={lab.kpiValue}>{value}</div>
      <div className={lab.kpiFoot}><span>{foot}</span></div>
    </div>
  );
}
