import { useId, useState, type ReactNode } from 'react';
import type { Lang } from '../api.ts';
import { T } from '../i18n.ts';
import { SHARE_FIELDS, SHARE_ORIGIN, setShareDefault, useShareDefaults, type ShareField, type ShareOrigin } from '../sharePrefs.ts';
import { clearVault } from '../vault.ts';
import { clearCoupons } from '../coupons.ts';
import { forgetCustomer } from '../customer.ts';
import { forgetAge } from '../account.ts';
import AgeInput from './AgeInput.tsx';
import { formatEUR } from '../catalog.ts';
import type { AverageTicket } from '../signalShare.ts';
import styles from './PrivacyPanel.module.css';

type Props = {
  lang: Lang;
  /** Cuántos tickets hay guardados en el dispositivo. */
  count: number;
  /** La edad guardada en el dispositivo (ver account.ts), o null. */
  age: number | null;
  /** El ticket medio de los recibos del dispositivo (ver averageTicket), o null sin recibos. */
  average: AverageTicket | null;
  /** Dónde se genera la prueba (ProofLocationPicker, con su estado en UserView). */
  proofPicker: ReactNode;
};

/**
 * Pestaña Privacidad del móvil: la edad de la cuenta, qué se comparte por
 * defecto al publicar, dónde se genera la prueba y borrar todo lo guardado
 * en el dispositivo.
 */
export default function PrivacyPanel({ lang, count, age, average, proofPicker }: Props) {
  const t = T[lang];
  const defaults = useShareDefaults();
  const [confirming, setConfirming] = useState(false);
  const [cleared, setCleared] = useState(false);
  // Lo escrito en el campo de la edad (ver AgeInput), aquí para vaciarlo al borrar los datos.
  const [ageText, setAgeText] = useState(() => (age === null ? '' : String(age)));
  const ageId = useId();
  const labels: Record<ShareField, [string, string]> = {
    amount: [t.shareAmount, t.shareAmountHint],
    date: [t.shareDate, t.shareDateHint],
    age: [t.shareAge, t.shareAgeHint],
    avgTicket: [t.shareAvgTicket, t.shareAvgTicketHint],
  };
  // Lo calculado en el móvil (el ticket medio) no lleva marca.
  const originMark: Partial<Record<ShareOrigin, string>> = { proven: t.shareProven, declared: t.shareDeclared };

  function clearAll() {
    clearVault();
    clearCoupons();
    forgetCustomer();
    forgetAge();
    setAgeText('');
    setConfirming(false);
    setCleared(true);
  }

  return (
    <div className={styles.panel}>
      <section className={styles.block}>
        <label className={styles.title} htmlFor={ageId}>{t.shareAge}</label>
        <p className={styles.hint}>{t.ageHint}</p>
        <AgeInput lang={lang} id={ageId} text={ageText} onText={setAgeText} />
      </section>

      <section className={styles.block}>
        <h3 className={styles.title}>{t.privacyShareTitle}</h3>
        <p className={styles.hint}>{t.privacyShareHint}</p>
        <ul className={styles.switches}>
          {SHARE_FIELDS.map(field => {
            const on = defaults.includes(field);
            return (
              <li key={field} className={styles.switchRow}>
                <span className={styles.switchText} id={`share-default-${field}`}>
                  {labels[field][0]}
                  <span className={styles.switchHint}>{labels[field][1]}</span>
                  {field === 'avgTicket' && average && (
                    <span className={styles.switchValue}>
                      {formatEUR(Number(average.cents), lang)} · {t.amountBands[Number(average.band) - 1]}
                    </span>
                  )}
                  {originMark[SHARE_ORIGIN[field]] && <span className={styles.switchMark}>{originMark[SHARE_ORIGIN[field]]}</span>}
                  {field === 'age' && on && age === null && <span className={styles.switchHint}>{t.ageMissing}</span>}
                </span>
                <button
                  type="button" role="switch" aria-checked={on} aria-labelledby={`share-default-${field}`}
                  className={styles.switch} onClick={() => setShareDefault(field, !on)}
                >
                  <span className={styles.knob} />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className={styles.block}>{proofPicker}</section>

      <section className={styles.block}>
        <h3 className={styles.title}>{t.privacyDataTitle}</h3>
        <p className={styles.hint}>{cleared && count === 0 && age === null ? t.privacyCleared : t.privacyDataHint(count)}</p>
        {confirming ? (
          <div className={styles.confirm} role="alertdialog" aria-label={t.privacyClearConfirm}>
            <p>{t.privacyClearConfirm}</p>
            <div className={styles.confirmActions}>
              <button type="button" className={styles.danger} onClick={clearAll}>
                {t.privacyClearYes}
              </button>
              <button type="button" className={styles.secondary} onClick={() => setConfirming(false)}>{t.privacyClearNo}</button>
            </div>
          </div>
        ) : (
          <button type="button" className={styles.secondary} onClick={() => setConfirming(true)} disabled={count === 0 && age === null}>
            {t.privacyClear}
          </button>
        )}
      </section>
    </div>
  );
}
