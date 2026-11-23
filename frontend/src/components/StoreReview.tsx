import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Lang } from '../api.ts';
import { T } from '../i18n.ts';
import { explainTxError, type ReceiptJSON } from '../lace.ts';
import { reviewStore } from '../rewards.ts';
import { markReviewed, useVault } from '../vault.ts';
import { useWallet } from '../app/WalletProvider.tsx';
import { useChain } from '../app/ChainProvider.tsx';
import { useTx } from '../app/TxProvider.tsx';
import styles from './StoreReview.module.css';

const STARS = [1, 2, 3, 4, 5];

type Props = {
  lang: Lang;
  receipt: ReceiptJSON;
  /** La prueba se genera en el equipo del cliente (ver ProofLocationPicker). */
  localProof: boolean;
  /** Se ha elegido probar en el equipo, pero su proof server no responde. */
  localProofBlocked: boolean;
};

/**
 * Bajo una compra propia ya publicada: valorar la tienda. La reseña demuestra
 * que quien puntúa compró allí, sin decir qué compra ni quién es, y solo se
 * puede enviar una por compra.
 */
export default function StoreReview({ lang, receipt, localProof, localProofBlocked }: Props) {
  const t = T[lang];
  const { wallet: lace } = useWallet();
  const { sponsored, contractAddress } = useChain();
  const { confirming: confirmingMsg } = useTx();
  const queryClient = useQueryClient();
  const given = useVault().find(e => e.receipt.nonce === receipt.nonce)?.reviewStars;
  const [sending, setSending] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const locked = sending !== null || !!confirmingMsg || (!lace && !sponsored) || localProofBlocked || given !== undefined;

  async function rate(stars: number) {
    if (locked) return;
    setSending(stars);
    setError(null);
    try {
      await reviewStore(lace, receipt, stars, lang, { localProof, sponsored, contractAddress });
      markReviewed(receipt.nonce, stars);
      void queryClient.invalidateQueries({ queryKey: ['stores'] });
    } catch (e: any) {
      setError(e?.message ? explainTxError(e, lang) : t.reviewError);
    } finally {
      setSending(null);
    }
  }

  const shown = given ?? sending ?? 0;
  return (
    <div className={styles.root}>
      <span className={styles.label}>
        {given !== undefined ? t.reviewDone : sending !== null ? t.reviewSending : t.reviewAsk}
      </span>
      <span className={styles.stars} role="group" aria-label={t.reviewAsk}>
        {STARS.map(n => (
          <button
            key={n} type="button" className={styles.star} data-on={n <= shown || undefined}
            onClick={() => void rate(n)} disabled={locked} aria-label={t.reviewStars(n)}
          >
            ★
          </button>
        ))}
      </span>
      {error && <span className={styles.error}>{error}</span>}
    </div>
  );
}
