import { createContext, useContext, type HTMLAttributes } from 'react';
import type { Lang } from '../../api.ts';
import type { Coupon } from '../../coupons.ts';
import { cx } from '../../cx.ts';
import { T } from '../../i18n.ts';
import type { ReceiptJSON } from '../../lace.ts';
import { expiryOf } from '../../offerCatalog.ts';
import { useOfferChecks } from '../../offerMatches.ts';
import { offerPhotos, photoUrl } from '../../offerPhotos.ts';
import { cornerTag, inLastDays, missingClauses, type CardPlace, type CornerTag } from '../../offerShelves.ts';
import {
  averageStars, conditionClauses, describeReward, describeRewardShort, storeName, type OfferStatus,
} from '../../offers.ts';
import type { CampaignJSON, DemoStore, StoreId } from '../../rewards.ts';
import type { VaultEntry } from '../../vault.ts';
import { ProofBlockedNote, type FlowActions } from './OfferFlow.tsx';
import styles from './Catalog.module.css';

/** Una oferta del catálogo con su estado para este cliente (ver offersWithStatus en offerMatches.ts). */
export type CatalogItem = { campaign: CampaignJSON; status: OfferStatus; coupon?: Coupon; receipt: ReceiptJSON | null };

/** Cómo se abre la ficha: la oferta, su cupón o las ofertas de su tienda. */
export type SheetMode = 'offer' | 'coupon' | 'store';

/** Lo que comparten todas las tarjetas, el panel y la ficha del catálogo. */
export type CatalogView = {
  lang: Lang;
  stores: readonly DemoStore[];
  entries: readonly VaultEntry[];
  /** El dispositivo ya ha comparado sus compras: sin esto no se enseña el estado de ninguna oferta. */
  ready: boolean;
  /** Aplicar, publicar y canjear; sin esto (en el tour) solo se mira. */
  actions?: FlowActions;
  now: number;
  /** Las 10 más pedidas y las más nuevas, para la etiqueta de la esquina. */
  top: ReadonlySet<string>;
  newest: ReadonlySet<string>;
  openSheet: (id: string, mode: SheetMode) => void;
};

export const CatalogContext = createContext<CatalogView | null>(null);

export function useCatalogView(): CatalogView {
  const view = useContext(CatalogContext);
  if (!view) throw new Error('useCatalogView fuera de CatalogContext');
  return view;
}

/** Lo que pinta la imagen; el número de la oferta elige su foto (la vista previa de Mi tienda puede no tenerlo). */
type FaceCampaign = Pick<CampaignJSON, 'store' | 'reward' | 'discount'> & { id?: string };

/** La tienda demo de una clave pública, si lo es. */
function storeIdOf(publicKey: string, stores: readonly DemoStore[]): StoreId | undefined {
  return stores.find(s => s.publicKey === publicKey)?.id;
}

/** El texto de la etiqueta de la esquina. */
function tagText(tag: CornerTag, lang: Lang): string {
  const t = T[lang];
  const h = t.offersHub;
  return { coupon: t.offerCouponReady, lastDays: h.tags.lastDays, top: h.tags.top, new: h.tags.new, forYou: h.fit.label }[tag];
}

type FaceProps = {
  lang: Lang;
  campaign: FaceCampaign;
  stores: readonly DemoStore[];
  tag?: CornerTag | null;
  /** El descuento y lo que ofrece encima de la imagen; la destacada los lleva aparte. */
  text?: boolean;
  className?: string;
};

/**
 * La imagen de una oferta, en 16:9, sobre la superficie de la web: la foto de
 * lo que ofrece a la derecha (de toda la tienda, tres productos suyos; ver
 * offerPhotos), el descuento como rótulo, la tienda abajo a la derecha y una
 * etiqueta en la esquina. Las medidas van en unidades del ancho de la tarjeta
 * (cqw), así que se ve igual a cualquier tamaño: la tarjeta, el panel
 * ampliado, la ficha.
 */
