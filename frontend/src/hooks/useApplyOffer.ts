import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { Lang } from '../api.ts';
import { useChain } from '../app/ChainProvider.tsx';
import { useTx } from '../app/TxProvider.tsx';
import { useWallet } from '../app/WalletProvider.tsx';
import { addCoupon } from '../coupons.ts';
import { T } from '../i18n.ts';
import { explainTxError, type ReceiptJSON } from '../lace.ts';
import { applyToOffer, type CampaignJSON } from '../rewards.ts';
import { useReportFlow } from '../routes/demoFlow.ts';

export type Applying = { campaignId: string; step: 'proving' | 'confirming' };

/**
 * Aplicar a una oferta con una compra verificada: prueba (en Aegis o en el
 * equipo del cliente), paga el patrocinio o la wallet, espera al cupón y lo
 * guarda en el dispositivo. Lo usan la pestaña Ofertas del móvil y la ficha
 * de la oferta del catálogo. En la demo cuenta que hay cupón (paso `apply`
 * del tour); fuera de ella, eso no hace nada.
 */
export function useApplyOffer(lang: Lang, proof: { local: boolean; blocked: boolean }) {
  const t = T[lang];
  const { wallet: lace } = useWallet();
  const { sponsored, contractAddress } = useChain();
  const { confirming } = useTx();
  const queryClient = useQueryClient();
  const reportFlow = useReportFlow();
  const [applying, setApplying] = useState<Applying | null>(null);
  const [failed, setFailed] = useState<{ campaignId: string; message: string } | null>(null);
  const cannotPay = !lace && !sponsored;

  async function apply(campaign: CampaignJSON, receipt: ReceiptJSON) {
    if (applying || confirming || cannotPay || proof.blocked) return;
    setFailed(null);
    setApplying({ campaignId: campaign.id, step: 'proving' });
    try {
      const key = await applyToOffer(lace, campaign.id, receipt, lang, {
        localProof: proof.local, sponsored, contractAddress,
        onWaiting: () => setApplying({ campaignId: campaign.id, step: 'confirming' }),
      });
      addCoupon({
        campaignId: campaign.id, key,
        store: campaign.store, discount: campaign.discount, receiptNonce: receipt.nonce, appliedAt: Date.now(),
      });
      void queryClient.invalidateQueries({ queryKey: ['campaigns'] });
      reportFlow({ couponIssued: true });
    } catch (e: any) {
      setFailed({ campaignId: campaign.id, message: e?.message ? explainTxError(e, lang) : t.offerError });
    } finally {
      setApplying(null);
    }
  }

  return {
    apply,
    applying,
    failed,
    /** No se puede aplicar ahora: hay otra solicitud o transacción en curso, nadie paga o el proof server local no responde. */
    disabled: !!applying || !!confirming || cannotPay || proof.blocked,
  };
}
