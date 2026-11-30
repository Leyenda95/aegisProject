import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { SUBCATEGORY_INDEX, SUBCATEGORY_LABELS, CATEGORY_LABELS, type Lang } from '../api.ts';
import { SUBCAT_TO_CATEGORY, formatEUR } from '../catalog.ts';
import type { ReceiptJSON } from '../lace.ts';
import { encodeReceiptForQr, receiptLink } from '../receiptCodec.ts';
import { SHARE_ORIGIN, type ShareField, type ShareOrigin } from '../sharePrefs.ts';
import { onChainPreview, purchaseDateText, shareArgs, ticketDateText } from '../signalShare.ts';
import type { SignalArgs } from '../../../contract/signal.ts';
import type { PublishStep } from '../routes/demoFlow.ts';
import { T } from '../i18n.ts';
import { cx } from '../cx.ts';
import { useDialog } from '../hooks/useDialog.ts';
import PublishProgress from './PublishProgress.tsx';
import AgeInput from './AgeInput.tsx';
import { useTourFocus } from '../story/tourFocus.ts';
import styles from './ReceiptTicket.module.css';

// Lo que el cliente puede compartir además de la categoría y la subcategoría.
// Al marcar el importe o el día se resalta su fila del ticket; y todo lo
// marcado sale en el bloque "va on-chain" tal y como lo prueba la señal:
// tramo del importe, día de la compra, tramo de edad y tramo del ticket
// medio (ver onChainPreview), nunca el valor exacto.
type OptionalField = ShareField;

// ===== VELOCIDAD DE LA CENSURA (ver también --censor-dur en ReceiptTicket.module.css) =====
const READ_MS = 1000;    // pausa con el ticket legible antes de empezar a censurar
const STAGGER_MS = 110;  // ms entre un trozo y el siguiente, SÚBELO para que tarde más en total
const MAX_STEPS = 15;    // tope: a partir de aquí los trozos ya no arrancan más tarde
// Cuándo se resalta el bloque "va on-chain" y aparece su etiqueta. Se calcula
// a partir de lo anterior para que SIEMPRE ocurra después de que la censura
// haya pasado por encima; sube KEEP_AFTER_MS si aún así te sale pronto.
const KEEP_AFTER_MS = 900; // margen tras arrancar el último trozo antes del sello
const MIDTAG_AFTER_KEEP_MS = 350; // la etiqueta "↑ ESTO VA ON-CHAIN" tras el resalte
// ========================================================================================

/** Por dónde va la publicación, una vez pulsado el botón (ver UserView). */
export type PublishProgressState = {
  step: PublishStep;
  signed: boolean;
  sponsored: boolean;
  error: string | null;
};

type Props = {
  lang: Lang;
  receipt: ReceiptJSON;
  /** Publicar, con lo que está marcado en ese momento. */
  onConfirm: (share: SignalArgs) => void;
  /** La edad de la cuenta (pestaña Privacidad), o null si no la ha escrito. */
  age: number | null;
  /** Tramo del ticket medio del dispositivo, incluido este ticket (ver averageTicketBand). */
  avgBand: bigint;
  onCancel: () => void;
  /** Deshabilita los botones, p. ej. mientras otra transacción espera confirmación. */
  confirmDisabled?: boolean;
  /** Lo que se comparte por defecto (pestaña Privacidad): sale ya marcado. */
  initialShare?: ShareField[];
  /** Contenido extra al final del menú lateral (p. ej. dónde se genera la prueba). */
  sideMenuExtra?: ReactNode;
  /** Ya se ha pulsado Publicar: en lugar del ticket, los pasos de la publicación. */
  progress?: PublishProgressState | null;
  /** La prueba se genera en el equipo del usuario. */
  localProof?: boolean;
  /** La primera vez, las tarjetas de qué acaba de pasar. */
  explain?: boolean;
  onViewMarket?: () => void;
};

