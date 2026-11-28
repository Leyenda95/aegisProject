import { Link } from 'react-router';
import type { Lang } from '../api.ts';
import { T } from '../i18n.ts';
import type { Pillar } from '../marketPillars.ts';
import { useChain } from '../app/ChainProvider.tsx';
import { useTourFocus } from '../story/tourFocus.ts';
import MarketPillars from './MarketPillars.tsx';
import LabView from './lab/LabView.tsx';
import styles from './MarketView.module.css';

/**
 * Mercado: lo que cualquiera puede ver en la cadena, en dos partes, cada una
 * con su entrada en la cabecera de la demo (MarketPillars): la inteligencia
 * de mercado, que es el laboratorio de datos (components/lab), y el catálogo
 * público de ofertas.
 */
export default function MarketView({ lang, pillar }: { lang: Lang; pillar: Pillar }) {
  const t = T[lang];
  const tourFocus = useTourFocus('market');
  const { contractAddress } = useChain();

  if (!contractAddress) {
    return (
      <div className={styles.card}>
        <p className={styles.notice}>
          {t.posDeployFirst} <Link to="/setup" className={styles.noticeLink}>{t.setupLink}</Link>
        </p>
      </div>
    );
  }

  return (
    <div className={styles.market} data-tour={tourFocus}>
      <MarketPillars lang={lang} pillar={pillar}><LabView lang={lang} /></MarketPillars>
    </div>
  );
}
