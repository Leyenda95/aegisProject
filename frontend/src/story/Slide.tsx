import { useEffect, useRef, useState, type CSSProperties, type Ref } from 'react';
import { Link } from 'react-router';
import { usePreferences } from '../app/PreferencesProvider.tsx';
import AegisMark from '../components/AegisMark.tsx';
import { cx } from '../cx.ts';
import { RESOURCES, type MissionStep, type SlideLayout } from './deck.ts';
import type { Item, SlideCopy } from './copy.ts';
import { STACK, STACK_GROUPS } from './ids.ts';
import type { TourId } from './tour.ts';
import Art from './art/Art.tsx';
import CoverArt from './art/CoverArt.tsx';
import DustReveal from './DustReveal.tsx';
import LockTexture from './art/LockTexture.tsx';
import Icon from './Icon.tsx';
import Rich from './Rich.tsx';
import styles from './Slide.module.css';

/** Una diapositiva: su composición (de story/deck.ts) con su texto. */
export default function Slide({ layout, copy }: { layout: SlideLayout; copy: SlideCopy }) {
  switch (layout.kind) {
    case 'cover': return <Cover copy={copy} />;
    case 'feature': return <Feature layout={layout} copy={copy} />;
    case 'contrast': return <Contrast copy={copy} />;
    case 'paradigm': return <Paradigm copy={copy} />;
    case 'stack': return <Stack copy={copy} links={layout.links} />;
    case 'mission': return <Mission copy={copy} steps={layout.steps} />;
    case 'checklist': return <Checklist copy={copy} />;
    case 'getStarted': return <GetStarted copy={copy} />;
  }
}

function Heading({ copy, center = false }: { copy: SlideCopy; center?: boolean }) {
  return (
    <div className={cx(styles.heading, center && styles.center)}>
      {copy.kicker && <p className={styles.eyebrow}>{copy.kicker}</p>}
      <h2 className={styles.title}><Rich text={copy.title} /></h2>
      {copy.body && <p className={styles.body}><Rich text={copy.body} /></p>}
    </div>
  );
}

/**
 * La bienvenida: el logo con el contorno del ojo saliendo en ondas
 * (CoverArt).
 */
function Cover({ copy }: { copy: SlideCopy }) {
  return (
    <section className={cx(styles.hero, styles.cover)}>
      <div className={styles.heroGlow} aria-hidden="true" />
      <CoverArt className={styles.coverWaves} />
      <AegisMark className={styles.heroMark} blink />
      {copy.kicker && <p className={styles.kicker}>{copy.kicker}</p>}
      <h1 className={styles.heroTitle}>{copy.title}</h1>
      {copy.body && <p className={styles.heroBody}><Rich text={copy.body} /></p>}
    </section>
  );
}

function Feature({ layout, copy }: { layout: Extract<SlideLayout, { kind: 'feature' }>; copy: SlideCopy }) {
  return (
    <section className={styles.feature} data-art={layout.art}>
      <div className={styles.featureTop}>
        <Art id={layout.art} className={styles.art} />
        <div className={styles.featureText}>
          <Heading copy={copy} />
          {layout.cta && <TourStart tour={layout.cta} />}
        </div>
      </div>
      {layout.items === 'cards' && <Cards items={copy.items ?? []} />}
      {layout.items === 'numbered' && <Numbered steps={copy.steps ?? []} />}
    </section>
  );
}

function Cards({ items }: { items: readonly Item[] }) {
  return (
    <ul className={styles.cards}>
      {items.map(item => (
        <li key={item.title} className={styles.card}>
          <h3 className={styles.cardTitle}>{item.title}</h3>
          <p className={styles.cardText}><Rich text={item.text} /></p>
        </li>
      ))}
    </ul>
  );
}

