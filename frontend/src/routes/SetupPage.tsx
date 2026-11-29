import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { deployViaLace, loadDataViaLace, registerStoreViaLace } from '../lace.ts';
import { missingSampleOffers, sampleOffers, type SampleOffer } from '../sampleOffers.ts';
import { setupTokenFromHash } from '../setupToken.ts';
import { getCampaigns, getStores } from '../rewards.ts';
import { cx } from '../cx.ts';
import { usePreferences } from '../app/PreferencesProvider.tsx';
import { useWallet } from '../app/WalletProvider.tsx';
import { useChain } from '../app/ChainProvider.tsx';
import { useTx } from '../app/TxProvider.tsx';
import styles from './SetupPage.module.css';

type Step = 'wallet' | 'contract' | 'store' | 'data';

// Etiqueta de cada paso en los códigos de error cortos (ver briefError).
const ERROR_LABEL: Record<Step, string> = { wallet: 'wallet', contract: 'deploy', store: 'register-store', data: 'seed' };

/** Los errores del SDK son larguísimos. Deja el detalle en la consola y muestra solo un código corto. */
function briefError(label: string, e: unknown): string {
  console.error(`[${label}]`, e);
  const msg = (e as any)?.message ?? String(e);
  let h = 0;
  for (let i = 0; i < msg.length; i++) h = (h * 31 + msg.charCodeAt(i)) | 0;
  return `${label} · ERR-${(Math.abs(h) % 0xffff).toString(16).toUpperCase().padStart(4, '0')}`;
}

/**
 * Alta de la demo cuando se ejecuta en local con un contrato propio: conectar
 * la wallet, desplegar el contrato, registrar las tiendas de demo y cargar
 * datos de partida: los contadores y unas ofertas de muestra. Cada paso es
 * una sola transacción que firma la wallet (hay wallets que solo admiten una
 * pendiente a la vez).
 */
