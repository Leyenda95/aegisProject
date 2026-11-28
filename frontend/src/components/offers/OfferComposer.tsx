import {
  CATEGORIES, CATEGORY_LABELS, COLORS, COLOR_LABELS, STORE_RULES, SUBCATEGORIES, SUBCATEGORY_LABELS,
  type ColorName, type Lang, type StoreRuleName,
} from '../../api.ts';
import { SIZE_OPTIONS, sizeKindOf, sizeLabel } from '../../catalog.ts';
import { T } from '../../i18n.ts';
import type { OfferForm, RewardForm } from '../../offers.ts';

// El formulario de crear una oferta, en tres trozos que cada sitio coloca a
// su manera: las herramientas de tienda de la demo (CampaignTool) y Mi tienda
// del catálogo (StoreDesk). El borrador lo guarda quien los usa.

const RECENCY_DAYS = [0, 30, 90, 365];

/** Número del desplegable de tallas: '' es "cualquiera". */
const sizeValue = (v: string): number | null => (v === '' ? null : Number(v));

/** Las clases de cada sitio: el campo (etiqueta con su control) y el texto de la etiqueta. */
export type ComposerClasses = { field: string; label: string };

/** Las subcategorías por las que se puede preguntar o que se pueden premiar, agrupadas por categoría. */
function SubcategoryOptions({ lang, empty }: { lang: Lang; empty: string }) {
  return (
    <>
      <option value="">{empty}</option>
      {CATEGORIES.filter(c => c !== 'other').map(category => (
        <optgroup key={category} label={CATEGORY_LABELS[lang][category]}>
          {SUBCATEGORIES[category].map(sub => <option key={sub} value={sub}>{SUBCATEGORY_LABELS[lang][sub]}</option>)}
        </optgroup>
      ))}
    </>
  );
}

function ColorOptions({ lang }: { lang: Lang }) {
  return (
    <>
      <option value="">{T[lang].campaignAnyColor}</option>
      {COLORS.filter(c => c !== 'none').map(c => <option key={c} value={c}>{COLOR_LABELS[lang][c]}</option>)}
    </>
  );
}

/** Qué ofrece la tienda: una subcategoría (o toda la tienda) y, si se quiere, un color. */
export function RewardFields({ lang, offered, onChange, classes }: {
  lang: Lang; offered: RewardForm; onChange: (next: RewardForm) => void; classes: ComposerClasses;
}) {
  const t = T[lang];
  return (
    <>
      <label className={classes.field}>
        <span className={classes.label}>{t.campaignOffer}</span>
        <select value={offered.subcategory} onChange={e => onChange({ ...offered, subcategory: e.target.value })}>
          <SubcategoryOptions lang={lang} empty={t.campaignOfferAll} />
        </select>
      </label>
      <label className={classes.field}>
        <span className={classes.label}>{t.campaignOfferColor}</span>
        <select
          value={offered.color} disabled={!offered.subcategory}
          onChange={e => onChange({ ...offered, color: e.target.value as ColorName | '' })}
        >
          <ColorOptions lang={lang} />
        </select>
      </label>
    </>
  );
}

/** Para quien cumpla: qué compró, color, tallas, importe mínimo, cuándo y dónde. */
export function ConditionFields({ lang, form, onChange, classes }: {
  lang: Lang; form: OfferForm; onChange: (next: OfferForm) => void; classes: ComposerClasses;
}) {
  const t = T[lang];
  const set = (patch: Partial<OfferForm>) => onChange({ ...form, ...patch });
  const sizeKind = sizeKindOf(form.subcategory);
  return (
    <>
      <label className={classes.field}>
        <span className={classes.label}>{t.campaignWhat}</span>
        <select value={form.subcategory} onChange={e => set({ subcategory: e.target.value, sizeMin: null, sizeMax: null })}>
          <SubcategoryOptions lang={lang} empty={t.campaignAnySubcategory} />
        </select>
      </label>

      <label className={classes.field}>
        <span className={classes.label}>{t.campaignColor}</span>
        <select value={form.color} onChange={e => set({ color: e.target.value as ColorName | '' })}>
          <ColorOptions lang={lang} />
        </select>
      </label>

      {sizeKind && (['sizeMin', 'sizeMax'] as const).map(bound => (
        <label key={bound} className={classes.field}>
          <span className={classes.label}>{bound === 'sizeMin' ? t.campaignSizeFrom : t.campaignSizeTo}</span>
          <select value={form[bound] ?? ''} onChange={e => set({ [bound]: sizeValue(e.target.value) })}>
            <option value="">{t.campaignAnySize}</option>
            {SIZE_OPTIONS[sizeKind].map(v => <option key={v} value={v}>{sizeLabel(sizeKind, v)}</option>)}
          </select>
        </label>
      ))}

      <label className={classes.field}>
        <span className={classes.label}>{t.campaignMinAmount}</span>
        <input type="text" inputMode="decimal" value={form.minAmount} placeholder="0" onChange={e => set({ minAmount: e.target.value })} />
      </label>

      <label className={classes.field}>
        <span className={classes.label}>{t.campaignRecency}</span>
        <select value={form.days} onChange={e => set({ days: Number(e.target.value) })}>
          {RECENCY_DAYS.map(d => <option key={d} value={d}>{d === 0 ? t.campaignAnyTime : t.campaignLastDays(d)}</option>)}
        </select>
      </label>

      <label className={classes.field}>
        <span className={classes.label}>{t.campaignWhere}</span>
        <select value={form.where} onChange={e => set({ where: e.target.value as StoreRuleName })}>
          {STORE_RULES.map(rule => (
            <option key={rule} value={rule}>
              {rule === 'any' ? t.campaignWhereAny : rule === 'same' ? t.campaignWhereSame : t.campaignWhereOther}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

/** El descuento, de 1 a 100. */
export function DiscountField({ lang, discount, onChange, classes }: {
  lang: Lang; discount: number; onChange: (next: number) => void; classes: ComposerClasses;
}) {
  return (
    <label className={classes.field}>
      <span className={classes.label}>{T[lang].campaignDiscount}</span>
      <input
        type="number" min={1} max={100} value={discount}
        onChange={e => onChange(Math.min(100, Math.max(1, Math.round(Number(e.target.value)) || 1)))}
      />
    </label>
  );
}
