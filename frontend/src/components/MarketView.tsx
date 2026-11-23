import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import NumberFlow from '@number-flow/react';
import {
  AGE_FIELDS, AMOUNT_FIELDS, AVG_FIELDS, CATEGORIES, CATEGORY_LABELS, SUBCATEGORIES, SUBCATEGORY_LABELS, WEEKDAY_FIELDS,
  type AegisState, type Category, type Change, type History, type Lang, type TimeRange,
} from '../api.ts';
import { dateFigures, periodFigures, sharedFigures } from '../periodFigures.ts';
import { T } from '../i18n.ts';
import { cx } from '../cx.ts';
import { useChain } from '../app/ChainProvider.tsx';
import { useHistory } from '../hooks/useHistory.ts';
import { useNow } from '../hooks/useNow.ts';
import TrendChart from './TrendChart.tsx';
import { useTourFocus } from '../story/tourFocus.ts';
import Delta from './Delta.tsx';
import OffersBoard from './OffersBoard.tsx';
import Sparkline from './Sparkline.tsx';
import styles from './MarketView.module.css';

const TIME_RANGES: TimeRange[] = ['7d', '30d', '90d', '365d'];
// Las que caben junto a la gráfica y las categorías sin alargar la página.
const FEED_LIMIT = 10;

function subcategoryKey(sub: string): keyof AegisState {
  return ('signals' + sub[0].toUpperCase() + sub.slice(1)) as keyof AegisState;
}

type FeedLine = { category: Category; subcategory: string; qty: number };

/**
 * Qué subcategorías y cuántas unidades trae una transacción. Una señal
 * revela además lo que el cliente eligió compartir (tramos, día de la
 * compra), que la cinta no enseña.
 */
function feedLines(change: Change): FeedLine[] {
  const lines: FeedLine[] = [];
  for (const category of CATEGORIES) {
    for (const subcategory of SUBCATEGORIES[category]) {
      const qty = Number(change.delta[subcategoryKey(subcategory)] ?? 0);
      if (qty > 0) lines.push({ category, subcategory, qty });
    }
  }
  return lines;
}

function timeAgo(timestamp: number, now: number, format: Intl.RelativeTimeFormat): string {
  const seconds = Math.min(0, Math.round((timestamp - now) / 1000));
  if (seconds > -60) return format.format(seconds, 'second');
  if (seconds > -3600) return format.format(Math.round(seconds / 60), 'minute');
  if (seconds > -86400) return format.format(Math.round(seconds / 3600), 'hour');
  return format.format(Math.round(seconds / 86400), 'day');
}