export function OfferFace({ lang, campaign, stores, tag = null, text = true, className }: FaceProps) {
  const t = T[lang];
  const storeId = storeIdOf(campaign.store, stores);
  const name = storeName(campaign.store, stores, lang);
  const photos = offerPhotos(campaign.reward, storeId, campaign.id ?? '');
  return (
    <span className={cx(styles.face, className)}>
      <span className={cx(styles.photos, photos.length > 1 && styles.mosaic)} aria-hidden="true">
        {photos.map(p => <img key={p.id} src={photoUrl(p)} alt="" decoding="async" draggable={false} />)}
      </span>
      {text && (
        <span className={styles.faceTxt}>
          <span className={styles.disc}>{t.offerDiscount(campaign.discount)}</span>
          <span className={styles.what}>{describeRewardShort(campaign.reward, lang)}</span>
        </span>
      )}
      <span className={styles.mark}><i aria-hidden="true">{name.charAt(0)}</i>{name}</span>
      {tag && <span className={styles.tag}>{tagText(tag, lang)}</span>}
    </span>
  );
}

/** La etiqueta de esquina de una oferta allí donde sale. */
export function useCornerTag(offer: CatalogItem, place: CardPlace): CornerTag | null {
  const { ready, now, top, newest } = useCatalogView();
  return cornerTag(offer, place, { ready, now, top, newest });
}

/** Lo que dice la línea de estado de una oferta para este cliente. */
export function useOfferState(offer: CatalogItem, checks: readonly boolean[] | undefined): { kind: 'warn' | 'dim' | 'ok'; icon: 'check' | 'dot' | 'ring'; text: string } | null {
  const { lang, ready } = useCatalogView();
  if (!ready) return null;
  const t = T[lang];
  switch (offer.status) {
    case 'coupon': return { kind: 'ok', icon: 'check', text: t.offerCouponReady };
    case 'eligible': return { kind: 'ok', icon: 'check', text: t.offersHub.status.met };
    case 'publishFirst': return { kind: 'warn', icon: 'dot', text: t.offerPublishFirst };
    case 'redeemed': return { kind: 'ok', icon: 'check', text: t.offerRedeemed };
    case 'expired': return { kind: 'dim', icon: 'ring', text: t.offerExpired };
    case 'notYet': {
      const clauses = conditionClauses(offer.campaign.condition, lang);
      const missing = missingClauses(clauses, checks);
      return {
        kind: 'dim', icon: 'ring',
        // Cuáles faltan se ve en la lista de requisitos; aquí, solo cuántos.
        text: missing.length === 0 ? t.offerNotYet : t.offersHub.missing(missing.length, clauses.length),
      };
    }
  }
}

type CardProps = {
  offer: CatalogItem;
  place: CardPlace;
  /** Los manejadores del panel que se despliega al pasar el ratón (ver CatalogPop). */
  hover?: Pick<HTMLAttributes<HTMLButtonElement>, 'onPointerEnter' | 'onPointerMove' | 'onPointerLeave' | 'onFocus' | 'onBlur'>;
};

/**
 * Una tarjeta de una fila: solo la imagen. Al pulsarla (o al tocarla en el
 * móvil) se abre su ficha; al pasar el ratón, el panel ampliado.
 */
export function OfferCard({ offer, place, hover }: CardProps) {
  const { lang, stores, openSheet } = useCatalogView();
  const t = T[lang];
  const tag = useCornerTag(offer, place);
  const state = useOfferState(offer, undefined);
  const { campaign } = offer;
  const label = `${t.offerDiscount(campaign.discount)} ${describeReward(campaign.reward, lang).toLowerCase()}. ${storeName(campaign.store, stores, lang)}.${state ? ` ${state.text}` : ''}`;
  return (
    <button
      type="button" className={styles.card} data-offer={campaign.id} aria-label={label}
      {...hover}
      onClick={() => openSheet(campaign.id, 'offer')}
    >
      <OfferFace lang={lang} campaign={campaign} stores={stores} tag={tag} />
    </button>
  );
}