/**
 * Al escanear el QR: reconstruye el ticket original. Arranca en modo "con
 * censura" (todo lo no publicado se difumina y se apaga, dejando nítidas
 * solo las subcategorías selladas) y dos botones alternan con la vista "sin
 * censura" y repiten la animación. Al publicar, enseña los pasos de verdad.
 */
export default function RedactedTicket({
  lang, receipt, onConfirm, age, avgBand, onCancel, confirmDisabled, initialShare = [], sideMenuExtra,
  progress = null, localProof = false, explain = false, onViewMarket = () => {},
}: Props) {
  const t = T[lang];
  const tourFocus = useTourFocus('sheet');
  // Esc hace lo mismo que "Descartar", que no se puede pulsar mientras otra
  // transacción espera confirmación. Publicando, Esc cierra (sigue por detrás).
  const stageRef = useRef<HTMLDivElement>(null);
  useDialog(stageRef, () => { if (progress || !confirmDisabled) onCancel(); });
  // Abierta, en el móvil la página de detrás no se desplaza (ver html.sheet-open en index.css).
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('sheet-open');
    return () => root.classList.remove('sheet-open');
  }, []);
  const [redacted, setRedacted] = useState(true);
  // Cambia al pulsar "Con censura" para reiniciar la animación (fuerza el
  // remontaje del ticket, con lo que los @keyframes vuelven a correr).
  const [playKey, setPlayKey] = useState(0);

  // Qué campos opcionales ha marcado el usuario en el menú lateral (de
  // partida, los de la pestaña Privacidad). Es lo que se publica al pulsar
  // el botón (ver share más abajo).
  const [revealed, setRevealed] = useState<Set<OptionalField>>(() => new Set(initialShare));
  // Campos que el usuario ya ha tocado al menos una vez: a partir de ahí
  // dejan de depender de la animación automática por keyframes (pensada
  // solo para la censura inicial) y pasan a una transición CSS normal, así
  // marcar/desmarcar puede desvanecerse en cualquier dirección. Los marcados
  // por defecto cuentan como tocados: se ven desde el principio.
  const [touched, setTouched] = useState<Set<OptionalField>>(() => new Set(initialShare));
  function toggle(field: OptionalField) {
    setRevealed(prev => {
      const next = new Set(prev);
      if (next.has(field)) next.delete(field); else next.add(field);
      return next;
    });
    setTouched(prev => (prev.has(field) ? prev : new Set(prev).add(field)));
  }
  const isOn = (field: OptionalField) => revealed.has(field);
  /**
   * Clase y estilo de un trozo de un campo opcional. Hasta que el usuario lo
   * toca sigue la censura automática de siempre (con su retardo, ver veil
   * más abajo); desde entonces se ve o se atenúa según esté marcado (ver
   * .shown y .hidden en ReceiptTicket.module.css).
   */
  function optional(field: OptionalField, extra?: string) {
    if (!touched.has(field)) return { className: cx(styles.censor, extra), style: veil() };
    return { className: cx(styles.censor, extra, isOn(field) ? styles.shown : styles.hidden) };
  }
  /** Fila de un campo opcional: realzada mientras está marcado. */
  const optionalRow = (field: OptionalField, extra?: string) => cx(styles.row, extra, isOn(field) && styles.rowOn);

  // Los argumentos de la señal con lo marcado ahora mismo, y lo que dejan ver
  // on-chain: lo mismo se pinta en el sello y se manda al pulsar Publicar.
  const share = shareArgs(revealed, { age, avgBand });
  const onChain = onChainPreview(receipt, share);
  const dayLabel = onChain.day && `${t.weekdays[onChain.day.weekday]} ${purchaseDateText(onChain.day, t.locale)}`;
  const amountLabel = (band: number) => t.amountBands[band - 1];
  // Lo calculado en el móvil (el ticket medio) no lleva marca.
  const originMark: Partial<Record<ShareOrigin, string>> = { proven: t.shareProven, declared: t.shareDeclared };
  // Sin edad declarada, la fila de la edad la pide aquí mismo (ver AgeInput);
  // en cuanto se escribe una válida, la guarda la cuenta y llega por la prop age.
  const [ageText, setAgeText] = useState('');
  const sharedLines: [string, string][] = [];
  if (onChain.amountBand !== null) sharedLines.push([t.shareAmount, amountLabel(onChain.amountBand)]);
  if (dayLabel) sharedLines.push([t.shareDate, dayLabel]);
  if (onChain.ageBand !== null) sharedLines.push([t.shareAge, t.ageBands[onChain.ageBand - 1]]);
  if (onChain.avgBand !== null) sharedLines.push([t.shareAvgTicket, amountLabel(onChain.avgBand)]);

  /** Interruptor del menú lateral, con su marca (lo prueba el recibo, lo calcula el móvil o lo declara el cliente) y, marcado, lo que se comparte. */
  function toggleRow(field: OptionalField, label: string, hint: string, value: ReactNode) {
    const id = `opt-${field}`;
    return (
      <div className={styles.toggleRow}>
        <input type="checkbox" id={id} checked={isOn(field)} onChange={() => toggle(field)} />
        <div className={styles.toggleBody}>
          <label className={styles.toggleLabel} htmlFor={id}>{label}</label>
          <div className={styles.toggleHint}>{hint}</div>
          {originMark[SHARE_ORIGIN[field]] && <div className={styles.shareMark}>{originMark[SHARE_ORIGIN[field]]}</div>}
          {isOn(field) && value}
        </div>
      </div>
    );
  }

  const when = new Date(Number(receipt.timestamp));
  // Con censura y el día compartido, el mismo que el bloque "va on-chain"; sin
  // censura, la fecha real, que cuadra con la hora de al lado (ver ticketDateText).
  const dateStr = ticketDateText(receipt, onChain.day, t.locale, { plain: !redacted });
  const timeStr = when.toLocaleTimeString(t.locale, { hour: '2-digit', minute: '2-digit' });
  const ticketNo = receipt.nonce.slice(0, 8).toUpperCase();
  // El mismo QR que dio la caja, en pequeño: el ticket lo lleva como uno de papel.
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    encodeReceiptForQr(receipt)
      .then(code => QRCode.toDataURL(receiptLink(code), { margin: 1, width: 180 }))
      .then(url => { if (live) setQr(url); })
      .catch(() => {});
    return () => { live = false; };
  }, [receipt]);

  // Rollup sellado (lo que se queda nítido).
  const sealed = (Array.isArray(receipt.lines) ? receipt.lines : [])
    .filter(l => l && typeof l.subcategory === 'number' && typeof l.qty === 'number')
    .map(l => {
      const key = SUBCATEGORY_INDEX[l.subcategory] ?? 'other';
      return {
        qty: l.qty,
        amountCents: Number(l.amount) || 0,
        subLabel: SUBCATEGORY_LABELS[lang][key] ?? key,
        catLabel: CATEGORY_LABELS[lang][SUBCAT_TO_CATEGORY[key] ?? 'other'],
      };
    });

  // Detalle por producto (solo pantalla). Si no viene, se deriva del rollup.
  const cleanItems = Array.isArray(receipt.items)
    ? receipt.items.filter(it => it && typeof it.name === 'string' && typeof it.qty === 'number' && typeof it.unitCents === 'number')
    : [];
  const sealedTotal = sealed.reduce((s, l) => s + l.amountCents, 0);
  const itemsTotal = cleanItems.reduce((s, it) => s + it.unitCents * it.qty, 0);
  const totalCents = itemsTotal || sealedTotal;
  const base = Math.round(totalCents / 1.21);
  const vat = totalCents - base;
  const items = cleanItems.length > 0
    ? cleanItems
    : sealed.map(l => ({ name: l.subLabel, qty: l.qty, unitCents: l.qty ? Math.round(l.amountCents / l.qty) : 0 }));

  // Cada trozo se difumina un poco más tarde que el anterior (ver consts arriba).
  let step = 0;
  const veil = () => ({ animationDelay: `${READ_MS + Math.min(step++, MAX_STEPS) * STAGGER_MS}ms` });

  // Trozos censurables antes del bloque sellado: 5 fijos (cabecera, dirección,
  // fecha, hora, nº ticket) + 2 por línea de producto + 6 (subtotal/IVA/total).
  const censorsBeforeSeal = 11 + items.length * 2;
  const keepDelayMs = READ_MS + Math.min(censorsBeforeSeal - 1, MAX_STEPS) * STAGGER_MS + KEEP_AFTER_MS;
  const midTagDelayMs = keepDelayMs + MIDTAG_AFTER_KEEP_MS;

  // Al final de <body>: el móvil de la demo va fijo al bajar (sticky), y
  // dentro de él la ventana quedaría por debajo de la cabecera.
  return createPortal(
    <div className={cx(styles.overlay, tourFocus === 'muted' && styles.overlayWaiting)} onClick={onCancel}>
      <div ref={stageRef} role="dialog" aria-modal="true" aria-label={t.publishSignal} tabIndex={-1} className={cx(styles.stage, 'tour-loose')} data-tour={tourFocus} onClick={e => e.stopPropagation()}>
      <div className={styles.panel}>
        {progress ? (
          <PublishProgress
            lang={lang}
            step={progress.step}
            local={localProof}
            signed={progress.signed}
            sponsored={progress.sponsored}
            error={progress.error}
            explain={explain}
            onClose={onCancel}
            onViewMarket={onViewMarket}
          />
        ) : <>
        <div className={`${styles.wrap} ${styles.enter}`}>
          <div
            key={`${redacted ? 'r' : 'p'}-${playKey}`}
            className={`${styles.ticket} ${redacted ? styles.redacted : ''}`}
          >
            <div className={`${styles.head} ${styles.censor} ${styles.censorBlock}`} style={veil()}>AEGIS STORE</div>
            <div className={`${styles.sub} ${styles.censor} ${styles.censorBlock}`} style={veil()}>{t.receiptAddr}</div>

            <hr className={styles.rule} />
            <div className={optionalRow('date')}>
              <span {...optional('date')}>{dateStr}</span>
              <span className={styles.censor} style={veil()}>{timeStr}</span>
            </div>
            <div className={styles.row}>
              <span className={`${styles.censor} ${styles.dim}`} style={veil()}>{t.receiptNumber} #{ticketNo}</span>
            </div>

            <hr className={styles.rule} />
            <div className={styles.items}>
              {items.map((it, i) => (
                <div className={styles.row} key={i}>
                  <span className={cx(styles.censor, styles.item)} style={veil()}>{it.qty}× {it.name}</span>
                  <span className={styles.censor} style={veil()}>{formatEUR(it.unitCents * it.qty, lang)}</span>
                </div>
              ))}
            </div>

            <hr className={styles.rule} />
            <div className={styles.row}>
              <span className={`${styles.censor} ${styles.dim}`} style={veil()}>{t.receiptSubtotal}</span>
              <span className={`${styles.censor} ${styles.dim}`} style={veil()}>{formatEUR(base, lang)}</span>
            </div>
            <div className={styles.row}>
              <span className={`${styles.censor} ${styles.dim}`} style={veil()}>{t.receiptVat}</span>
              <span className={`${styles.censor} ${styles.dim}`} style={veil()}>{formatEUR(vat, lang)}</span>
            </div>
            <div className={optionalRow('amount', styles.total)}>
              <span {...optional('amount')}>{t.receiptTotal}</span>
              <span {...optional('amount')}>{formatEUR(totalCents, lang)}</span>
            </div>

            <hr className={styles.rule} />
            <div className={styles.seal}>
              <div className={styles.keep} style={{ animationDelay: `${keepDelayMs}ms` }}>
                {sealed.map((l, i) => (
                  <div className={styles.row} key={i}>
                    <span className={styles.item}>{l.catLabel} › {l.subLabel}</span>
                    <span>×{l.qty}</span>
                  </div>
                ))}
                {sharedLines.map(([label, value]) => (
                  <div className={styles.row} key={label}>
                    <span className={styles.item}>{label}</span>
                    <span>{value}</span>
                  </div>
                ))}
              </div>
              <div className={styles.midTag} style={{ animationDelay: `${midTagDelayMs}ms` }}>{t.redactMidtag}</div>
            </div>

            <div className={`${styles.censor} ${styles.censorBlock}`} style={veil()}>
              {qr && <img className={styles.qrSmall} src={qr} alt="QR" />}
            </div>
          </div>
        </div>

        <div className={styles.modes}>
          <button
            className={`${styles.modeBtn} ${!redacted ? styles.modeBtnOn : ''}`}
            onClick={() => setRedacted(false)}
            aria-pressed={!redacted}
          >
            {t.redactShowPlain}
          </button>
          <button
            className={`${styles.modeBtn} ${redacted ? styles.modeBtnOn : ''}`}
            onClick={() => { setRedacted(true); setPlayKey(k => k + 1); }}
            aria-pressed={redacted}
          >
            {t.redactShowRedacted}
          </button>
        </div>

        <div className={styles.caption}>
          {redacted
            ? <><strong>{t.redactOnlyThis}</strong><br />{t.redactRest}</>
            : <><strong>{t.redactPlainTitle}</strong><br />{t.redactPlainText}</>}
        </div>

        <div className={styles.actions}>
          <button className={styles.confirmBtn} onClick={() => onConfirm(share)} disabled={confirmDisabled}>{t.publishSignal}</button>
          <button className={styles.discardBtn} onClick={onCancel} disabled={confirmDisabled}>{t.redactDiscard}</button>
        </div>
        </>}
      </div>

      {!progress && <div className={styles.sideMenu}>
        <div className={styles.sideMenuTitle}>{t.shareTitle}</div>
        <div className={styles.previewNote}>{t.sharePreviewNote}</div>

        <div className={`${styles.toggleRow} ${styles.disabled}`}>
          <input type="checkbox" checked disabled />
          <div className={styles.toggleBody}>
            <label className={styles.toggleLabel}>{t.shareCategory}</label>
            <div className={styles.toggleHint}>{t.shareMandatoryHint}</div>
          </div>
        </div>

        <div className={`${styles.toggleRow} ${styles.disabled}`}>
          <input type="checkbox" checked disabled />
          <div className={styles.toggleBody}>
            <label className={styles.toggleLabel}>{t.shareSubcategory}</label>
            <div className={styles.toggleHint}>{t.shareMandatoryHint}</div>
          </div>
        </div>

        {toggleRow('amount', t.shareAmount, t.shareAmountHint,
          onChain.amountBand !== null && <div className={styles.avgValue}>{amountLabel(onChain.amountBand)}</div>)}
        {toggleRow('date', t.shareDate, t.shareDateHint, dayLabel && <div className={styles.avgValue}>{dayLabel}</div>)}
        {toggleRow('age', t.shareAge, t.shareAgeHint, onChain.ageBand !== null
          ? <div className={styles.avgValue}>{t.ageBands[onChain.ageBand - 1]}</div>
          : age === null && (
            <div className={styles.toggleHint}>
              {t.ageNotDeclared}
              <AgeInput lang={lang} text={ageText} onText={setAgeText} />
            </div>
          ))}
        {toggleRow('avgTicket', t.shareAvgTicket, t.shareAvgTicketHint,
          onChain.avgBand !== null && <div className={styles.avgValue}>{amountLabel(onChain.avgBand)}</div>)}

        {sideMenuExtra}
      </div>}
      </div>
    </div>,
    document.body,
  );
}
