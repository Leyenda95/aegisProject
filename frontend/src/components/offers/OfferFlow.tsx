import type { Lang } from '../../api.ts';
import { useChain } from '../../app/ChainProvider.tsx';
import { useWallet } from '../../app/WalletProvider.tsx';
import type { useApplyOffer } from '../../hooks/useApplyOffer.ts';
import { T } from '../../i18n.ts';
import type { ReceiptJSON } from '../../lace.ts';
import type { ProofServerStatus } from '../../localProofServer.ts';
import type { DemoIntent } from '../../marketPillars.ts';
import { reviewableReceipt } from '../../offerCatalog.ts';
import { storeName } from '../../offers.ts';
import type { DemoStore } from '../../rewards.ts';
import type { VaultEntry } from '../../vault.ts';
import { LockIcon } from '../lab/parts.tsx';
import StoreReview from '../StoreReview.tsx';
import styles from './Offers.module.css';

/** Lo que hace falta para actuar desde el catálogo; sin esto (en el tour) solo se mira. */
export type FlowActions = {
  applier: ReturnType<typeof useApplyOffer>;
  proof: { local: boolean; blocked: boolean; status: ProofServerStatus };
  /** Salir hacia la demo: publicar la señal se hace en el móvil. */
  onLeave: (intent: DemoIntent) => void;
  /** Ir a canjear el cupón (en la demo la tienda es este mismo navegador: Mi tienda). */
  onRedeem: () => void;
};

/**
 * Ya canjeado el cupón: valorar la tienda si hay una compra con la que
 * hacerlo (la reseña va con una compra, no con el cupón). Sin acciones (en
 * el tour), nada.
 */
export function ReviewStep({ lang, storeKey, stores, entries, actions }: {
  lang: Lang;
  storeKey: string;
  stores: readonly DemoStore[];
  entries: readonly VaultEntry[];
  actions?: FlowActions;
}) {
  const reviewable = reviewableReceipt(entries, storeKey);
  const reviewed = entries.find(e => e.receipt.store === storeKey && e.reviewStars !== undefined);
  const withReview = reviewable ?? reviewed;
  if (!withReview) return <p className={styles.plain}>{T[lang].offersHub.reviewOnlyBuyers(storeName(storeKey, stores, lang))}</p>;
  if (!actions) return null;
  return (
    <>
      <StoreReview lang={lang} receipt={withReview.receipt} localProof={actions.proof.local} localProofBlocked={actions.proof.blocked} />
      {withReview.reviewStars === undefined && <ProofBlockedNote lang={lang} proof={actions.proof} />}
    </>
  );
}

/**
 * Por qué no se puede aplicar ni reseñar, si es por algo que el cliente
 * puede arreglar: nadie paga (sin wallet y sin patrocinio) o el proof server
 * de su equipo no responde. Con los mismos avisos que el móvil; sin
 * `sponsorNote`, solo el del proof server.
 */
export function ProofBlockedNote({ lang, proof, sponsorNote = true }: { lang: Lang; proof: FlowActions['proof']; sponsorNote?: boolean }) {
  const t = T[lang];
  const { wallet } = useWallet();
  const { sponsored } = useChain();
  const text = sponsorNote && !wallet && !sponsored ? t.userNeedsLace : proof.blocked ? t.proofStatus[proof.status] : null;
  return text ? <p className={styles.hiddenNote} role="status">{text}</p> : null;
}

/** La compra que se usaría, con candado: solo se ve en este dispositivo. */
export function WithPurchase({ lang, receipt, stores }: { lang: Lang; receipt: ReceiptJSON; stores: readonly DemoStore[] }) {
  const t = T[lang];
  const date = new Date(Number(receipt.timestamp)).toLocaleDateString(t.locale, { day: 'numeric', month: 'short' });
  return <span className={styles.with}><LockIcon /> {t.offersHub.withPurchase(date, storeName(receipt.store, stores, lang))}</span>;
}