// Iconos del panel y de la ficha, como en la maqueta.
const ICONS = {
  check: (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="currentColor" /><path d="M6 10.4l2.6 2.6L14.2 7.4" stroke="var(--surface)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  ),
  ring: <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 2.4" /></svg>,
  dot: (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.8" /><circle cx="10" cy="10" r="3.6" fill="currentColor" /></svg>
  ),
};
export const TickIcon = () => <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const OpenIcon = () => <svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="8" cy="8" r="6.5" stroke="currentColor" strokeWidth="1.4" /></svg>;
const ShieldIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M10 2l6.5 2.6v4.6c0 4.2-2.8 7.2-6.5 8.8-3.7-1.6-6.5-4.6-6.5-8.8V4.6z" fill="currentColor" /><path d="M6.8 10l2.2 2.2 4.2-4.4" stroke="var(--btn-bg)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
const TicketIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M2.5 6.5a1.5 1.5 0 011.5-1.5h12a1.5 1.5 0 011.5 1.5v2a1.8 1.8 0 000 3v2a1.5 1.5 0 01-1.5 1.5H4a1.5 1.5 0 01-1.5-1.5v-2a1.8 1.8 0 000-3z" fill="currentColor" /><path d="M12.5 5.5v9" stroke="var(--btn-bg)" strokeWidth="1.4" strokeDasharray="1.6 1.6" /></svg>
);
const ExpandIcon = () => <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M6 8l4 4 4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const StoreIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 8l1.4-4.5h11.2L17 8M3 8h14M3 8c0 1.4 1.1 2.4 2.3 2.4S7.7 9.4 7.7 8c0 1.4 1 2.4 2.3 2.4s2.3-1 2.3-2.4c0 1.4 1.1 2.4 2.4 2.4S17 9.4 17 8M4.5 10.2V16.5h11v-6.3M8.5 16.5v-3.5h3v3.5" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
);
const StarIcon = () => <svg className={styles.star} viewBox="0 0 20 20" aria-hidden="true"><path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.7l-5.1 2.8L6 11.8l-4.3-4 5.8-.7z" fill="currentColor" /></svg>;

/** La tienda: su nombre y su valoración (o que aún no tiene reseñas). */
export function StoreLine({ campaign }: { campaign: Pick<CampaignJSON, 'store'> }) {
  const { lang, stores } = useCatalogView();
  const t = T[lang];
  const store = stores.find(s => s.publicKey === campaign.store);
  const average = averageStars(store, lang);
  return (
    <p className={styles.storeLine}>
      <b>{storeName(campaign.store, stores, lang)}</b>
      {average ? <StarIcon /> : <span aria-hidden="true">·</span>}
      <span>{average ? t.storeRating(average, store?.reviews ?? 0) : t.offersHub.noReviews}</span>
    </p>
  );
}

/** La línea de estado: siempre con texto e icono, nunca solo color. */
export function StateLine({ offer, checks }: { offer: CatalogItem; checks: readonly boolean[] | undefined }) {
  const state = useOfferState(offer, checks);
  if (!state) return null;
  const kind = { warn: styles.stateWarn, dim: styles.stateDim, ok: styles.stateOk }[state.kind];
  return <p className={cx(styles.state, kind)}>{ICONS[state.icon]}<span>{state.text}</span></p>;
}

/** Lo que dice el botón principal y qué hace, según el estado de la oferta para este cliente. */
function PrimaryButton({ offer }: { offer: CatalogItem }) {
  const { lang, actions, openSheet } = useCatalogView();
  const t = T[lang];
  const { campaign, status, receipt } = offer;
  switch (status) {
    case 'coupon':
      return <button type="button" className={styles.primary} onClick={() => openSheet(campaign.id, 'coupon')}><TicketIcon />{t.offersHub.seeCoupon}</button>;
    case 'eligible': {
      const step = actions?.applier.applying?.campaignId === campaign.id ? actions.applier.applying.step : null;
      const usable = !!actions && !!receipt;
      return (
        <button
          type="button" className={cx(styles.primary, step && styles.busy)} disabled={!usable || actions.applier.disabled}
          onClick={() => { if (actions && receipt) void actions.applier.apply(campaign, receipt); }}
        >
          {step ? <span className="aegis-spinner" /> : <ShieldIcon />}
          {step === 'proving' ? t.offerProving : step === 'confirming' ? t.offerConfirming : t.offerApply}
        </button>
      );
    }
    case 'publishFirst':
      return <button type="button" className={styles.primary} disabled={!actions} onClick={() => actions?.onLeave('publish')}>{t.offersHub.status.publish}</button>;
    case 'redeemed':
      return <button type="button" className={styles.primary} onClick={() => openSheet(campaign.id, 'offer')}>{ICONS.check}{t.offerRedeemed}</button>;
    case 'expired':
      return <button type="button" className={styles.primary} disabled>{t.offerExpired}</button>;
    case 'notYet':
      return <button type="button" className={styles.primary} disabled>{t.offersHub.status.notYet}</button>;
  }
}

