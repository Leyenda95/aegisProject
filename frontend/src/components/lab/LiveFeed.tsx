import { useState } from 'react';
import {
  AGE_FIELDS, AMOUNT_FIELDS, AVG_FIELDS, CATEGORIES, CATEGORY_LABELS, SUBCATEGORIES, SUBCATEGORY_LABELS, WEEKDAY_FIELDS,
  type Category, type Change, type Counts, type Lang,
} from '../../api.ts';
import { useChain } from '../../app/ChainProvider.tsx';
import { cx } from '../../cx.ts';
import { useNow } from '../../hooks/useNow.ts';
import { T } from '../../i18n.ts';
import { subcategoryField } from '../../sectors.ts';
import { Panel, SectorDot } from './parts.tsx';
import styles from './Lab.module.css';

// Las que caben al lado del informe sin alargar la página.
const FEED_LIMIT = 6;

type FeedLine = { category: Category; subcategory: string; qty: number };

/** Qué subcategorías y cuántas unidades trae una transacción. */
export function feedLines(change: Pick<Change, 'delta'>): FeedLine[] {
  const lines: FeedLine[] = [];
  for (const category of CATEGORIES) {
    for (const subcategory of SUBCATEGORIES[category]) {
      const qty = Number(change.delta[subcategoryField(subcategory)] ?? 0);
      if (qty > 0) lines.push({ category, subcategory, qty });
    }
  }
  return lines;
}

/**
 * Lo que una señal compartió además de los productos: la posición del tramo
 * que subió en cada familia (importe, día de la semana, edad, ticket medio),
 * o null si no lo compartió. Si una transacción subiera más de uno de la
 * misma familia no sería una sola señal, y no se dice nada de esa familia.
 */
export function sharedOf(delta: Counts): { amount: number | null; weekday: number | null; age: number | null; avg: number | null } {
  const one = (fields: readonly (keyof Counts)[]) => {
    const hit = fields.map((f, i) => (Number(delta[f] ?? 0) > 0 ? i : -1)).filter(i => i >= 0);
    return hit.length === 1 ? hit[0] : null;
  };
  return { amount: one(AMOUNT_FIELDS), weekday: one(WEEKDAY_FIELDS), age: one(AGE_FIELDS), avg: one(AVG_FIELDS) };
}

export function timeAgo(timestamp: number, now: number, format: Intl.RelativeTimeFormat): string {
  const seconds = Math.min(0, Math.round((timestamp - now) / 1000));
  if (seconds > -60) return format.format(seconds, 'second');
  if (seconds > -3600) return format.format(Math.round(seconds / 60), 'minute');
  if (seconds > -86400) return format.format(Math.round(seconds / 3600), 'hour');
  return format.format(Math.round(seconds / 86400), 'day');
}

/**
 * Últimas señales en directo, con lo único que se sabe de cada una: sus
 * productos, su bloque (al pasar por la hora) y lo que su cliente eligió
 * compartir. Nunca quién ni en qué tienda.
 */
export default function LiveFeed({ lang, category }: { lang: Lang; category: Category | null }) {
  const t = T[lang];
  const { live, recent } = useChain();
  const now = useNow(1000);
  // Las que ya estaban al abrir la vista no se animan; las que llegan después, sí.
  const [initial] = useState(() => new Set(recent.map(change => change.height)));
  const relative = new Intl.RelativeTimeFormat(t.locale, { numeric: 'auto', style: 'short' });
  const number = new Intl.NumberFormat(t.locale);
  const items = recent
    .map(change => ({ change, lines: feedLines(change), seed: Number(change.delta.isSeeded ?? 0) > 0 }))
    .filter(item => item.seed || item.lines.length > 0)
    .filter(item => category === null || item.seed || item.lines.some(l => l.category === category))
    .slice(0, FEED_LIMIT);

  return (
    <Panel title={t.marketRecent} span={5} extra={live && <span className={styles.live}>{t.signalsLive}</span>}>
      {items.length === 0 ? (
        <p className={styles.panelEmpty}>{live ? t.marketRecentEmpty : t.marketRecentOffline}</p>
      ) : (
        <ol className={styles.feed}>
          {items.map(({ change, lines, seed }) => {
            const shared = sharedOf(change.delta);
            const chips = seed ? [] : [
              shared.amount !== null && t.amountBands[shared.amount],
              shared.weekday !== null && t.weekdays[shared.weekday],
              shared.age !== null && t.ageBands[shared.age],
              shared.avg !== null && `${t.shareAvgTicket}: ${t.amountBands[shared.avg]}`,
            ].filter(chip => chip !== false);
            return (
              <li key={change.height} className={cx(styles.feedItem, !initial.has(change.height) && styles.feedNew)}>
                <span className={styles.feedBody}>
                  {seed ? (
                    <span>{t.marketDemoData} <span className={styles.qty}>×{number.format(Number(change.delta.totalSignals ?? 0))}</span></span>
                  ) : lines.map(line => (
                    <span key={line.subcategory} title={CATEGORY_LABELS[lang][line.category]}>
                      <SectorDot category={line.category} />{SUBCATEGORY_LABELS[lang][line.subcategory]}
                      {line.qty > 1 && <span className={styles.qty}> ×{line.qty}</span>}
                    </span>
                  ))}
                  {chips.map(chip => <span key={chip} className={styles.feedChip}>{chip}</span>)}
                </span>
                <time className={styles.feedTime} dateTime={new Date(change.timestamp).toISOString()} title={`#${number.format(change.height)}`}>
                  {timeAgo(change.timestamp, now, relative)}
                </time>
              </li>
            );
          })}
        </ol>
      )}
    </Panel>
  );
}
