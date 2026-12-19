import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { NETWORK_ID } from '../chainConfig.ts';
import {
  connectWallet, isWalletDisconnected, listWallets, walletEvents,
  type ConnectedAPI, type WalletInfo,
} from '../lace.ts';
import { loadWallet, planReconnect, saveWallet } from '../walletMemory.ts';
import { usePreferences } from './PreferencesProvider.tsx';

type Wallet = {
  /** La wallet conectada (Lace, 1AM...), o null. */
  wallet: ConnectedAPI | null;
  address: string | null;
  /** Wallets instaladas entre las que elegir, cuando hay más de una. */
  choices: WalletInfo[];
  connecting: boolean;
  /** La extensión tarda en responder: se está despertando y su ventana saldrá en breve. */
  slow: boolean;
  error: string | null;
  /** Sin clave: conecta la única wallet instalada, o pide elegir si hay varias. */
  connect: (walletKey?: string) => Promise<void>;
};

const WalletContext = createContext<Wallet | null>(null);

// Al cerrar la ventana de la wallet, su promesa puede no contestar nunca: si
// el foco vuelve a la página y en este margen no hay respuesta, el botón se
// suelta. Si el foco no llega a irse, se suelta pasado GIVE_UP_MS.
const BACK_GRACE_MS = 1500;
const GIVE_UP_MS = 60_000;
// Lo que se espera a que la extensión aparezca en window.midnight al cargar.
const INJECT_WAIT_MS = 3000;

/** Una petición de conexión: `auto`, sin clic de por medio; `back`, el usuario está de vuelta en la página. */
type Attempt = { auto: boolean; done: boolean; back: () => void };

export function WalletProvider({ children }: { children: ReactNode }) {
  const { t } = usePreferences();
  const [wallet, setWallet] = useState<ConnectedAPI | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [choices, setChoices] = useState<WalletInfo[]>([]);
  const [connecting, setConnecting] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // El último intento: uno anterior que conteste tarde no pisa al actual.
  const attempt = useRef<Attempt | null>(null);

  async function open(info: WalletInfo) {
    const connected = await connectWallet(info.key, NETWORK_ID);
    const { unshieldedAddress } = await connected.getUnshieldedAddress();
    setWallet(connected);
    setAddress(unshieldedAddress);
    setError(null);
    saveWallet(info.rdns);
  }

  async function connect(walletKey?: string) {
    setError(null);
    const pending = attempt.current;
    if (pending && !pending.done) {
      // La reconexión automática sigue en marcha: el clic se suma a ella, sin
      // abrir otra ventana.
      if (pending.auto) {
        pending.auto = false;
        setConnecting(true);
        pending.back();
      }
      return;
    }
    const wallets = listWallets();
    if (!walletKey) {
      if (wallets.length === 0) { setError(t.noWalletFound); return; }
      if (wallets.length > 1) { setChoices(wallets); return; }
      walletKey = wallets[0].key;
    }
    const info = wallets.find(w => w.key === walletKey);
    if (!info) { setError(t.noWalletFound); return; }
    setChoices([]);
    setConnecting(true);
    saveWallet(null); // Se recuerda al conectar (ver open).
    await request(info, false);
  }

  // Una sola petición. Si falla o no contesta, la wallet se olvida: no se
  // vuelve a pedir sin un clic.
  async function request(info: WalletInfo, auto: boolean) {
    setSlow(false);
    const release = (connected = false) => {
      if (mine.done) return;
      mine.done = true;
      clearTimeout(slowTimer);
      clearTimeout(giveUpTimer);
      window.removeEventListener('focus', mine.back);
      setConnecting(false);
      setSlow(false);
      if (!connected) saveWallet(null);
    };
    const mine: Attempt = { auto, done: false, back: () => setTimeout(() => release(), BACK_GRACE_MS) };
    attempt.current = mine;
    const slowTimer = setTimeout(() => { if (!mine.auto) setSlow(true); }, 4000);
    const giveUpTimer = setTimeout(() => release(), GIVE_UP_MS);
    window.addEventListener('focus', mine.back);
    try {
      await open(info);
      release(true);
    }
    catch (e: any) {
      if (mine === attempt.current && !mine.auto) setError(isWalletDisconnected(e) ? t.walletConnectionLost : e?.message || t.connectionFailed);
      release();
    }
  }

  // Al cargar, se vuelve a conectar sola la última wallet, en cuanto la
  // extensión aparece. La API no dice si el sitio sigue autorizado: si no lo
  // está, la wallet puede abrir su ventana, pero una sola vez (ver request).
  useEffect(() => {
    const plan = planReconnect(loadWallet(), performance.timeOrigin);
    if (!plan) { saveWallet(null); return; }
    const started = Date.now();
    const timer = setInterval(() => {
      const info = listWallets().find(w => w.rdns === plan.rdns);
      if (!info && Date.now() - started < INJECT_WAIT_MS) return;
      clearInterval(timer);
      // Si mientras tanto se ha pulsado el botón, manda ese intento.
      if (!info || attempt.current) return;
      saveWallet(plan.asking(Date.now()));
      void request(info, true);
    }, 100);
    return () => clearInterval(timer);
  }, []);

  // La wallet cortó la sesión a mitad de una acción (ver lace.ts): se da por
  // desconectada, para volver a conectarla desde la cabecera.
  useEffect(() => {
    const lost = () => {
      saveWallet(null);
      setWallet(null);
      setAddress(null);
      setError(t.walletConnectionLost);
    };
    walletEvents.addEventListener('disconnected', lost);
    return () => walletEvents.removeEventListener('disconnected', lost);
  }, [t]);

  return (
    <WalletContext value={{ wallet, address, choices, connecting, slow, error, connect }}>
      {children}
    </WalletContext>
  );
}

export function useWallet(): Wallet {
  const value = useContext(WalletContext);
  if (!value) throw new Error('useWallet necesita WalletProvider');
  return value;
}