/**
 * Abajo del todo: encima, por qué no se puede aplicar si es por algo que el
 * cliente puede arreglar, o el error; debajo, el botón principal (aplicar,
 * ver el cupón, publicar la señal) y los redondos de abrir la ficha y ver la
 * tienda. En el panel (`brief`) no sale el aviso de las transacciones
 * patrocinadas, solo el del proof server; la ficha los lleva todos.
 */
export function OfferActions({ offer, sheet = false, brief = false }: { offer: CatalogItem; sheet?: boolean; brief?: boolean }) {
  const { lang, ready, actions, openSheet } = useCatalogView();
  const h = T[lang].offersHub;
  const { campaign, status, receipt } = offer;
  const error = actions?.applier.failed?.campaignId === campaign.id ? actions.applier.failed.message : null;
  return (
    <div className={styles.foot}>
      {ready && status === 'eligible' && actions && receipt && <ProofBlockedNote lang={lang} proof={actions.proof} sponsorNote={!brief} />}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.actions}>
        {ready && <PrimaryButton offer={offer} />}
        {!sheet && (
          <button type="button" className={styles.round} title={h.openSheet} aria-label={h.openSheet} onClick={() => openSheet(campaign.id, 'offer')}>
            <ExpandIcon />
          </button>
        )}
        <button type="button" className={styles.round} title={h.seeStore} aria-label={h.seeStore} onClick={() => openSheet(campaign.id, 'store')}>
          <StoreIcon />
        </button>
      </div>
    </div>
  );
}

/** La caducidad, solo en sus últimos días y discreta. */
export function SoonExpiry({ campaign }: { campaign: Pick<CampaignJSON, 'expiry'> }) {
  const { lang, now } = useCatalogView();
  const t = T[lang];
  const expiry = expiryOf(campaign.expiry);
  if (expiry === null || !inLastDays(campaign.expiry, now)) return null;
  return <p className={styles.soon}>{t.offersHub.expires(new Date(expiry).toLocaleDateString(t.locale, { day: 'numeric', month: 'long' }))}</p>;
}

/**
 * Los requisitos de la oferta, lo principal: marcados uno a uno por el
 * dispositivo con la compra suya que más se acerca (sin las comprobaciones,
 * sin marcar) y, debajo, si la cumple o cuántos le faltan.
 */
export function OfferConditions({ offer, checks }: { offer: CatalogItem; checks: readonly boolean[] | undefined }) {
  const { lang, ready } = useCatalogView();
  const t = T[lang];
  const known = ready && checks !== undefined;
  return (
    <div className={styles.conds}>
      <span className={styles.condsHead}>{t.offerProve}</span>
      <ul>
        {conditionClauses(offer.campaign.condition, lang).map((clause, i) => {
          const met = known && (checks?.[i] ?? false);
          return (
            <li key={clause.text} className={met ? styles.condMet : styles.condUnmet}>
              {met ? <TickIcon /> : <OpenIcon />}
              <span>{clause.text}{known && <span className={styles.sr}>{`: ${met ? t.offersHub.status.met : t.offersHub.status.notYet}`}</span>}</span>
            </li>
          );
        })}
      </ul>
      <StateLine offer={offer} checks={checks} />
    </div>
  );
}

/** Las comprobaciones requisito a requisito de una oferta, con las compras del dispositivo (ver offerChecks). */
export function useChecks(campaign: CampaignJSON | null): readonly boolean[] | undefined {
  const { entries } = useCatalogView();
  return useOfferChecks(campaign, entries).data;
}

/** El título de una oferta: el descuento y lo que ofrece. */
export function offerTitle(campaign: Pick<CampaignJSON, 'discount' | 'reward'>, lang: Lang): string {
  return `${T[lang].offerDiscount(campaign.discount)} · ${describeReward(campaign.reward, lang)}`;
}
