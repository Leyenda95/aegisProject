import { useEffect, useRef } from 'react';
import { T } from '../../i18n.ts';
import type { ReceiptJSON } from '../../lace.ts';
import { describeReward, storeName } from '../../offers.ts';
import CouponPass from './CouponPass.tsx';
import {
  OfferActions, OfferCard, OfferConditions, OfferFace, SoonExpiry, StoreLine,
  offerTitle, useCatalogView, useChecks, useCornerTag, type CatalogItem, type SheetMode,
} from './OfferCard.tsx';
import { ReviewStep, WithPurchase } from './OfferFlow.tsx';
import styles from './Catalog.module.css';

/** Lo que la ficha necesita de una oferta (lo mismo que una tarjeta del catálogo). */
export type SheetOffer = CatalogItem;

type Props = {
  offer: CatalogItem;
  mode: SheetMode;
  /** Las ofertas de la misma tienda, para «Ver la tienda». */
  sameStore: readonly CatalogItem[];
  /** La compra que la cumple con la señal aún sin publicar, si la hay. */
  pending: ReceiptJSON | null;
  onClose: () => void;
};

/**
 * La ficha de una oferta, como ventana encima del catálogo (en el móvil, una
 * hoja que sube desde abajo): la imagen arriba y debajo, según cómo se abra,
 * la oferta con su estado, su botón y sus requisitos; el cupón listo para
 * enseñar en la caja; o las demás ofertas de su tienda.
 */
export default function OfferSheet({ offer, mode, sameStore, pending, onClose }: Props) {
  const { lang, stores } = useCatalogView();
  const t = T[lang];
  const ref = useRef<HTMLDialogElement>(null);
  const tag = useCornerTag(offer, 'sheet');
  const { campaign } = offer;

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  // Al pasar a otra oferta o a otro modo, se empieza a leer por arriba.
  useEffect(() => { ref.current?.scrollTo({ top: 0 }); }, [campaign.id, mode]);

  return (
    <dialog
      ref={ref} className={styles.sheet} aria-labelledby="offer-sheet-title"
      onClose={onClose}
      onClick={e => { if (e.target === e.currentTarget) ref.current?.close(); }}
    >
      <div className={styles.sheetArt}>
        <OfferFace lang={lang} campaign={campaign} stores={stores} tag={tag} />
        <button type="button" className={styles.close} aria-label={t.publishClose} onClick={() => ref.current?.close()}>
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>
      {mode === 'store' ? <StoreBody offer={offer} sameStore={sameStore} />
        : mode === 'coupon' && offer.coupon ? <CouponBody offer={offer} />
          : <OfferBody offer={offer} pending={pending} />}
    </dialog>
  );
}

/**
 * La oferta: la tienda en pequeño, los requisitos con si los cumple (lo
 * principal), la compra con la que se aplicaría, los botones, la reseña y lo
 * que no se revela. El descuento ya está en la imagen: el título solo lo oye
 * el lector de pantalla.
 */
function OfferBody({ offer, pending }: { offer: CatalogItem; pending: ReceiptJSON | null }) {
  const { lang, stores, entries, ready, actions } = useCatalogView();
  const t = T[lang];
  const { campaign, status } = offer;
  const checks = useChecks(campaign);
  const purchase = !ready ? null : status === 'eligible' ? offer.receipt : status === 'publishFirst' ? pending : null;
  return (
    <div className={styles.sheetBody}>
      <h2 id="offer-sheet-title" className={styles.sr}>{offerTitle(campaign, lang)}</h2>
      <div className={styles.meta}>
        <StoreLine campaign={campaign} />
        <SoonExpiry campaign={campaign} />
      </div>
      <OfferConditions offer={offer} checks={checks} />
      {purchase && <WithPurchase lang={lang} receipt={purchase} stores={stores} />}
      <OfferActions offer={offer} sheet />
      {ready && status === 'redeemed' && <ReviewStep lang={lang} storeKey={campaign.store} stores={stores} entries={entries} actions={actions} />}
      <p className={styles.hiddenNote}>{t.offerHidden}</p>
    </div>
  );
}

/** El cupón: su código y su QR para enseñarlos en la caja, y el paso de canjearlo. */
function CouponBody({ offer }: { offer: CatalogItem }) {
  const { lang, stores, actions } = useCatalogView();
  const t = T[lang];
  const { campaign, coupon } = offer;
  const name = storeName(campaign.store, stores, lang);
  return (
    <div className={styles.sheetBody}>
      <h2 id="offer-sheet-title">{t.offerCouponReady}</h2>
      <StoreLine campaign={campaign} />
      {coupon && <CouponPass lang={lang} coupon={coupon} storeName={name} reward={describeReward(campaign.reward, lang)} showCode />}
      <p className={styles.note}>{t.offerCouponHint}</p>
      {actions && (
        <div className={styles.actions}>
          <button type="button" className={styles.primary} onClick={actions.onRedeem}>{t.redeemTitle}</button>
        </div>
      )}
      <p className={styles.popTitle}>{offerTitle(campaign, lang)}</p>
      <SoonExpiry campaign={campaign} />
    </div>
  );
}

/** Las ofertas de la tienda, como tarjetas. */
function StoreBody({ offer, sameStore }: { offer: CatalogItem; sameStore: readonly CatalogItem[] }) {
  const { lang, stores } = useCatalogView();
  const t = T[lang];
  return (
    <div className={styles.sheetBody}>
      <h2 id="offer-sheet-title">{t.offersHub.moreFrom(storeName(offer.campaign.store, stores, lang))}</h2>
      <StoreLine campaign={offer.campaign} />
      <div className={styles.storeGrid}>
        {sameStore.map(item => <OfferCard key={item.campaign.id} offer={item} place="sheet" />)}
      </div>
    </div>
  );
}