export default function SetupPage() {
  const { t, lang } = usePreferences();
  const { wallet, choices, connecting, connect } = useWallet();
  const { contractAddress, setContractAddress, storeRegistered, setStoreRegistered, state } = useChain();
  const { confirming, setConfirming } = useTx();
  const [running, setRunning] = useState<Step | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Step, string>>>({});
  // Se marca al terminar de cargar los datos, sin esperar al siguiente refresco de los contadores.
  const [seeded, setSeeded] = useState(false);
  // Token de configuración del backend: llega en /setup#token=..., se queda
  // en memoria y se quita de la barra de direcciones (ver setupToken.ts).
  // En local (`npm run dev`) también vale el de frontend/.env.local
  // (VITE_SETUP_TOKEN, el mismo que backend/.env): así basta con abrir /setup.
  const [setupToken] = useState(() => setupTokenFromHash(window.location.hash)
    ?? (import.meta.env.DEV ? import.meta.env.VITE_SETUP_TOKEN ?? null : null));
  useEffect(() => {
    if (window.location.hash) history.replaceState(history.state, '', window.location.pathname + window.location.search);
  }, []);
  // Los datos de partida son los contadores y las ofertas de muestra: si una
  // carga anterior se cortó tras los contadores, el paso sigue sin hacer.
  const campaigns = useQuery({ queryKey: ['campaigns'], queryFn: getCampaigns, enabled: !!contractAddress && storeRegistered });
  const stores = useQuery({ queryKey: ['stores'], queryFn: getStores, enabled: !!contractAddress && storeRegistered });
  const countersSeeded = Number(state?.isSeeded ?? 0) > 0;
  // Con la ventana de ahora: al pasar el mes o la semana, faltan las nuevas.
  const now = Date.now();
  const offersPublished = !!campaigns.data && !!stores.data
    && missingSampleOffers(sampleOffers(now), campaigns.data, stores.data, now).length === 0;

  const done: Record<Step, boolean> = {
    wallet: !!wallet,
    contract: !!contractAddress,
    store: storeRegistered,
    data: seeded || (countersSeeded && offersPublished),
  };
  const busy = running !== null || !!confirming;

  /**
   * Las ofertas de muestra de este momento (su mes y su semana) que aún no
   * están publicadas, leídas del backend cada vez que se pregunta.
   */
  function missingOffersNow(): () => Promise<SampleOffer[]> {
    const offers = sampleOffers(Date.now());
    return async () => {
      const [published, storeList] = await Promise.all([getCampaigns(), getStores()]);
      return missingSampleOffers(offers, published, storeList, Date.now());
    };
  }

  async function run(step: Step, action: () => Promise<void>) {
    setErrors(prev => ({ ...prev, [step]: undefined }));
    setRunning(step);
    try {
      await action();
    } catch (e) {
      setErrors(prev => ({ ...prev, [step]: briefError(ERROR_LABEL[step], e) }));
    } finally {
      setRunning(null);
      setConfirming(null);
    }
  }

  const steps: { key: Step; title: string; hint: string; label: string; ready: boolean; onClick: () => void }[] = [
    {
      key: 'wallet', title: t.setupWallet, hint: t.setupWalletHint, ready: true,
      label: connecting ? t.connecting : t.connectLace,
      onClick: () => void connect(),
    },
    {
      key: 'contract', title: t.setupContract, hint: t.setupContractHint, ready: done.wallet,
      label: running === 'contract' ? t.deploying : t.deployContract,
      onClick: () => void run('contract', async () => {
        setContractAddress(await deployViaLace(wallet!, lang, setupToken, () => setConfirming(t.confirmDeploying)));
      }),
    },
    {
      key: 'store', title: t.setupStore, hint: t.setupStoreHint, ready: done.wallet && done.contract,
      label: running === 'store' ? t.registeringStore : t.registerStore,
      onClick: () => void run('store', async () => {
        // Con las altas pueden ir las primeras ofertas de muestra (ver registerStoreViaLace).
        await registerStoreViaLace(wallet!, lang, setupToken, missingOffersNow(), () => setConfirming(t.confirmRegisteringStore));
        setStoreRegistered(true);
      }),
    },
    {
      // Las ofertas de muestra son de las diecisiete tiendas: hace falta que ya estén registradas.
      key: 'data', title: t.setupData, hint: t.setupDataHint, ready: done.wallet && done.contract && done.store,
      label: running === 'data' ? t.seeding : t.seedData,
      onClick: () => void run('data', async () => {
        // Las ofertas de muestra que falten (si una carga anterior se quedó a
        // medias, solo esas), en tandas de una transacción cada una, y los
        // contadores, que el backend añade si el contrato aún no los tiene
        // (seed suma: no se repite; normalmente ya entraron con el alta de las
        // tiendas).
        await loadDataViaLace(
          wallet!, contractAddress!, missingOffersNow(), lang, setupToken, () => setConfirming(t.confirmSeeding),
        );
        setSeeded(true);
      }),
    },
  ];

  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h2 className={styles.title}>{t.setupTitle}</h2>
        <p className={styles.intro}>{t.setupIntro}</p>

        <ol className={styles.steps}>
          {steps.map((step, i) => (
            <li key={step.key} className={cx(styles.step, done[step.key] && styles.stepDone)}>
              <span className={styles.number} aria-hidden="true">{done[step.key] ? '✓' : i + 1}</span>
              <div className={styles.stepBody}>
                <div className={styles.stepTitle}>{step.title}</div>
                <div className={styles.stepHint}>{step.hint}</div>
                {errors[step.key] && <div className={styles.stepError}>{errors[step.key]}</div>}
              </div>
              {done[step.key] ? (
                <span className={styles.doneTag}>{t.setupDone}</span>
              ) : step.key === 'wallet' && choices.length > 1 ? (
                <div className={styles.choices}>
                  {choices.map(w => (
                    <button key={w.key} className={cx(styles.action, styles.choice)} onClick={() => void connect(w.key)} disabled={connecting}>
                      {w.name}
                    </button>
                  ))}
                </div>
              ) : (
                <button className={styles.action} onClick={step.onClick} disabled={!step.ready || busy}>
                  {step.label}
                </button>
              )}
            </li>
          ))}
        </ol>

        {Object.values(done).every(Boolean) && (
          <div className={styles.ready}>
            {t.setupReady}
            <Link to="/demo" className={styles.readyLink}>{t.setupGoToDemo} →</Link>
          </div>
        )}
      </div>
    </main>
  );
}
