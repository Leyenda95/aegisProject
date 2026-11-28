// Nombres de las dimensiones del constructor y de cada una de sus claves
// (las de GET /crosses y las de los contadores), en el idioma elegido.
import { CATEGORIES, CATEGORY_LABELS, CATEGORY_STATE_KEY, SUBCATEGORY_LABELS, type Lang } from '../../api.ts';
import { T } from '../../i18n.ts';
import type { Dimension } from '../../lab.ts';

/** Nombre de una dimensión, reutilizando los textos que ya existen. */
export function dimensionName(dim: Dimension, lang: Lang): string {
  const t = T[lang];
  return {
    cat: t.shareCategory, sub: t.shareSubcategory, amount: t.shareAmount,
    weekday: t.shareDate, age: t.marketAge, avg: t.shareAvgTicket,
  }[dim];
}

/**
 * Nombre de una clave: un contador de categoría (signalsFashion) o de
 * subcategoría (signalsShoes), o la posición de un tramo. El día de la
 * semana va en el orden del contrato (0 domingo).
 */
export function keyLabel(dim: Dimension, key: string, lang: Lang): string {
  const t = T[lang];
  if (dim === 'cat') {
    const category = CATEGORIES.find(c => CATEGORY_STATE_KEY[c] === key);
    return category ? CATEGORY_LABELS[lang][category] : key;
  }
  if (dim === 'sub') {
    const sub = key.startsWith('signals') ? key.slice(7).toLowerCase() : key;
    return SUBCATEGORY_LABELS[lang][sub] ?? key;
  }
  const i = Number(key);
  const list = dim === 'amount' || dim === 'avg' ? t.amountBands : dim === 'age' ? t.ageBands : t.weekdays;
  return list[i] ?? key;
}