/** Últimas señales que han entrado, en directo, con lo único que se sabe de ellas. */
function LiveFeed({ lang }: { lang: Lang }) {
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
    .slice(0, FEED_LIMIT);

  return (
    <section className={cx(styles.card, styles.feed)}>
      <div className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{t.marketRecent}</h3>
        {live && <span className={styles.live}>{t.signalsLive}</span>}
      </div>
      {items.length === 0 ? (
        <p className={styles.empty}>{live ? t.marketRecentEmpty : t.marketRecentOffline}</p>
      ) : (
        <ol className={styles.feedList}>
          {items.map(({ change, lines, seed }) => (
            <li key={change.height} className={cx(styles.feedItem, !initial.has(change.height) && styles.feedItemNew)}>
              <div className={styles.feedLines}>
                {seed ? (
                  <span className={styles.feedLine}>
                    {t.marketDemoData}{' '}
                    <span className={styles.qty}>×{number.format(Number(change.delta.totalSignals ?? 0))}</span>
                  </span>
                ) : lines.map(line => (
                  <span key={line.subcategory} className={styles.feedLine}>
                    <span className={styles.feedCategory}>{CATEGORY_LABELS[lang][line.category]}</span>
                    {line.subcategory !== 'other' && (
                      <>
                        {' '}<span aria-hidden="true" className={styles.feedChevron}>›</span>{' '}
                        {SUBCATEGORY_LABELS[lang][line.subcategory]}
                      </>
                    )}
                    {' '}<span className={styles.qty}>×{line.qty}</span>
                  </span>
                ))}
              </div>
              <time className={styles.feedTime} dateTime={new Date(change.timestamp).toISOString()}>
                {timeAgo(change.timestamp, now, relative)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

// Los días de la semana en el orden en que se leen (de lunes a domingo); el
// número es su posición en WEEKDAY_FIELDS (0 domingo, como el contrato).
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

type SharedRow = { key: string; label: string; count: number; change: number | null };

/** Un bloque de lo compartido: barras como las de las categorías, en el orden de sus tramos. */
function SharedBlock({ lang, title, declared = false, rows, stale, children }: {
  lang: Lang; title: string; declared?: boolean; rows: SharedRow[]; stale: boolean; children?: ReactNode;
}) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  const max = Math.max(1, ...rows.map(r => r.count));
  return (
    <section className={styles.card}>
      <div className={styles.cardHeader}>
        <h3 className={styles.cardTitle}>{title}</h3>
        {declared && <span className={styles.declared}>{t.marketDeclared}</span>}
      </div>
      <ul className={cx(styles.categoryList, stale && styles.stale)}>
        {rows.map(row => (
          <li key={row.key} className={styles.category}>
            <span className={styles.categoryName}>{row.label}</span>
            <span className={styles.barTrack}>
              <span className={styles.bar} style={{ width: `${(row.count / max) * 100}%` }} />
            </span>
            <span className={styles.categoryValue}>{number.format(row.count)}</span>
            <span className={styles.categoryChange}>
              {row.change !== null && <Delta change={row.change} locale={t.locale} />}
            </span>
          </li>
        ))}
      </ul>
      {children}
    </section>
  );
}

/**
 * Lo que comparten los clientes además de los productos, en el periodo
 * elegido: importe, días de compra (por día de la semana y por fecha de
 * compra), y edad y ticket medio, que son declarados.
 */
function SharedBlocks({ lang, data, range, stale }: { lang: Lang; data: History; range: TimeRange; stale: boolean }) {
  const t = T[lang];
  const number = new Intl.NumberFormat(t.locale);
  const rows = (figures: { field: string; count: number; change: number | null }[], labels: readonly string[]): SharedRow[] =>
    figures.map((f, i) => ({ key: f.field, label: labels[i], count: f.count, change: f.change }));
  const weekdays = sharedFigures(data, WEEKDAY_FIELDS);
  const dates = dateFigures(data);
  return (
    <div className={styles.shared}>
      <SharedBlock lang={lang} title={t.marketSpend} rows={rows(sharedFigures(data, AMOUNT_FIELDS), t.amountBands)} stale={stale} />
      <SharedBlock
        lang={lang} title={t.marketWhen} stale={stale}
        rows={WEEK_ORDER.map(day => ({ key: weekdays[day].field, label: t.weekdays[day], count: weekdays[day].count, change: weekdays[day].change }))}
      >
        {dates && (
          <div className={styles.byDate}>
            <div>
              <div className={styles.figureLabel}>{t.marketCurrentName[range]}</div>
              <div className={styles.byDateFigure}>{number.format(dates.total)}</div>
              {dates.change !== null && (
                <div className={styles.comparison}>
                  <Delta change={dates.change} locale={t.locale} /> {t.marketVsPrevious[range]}
                </div>
              )}
            </div>
            <Sparkline points={dates.daily} />
          </div>
        )}
      </SharedBlock>
      <SharedBlock lang={lang} title={t.marketAge} declared rows={rows(sharedFigures(data, AGE_FIELDS), t.ageBands)} stale={stale} />
      <SharedBlock lang={lang} title={t.marketAvgTicket} declared rows={rows(sharedFigures(data, AVG_FIELDS), t.amountBands)} stale={stale} />
    </div>
  );
}

/**
 * Mercado: lo que cualquiera puede ver del agregado en la cadena. Actividad
 * por periodo (cifra, gráfica frente al periodo anterior y categorías) y, al
 * lado, las últimas señales en directo. Debajo, lo que comparten los
 * clientes (importe, días, edad y ticket medio) y el catálogo de ofertas.
 */
export default function MarketView({ lang }: { lang: Lang }) {
  const t = T[lang];
  const tourFocus = useTourFocus('market');
  const { contractAddress } = useChain();
  const [range, setRange] = useState<TimeRange>('7d');
  const history = useHistory(range);
  const data = history.data;
  const number = new Intl.NumberFormat(t.locale);

  if (!contractAddress) {
    return (
      <div className={styles.card}>
        <p className={styles.notice}>
          {t.posDeployFirst} <Link to="/setup" className={styles.noticeLink}>{t.setupLink}</Link>
        </p>
      </div>
    );
  }

  // Las señales de una carga de datos de demo cuentan, como en la cinta, pero
  // se dice, y entonces no se compara con el periodo anterior (periodFigures).
  const { total, change, demo, categories } = data ? periodFigures(data) : { total: 0, change: null, demo: 0, categories: [] };
  // El contrato es más nuevo que el periodo: la serie empieza en su despliegue.
  const sinceDeploy = data && data.since !== null && data.since > data.to - data.span ? data.since : null;
  const maxCount = Math.max(1, ...categories.map(c => c.count));

  return (
    <div className={styles.market} data-tour={tourFocus}>
      <p className={styles.intro}>{t.marketIntro}</p>

      <div className={styles.grid}>
        <div className={styles.filters}>
          <h2 className={styles.heading}>{t.marketActivity}</h2>
          <div className={styles.ranges} role="group" aria-label={t.marketPeriod}>
            {TIME_RANGES.map(r => (
              <button key={r} className={styles.range} onClick={() => setRange(r)} aria-pressed={range === r}>
                {t.insightsRanges[r]}
              </button>
            ))}
          </div>
        </div>

        <section className={cx(styles.card, styles.activity)}>
          {data && data.current.length > 0 ? (
            <>
              <div className={styles.headline}>
                <NumberFlow className={styles.figure} value={total} locales={t.locale} />
                <div className={styles.figureLabel}>{t.marketPeriodLabel[range]}</div>
                {change !== null && (
                  <div className={styles.comparison}>
                    <Delta change={change} locale={t.locale} /> {t.marketVsPrevious[range]}
                  </div>
                )}
                {sinceDeploy !== null && (
                  <div className={styles.comparison}>
                    {t.marketSince(new Intl.DateTimeFormat(t.locale, { day: 'numeric', month: 'long' }).format(sinceDeploy))}
                  </div>
                )}
                {demo > 0 && <div className={styles.comparison}>{t.marketDemoIncluded(number.format(demo))}</div>}
              </div>
              <TrendChart current={data.current} previous={data.previous} range={data.range} lang={lang} stale={history.isPlaceholderData} />
            </>
          ) : (
            <div className={styles.placeholder}>
              <p>{history.isError ? t.marketUnavailable : t.marketLoading}</p>
              {!history.isError && <p className={styles.placeholderHint}>{t.marketLoadingHint}</p>}
            </div>
          )}
        </section>

        {data && <section className={cx(styles.card, styles.categories)}>
          <h3 className={styles.cardTitle}>{t.marketByCategory}</h3>
          <ul className={cx(styles.categoryList, history.isPlaceholderData && styles.stale)}>
            {categories.map(({ category, count, change: categoryChange }) => (
              <li key={category} className={styles.category}>
                <span className={styles.categoryName}>{CATEGORY_LABELS[lang][category]}</span>
                <span className={styles.barTrack}>
                  <span className={styles.bar} style={{ width: `${(count / maxCount) * 100}%` }} />
                </span>
                <span className={styles.categoryValue}>{number.format(count)}</span>
                <span className={styles.categoryChange}>
                  {categoryChange !== null && <Delta change={categoryChange} locale={t.locale} />}
                </span>
              </li>
            ))}
          </ul>
        </section>}

        <LiveFeed lang={lang} />
      </div>

      {data && <SharedBlocks lang={lang} data={data} range={range} stale={history.isPlaceholderData} />}

      <OffersBoard lang={lang} />
    </div>
  );
}