/** La lista con los números del dibujo. */
function Numbered({ steps }: { steps: readonly string[] }) {
  return (
    <ol className={styles.numbered}>
      {steps.map((step, i) => (
        <li key={step} className={styles.numberedItem}>
          <span className={styles.number}>{i + 1}</span>
          <span><Rich text={step} /></span>
        </li>
      ))}
    </ol>
  );
}

/** El botón de empezar el tour y, al lado, el de ir por libre al laboratorio de datos. */
function TourStart({ tour }: { tour: TourId }) {
  const { t } = usePreferences();
  return (
    <div className={styles.ctaRow}>
      <Link to={`/${tour}/1`} className={styles.cta}>
        {t.story.ui.startJourney} <span aria-hidden="true">→</span>
      </Link>
      <Link to="/market" className={styles.ctaSecondary}>{t.story.ui.exploreFreely}</Link>
    </div>
  );
}

/**
 * Lo público frente a lo privado, en contraste: lo que queda en
 * la cadena, claro y abierto; lo que se queda en el móvil, oscuro y cerrado.
 */
function Contrast({ copy }: { copy: SlideCopy }) {
  return (
    <section className={styles.plain}>
      <Heading copy={copy} />
      <div className={styles.columns}>
        {copy.columns?.map((column, i) => (
          <div key={column.title} className={cx(styles.side, i === 1 && styles.sideDark)}>
            {i === 1 && <LockTexture className={styles.sideRings} />}
            <span className={styles.sideBadge}><Icon id={i === 0 ? 'eye' : 'lock'} /></span>
            <h3 className={styles.sideTitle}>{column.title}</h3>
            <ul className={styles.sideList}>
              {column.items.map(item => <li key={item}><Rich text={item} /></li>)}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

const initials = (name: string) => name.split(' ').map(word => word[0]).join('');

/** Lo que queda de un dato al cerrarse: una barra lisa de más o menos su largo. */
const barWidth = (text: string) => ({ '--w': `${Math.min(Math.max(text.length, 4), 16)}ch` }) as CSSProperties;

/** El icono de incógnito (sombrero y gafas) que sustituye a la cara al cerrarse la ficha. */
function Incognito({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3.5 10.6h17v1.6h-17z" />
      <path d="M6.8 10.6l1.5-5.3a1 1 0 0 1 1.3-.7l2.4.8 2.4-.8a1 1 0 0 1 1.3.7l1.5 5.3z" />
      <circle cx="8" cy="16.4" r="2.7" />
      <circle cx="16" cy="16.4" r="2.7" />
      <path d="M10.5 15.9h3v1.1h-3z" />
    </svg>
  );
}

/**
 * Lo que dura una vuelta de la animación de la ficha, con el final a la
 * vista antes de volver a empezar: la oferta empieza a soltar polvo hacia
 * los 9 s, se ha ido del todo hacia los 10,3 s, el polvo se aclara sobre el
 * cupón hacia los 11,2 s y la vuelta se funde desde los 14,25 s (el 95 %),
 * así el cupón queda unos 3 s despejado.
 */
const PARADIGM_CYCLE_MS = 15_000;

/**
 * Cuándo empieza la oferta a deshacerse en polvo y cuánto antes se
 * enciende. Antes, la oferta se queda un rato a la vista con todas sus
 * condiciones cumplidas (la última se marca hacia los 6,8 s). El ritmo del
 * polvo va en DustReveal (flowAt).
 */
const DISSOLVE_AT_MS = 8_600;
const GLOW_LEAD_MS = 600;

/** La tarjeta de la oferta: la que se deshace en polvo y deja ver el cupón. */
function OfferCard({ offer, ref }: {
  offer: { offer: string; discount: string; clauses: readonly { text: string }[] };
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} className={styles.side}>
      <div className={styles.offerHead}>
        <span className={styles.sideBadge}><Icon id="cart" /></span>
        <h3 className={styles.sideTitle}>{offer.offer}</h3>
        <span className={styles.discount}>{offer.discount}</span>
      </div>
      <ul className={styles.clauses}>
        {offer.clauses.map((c, k) => (
          <li key={c.text} style={{ '--m': k } as CSSProperties}>
            <span className={styles.clauseTick} aria-hidden="true">✓</span>
            {c.text}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * El cambio de paradigma, animado: la ficha de una persona, todo lo que hoy
 * sabe de ella quien le hace una oferta, se cierra dato a dato: cada dato
 * se queda en una barra lisa y la cara, en un incógnito. Los que cumplen las
 * condiciones de la oferta se encienden sin abrirse, cruza la prueba y la
 * tienda concede el cupón: la oferta se enciende, se deshace en polvo
 * dorado (DustReveal) y deja al descubierto el cupón, que estaba debajo
 * todo el tiempo. La línea de tiempo va en el
 * CSS, salvo la del polvo (DISSOLVE_AT_MS); al acabar la vuelta se funde y
 * empieza otra.
 */
function Paradigm({ copy }: { copy: SlideCopy }) {
  const [run, setRun] = useState(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const couponRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => setRun(r => r + 1), PARADIGM_CYCLE_MS);
    return () => window.clearTimeout(timer);
  }, [run]);
  const p = copy.profile;
  const o = p?.offers[run % p.offers.length];
  return (
    <section className={styles.plain}>
      <Heading copy={copy} />
      {p && o && (
        <div key={run} className={styles.loop} style={{ animationDuration: `${PARADIGM_CYCLE_MS}ms` }}>
          <div className={styles.stage}>
            <div className={styles.profile}>
              <span className={styles.tag}>
                <span className={styles.tagBefore}>{p.before}</span>
                <span className={styles.tagAfter}>{p.after}</span>
              </span>
              <div className={styles.profileHead}>
                <span className={styles.avatar} aria-hidden="true">
                  <span className={styles.txt}>{initials(p.name)}</span>
                  <Incognito className={styles.incognito} />
                </span>
                <div className={styles.who}>
                  <strong className={styles.profileName}>
                    <span className={styles.txt}>{p.name}</span>
                    <span className={styles.bar} style={barWidth(p.name)} />
                  </strong>
                  <span className={styles.profileDetails}>
                    <span className={styles.txt}>{p.details}</span>
                    <span className={styles.bar} />
                  </span>
                </div>
              </div>
              <dl className={styles.fields}>
                {p.fields.map((f, i) => {
                  const m = o.clauses.findIndex(c => c.field === i);
                  return (
                  <div
                    key={f.label}
                    className={cx(styles.field, m >= 0 && styles.meets)}
                    style={{ '--i': i, '--m': Math.max(m, 0) } as CSSProperties}
                  >
                    <dt>{f.label}</dt>
                    <dd>
                      <span className={styles.txt}>{f.value}</span>
                      <span className={styles.bar} style={barWidth(f.value)} />
                    </dd>
                  </div>
                  );
                })}
              </dl>
            </div>

            <div className={styles.wire}>
              <span className={styles.proof}>
                <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 10.4l3 3L14.8 7" /></svg>
                {p.proof}
              </span>
              <span className={styles.wireLine} aria-hidden="true" />
              <span className={styles.wireNote}>{p.note}</span>
            </div>

            <div className={styles.offerStack}>
              {/* Detrás, el halo; en medio, el cupón ya en su sitio y la oferta encima,
                  tapándolo; delante, el polvo en que se deshace la oferta (DustReveal). */}
              <DustReveal card={cardRef} reveal={couponRef} at={DISSOLVE_AT_MS} lead={GLOW_LEAD_MS}>
                <div className={styles.faces}>
                  <div ref={couponRef} className={styles.coupon}>
                    <span className={styles.couponLabel}>
                      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5.5 10.4l3 3L14.8 7" /></svg>
                      {p.granted}
                    </span>
                    <strong className={styles.couponDiscount}>{o.discount}</strong>
                    <span className={styles.couponCut} aria-hidden="true" />
                    <span className={styles.couponOffer}>{o.offer}</span>
                  </div>
                  <OfferCard ref={cardRef} offer={o} />
                </div>
              </DustReveal>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Lo que Aegis usa de Midnight, en dos grupos: en la intro, solo
 * el nombre; en el resumen, con lo que hace y enlace.
 */
function Stack({ copy, links }: { copy: SlideCopy; links: boolean }) {
  const s = usePreferences().t.story;
  return (
    <section className={styles.plain}>
      <Heading copy={copy} />
      <div className={cx(styles.groups, links && styles.groupsWide)}>
        {STACK_GROUPS.map((group, gi) => (
          <div key={s.stackGroups[gi]} className={styles.group}>
            <h3 className={styles.groupTitle}>{s.stackGroups[gi]}</h3>
            <ul className={links ? styles.linkGrid : styles.chips}>
              {group.map(id => links ? (
                <li key={id}>
                  <a className={styles.linkCard} href={STACK[id].href} target="_blank" rel="noreferrer">
                    <Icon id={STACK[id].icon} className={styles.linkIcon} />
                    <span className={styles.cardTitle}>{s.stack[id].title} <span aria-hidden="true">↗</span></span>
                    <span className={styles.cardText}><Rich text={s.stack[id].text} /></span>
                  </a>
                </li>
              ) : (
                <li key={id} className={styles.chip}>
                  <Icon id={STACK[id].icon} className={styles.chipIcon} />
                  {s.stack[id].title}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

function Mission({ copy, steps }: { copy: SlideCopy; steps: readonly MissionStep[] }) {
  const { t } = usePreferences();
  return (
    <section className={styles.plain}>
      <Heading copy={copy} />
      <ol className={styles.mission}>
        {steps.map(({ id, icon }, i) => (
          <li key={id} className={styles.missionCard}>
            <span className={cx(styles.number, styles.missionNumber)}>{i + 1}</span>
            <Icon id={icon} className={styles.missionIcon} />
            <span className={styles.cardTitle}>{t.story.mission[id].title}</span>
            <span className={styles.cardText}><Rich text={t.story.mission[id].text} /></span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Checklist({ copy }: { copy: SlideCopy }) {
  return (
    <section className={styles.plain}>
      <Heading copy={copy} />
      <ul className={styles.checklist}>
        {copy.steps?.map(step => (
          <li key={step} className={styles.check}>
            <svg className={styles.checkMark} viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="10" cy="10" r="10" />
              <path d="M6 10.4l2.6 2.6L14.2 7.4" />
            </svg>
            <span><Rich text={step} /></span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Las dos tarjetas de la última diapositiva: lo que se lee y su dibujo. */
const START_CARDS = [
  { id: 'repo', art: 'repo' },
  { id: 'docs', art: 'docs' },
] as const;

/**
 * Por dónde seguir: dos tarjetas grandes con su
 * dibujo y, debajo, una franja con el correo de contacto.
 */
function GetStarted({ copy }: { copy: SlideCopy }) {
  const { t } = usePreferences();
  const r = t.story.resources;
  return (
    <section className={styles.plain}>
      <Heading copy={copy} center />
      <ul className={styles.startCards}>
        {START_CARDS.map(({ id, art }) => (
          <li key={id}>
            <a className={styles.startCard} href={RESOURCES[id].href} target="_blank" rel="noreferrer">
              <Art id={art} className={styles.startArt} />
              <span className={styles.cardTitle}>{r[id].title} <span aria-hidden="true">↗</span></span>
              <span className={styles.cardText}><Rich text={r[id].text} /></span>
            </a>
          </li>
        ))}
      </ul>
      <a className={styles.contactBar} href={RESOURCES.contact.href}>
        <Icon id={RESOURCES.contact.icon} />
        <span><strong>{r.contact.title}</strong> {r.contact.text}</span>
      </a>
    </section>
  );
}
