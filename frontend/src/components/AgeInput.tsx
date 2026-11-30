import type { Lang } from '../api.ts';
import { T } from '../i18n.ts';
import { MAX_AGE, MIN_AGE, parseAge, setAge } from '../account.ts';
import styles from './AgeInput.module.css';

type Props = {
  lang: Lang;
  id?: string;
  /** Lo escrito en el campo; el estado lo lleva quien lo usa (p. ej. para vaciarlo al borrar los datos). */
  text: string;
  onText: (text: string) => void;
};

/**
 * Campo de la edad de la cuenta (ver account.ts): guarda en el dispositivo
 * lo escrito solo si es una edad válida (ver parseAge); si no, no hay edad
 * que compartir y avisa debajo.
 */
export default function AgeInput({ lang, id, text, onText }: Props) {
  const t = T[lang];
  const invalid = text.trim() !== '' && parseAge(text) === null;

  function change(next: string) {
    onText(next);
    setAge(parseAge(next));
  }

  return (
    <>
      <input
        id={id} className={styles.ageInput} type="number" inputMode="numeric" min={MIN_AGE} max={MAX_AGE}
        value={text} onChange={e => change(e.target.value)} aria-invalid={invalid}
      />
      {invalid && <p className={styles.ageError}>{t.ageInvalid}</p>}
    </>
  );
}
