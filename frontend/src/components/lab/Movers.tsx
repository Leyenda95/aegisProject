import { CATEGORY_LABELS, SUBCATEGORY_LABELS, type Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
import type { SubcategoryRow } from '../../sectors.ts';
import { Change, Panel, SectorDot } from './parts.tsx';
import styles from './Lab.module.css';

// Con estos nombres hace falta decir el sector: también hay ropa y calzado en Moda.
const NAMED_BY_SECTOR = new Set(['clothing', 'footwear']);

/**
 * Lo que más sube o lo que más baja (ver movers en sectors.ts): subcategoría
 * con el color de su sector, unidades y variación. Si no hay ninguna, lo dice.
 */
export default function Movers({ lang, title, empty, rows }: {
  lang: Lang;
  title: string;
  empty: string;
  rows: readonly SubcategoryRow[];
}) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale, { useGrouping: true });
  return (
    <Panel title={title} span={4}>
      {rows.length === 0 ? <p className={styles.panelEmpty}>{empty}</p> : (
        <table className={styles.rows}>
          <thead>
            <tr><th scope="col">{t.shareSubcategory}</th><th scope="col">{t.lab.units}</th><th scope="col">{t.lab.change}</th></tr>
          </thead>
          <tbody>
            {rows.map(row => (
              <tr key={row.subcategory} title={CATEGORY_LABELS[lang][row.category]}>
                <td>
                  <SectorDot category={row.category} />{SUBCATEGORY_LABELS[lang][row.subcategory]}
                  {NAMED_BY_SECTOR.has(row.subcategory) && <small> {CATEGORY_LABELS[lang][row.category]}</small>}
                </td>
                <td>{number.format(row.units)}</td>
                <td><Change change={row.change} locale={t.locale} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}
