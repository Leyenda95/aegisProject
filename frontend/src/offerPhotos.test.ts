import { describe, expect, it } from 'vitest';
import { COLORS, SUBCATEGORY_INDEX } from './api.ts';
import { PRODUCTS } from './catalog.ts';
import { offerPhotos, photoUrl } from './offerPhotos.ts';
import type { StoreId } from './rewards.ts';

const sub = (name: string) => SUBCATEGORY_INDEX.indexOf(name);
const color = (name: string) => (COLORS as readonly string[]).indexOf(name);
const ids = (list: readonly { id: string }[]) => list.map(p => p.id);

describe('las fotos de una oferta (offerPhotos)', () => {
  it('de una subcategoría: un producto de esa subcategoría', () => {
    const [photo, ...rest] = offerPhotos({ subcategory: sub('outerwear') }, 'e', '7');
    expect(rest).toEqual([]);
    expect(photo.subcategory).toBe('outerwear');
  });

  it('si pide un color y lo hay, de ese color', () => {
    for (const seed of ['1', '2', '3', '4', '5']) {
      expect(ids(offerPhotos({ subcategory: sub('shoes'), color: color('brown') }, 'd', seed))).toEqual(['botas-cuero']);
      expect(ids(offerPhotos({ subcategory: sub('bottoms'), color: color('blue') }, 'e', seed))).toEqual(['vaqueros-slim']);
    }
  });

  it('si pide un color que no hay, uno cualquiera de la subcategoría', () => {
    const [photo] = offerPhotos({ subcategory: sub('outerwear'), color: color('pink') }, 'e', '3');
    expect(photo.subcategory).toBe('outerwear');
  });

  it('siempre la misma para la misma oferta, y no todas la misma', () => {
    const reward = { subcategory: sub('mobile') };
    expect(offerPhotos(reward, 'a', '12')).toEqual(offerPhotos(reward, 'a', '12'));
    const seen = new Set(Array.from({ length: 20 }, (_, i) => offerPhotos(reward, 'a', String(i))[0].id));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('nunca la tarjeta regalo', () => {
    for (let i = 0; i < 30; i++) {
      expect(ids(offerPhotos({ subcategory: sub('other') }, 'a', String(i)))).toEqual(['articulo-vario']);
    }
    for (const store of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q'] as const) {
      for (let i = 0; i < 10; i++) expect(ids(offerPhotos({}, store, String(i)))).not.toContain('tarjeta-regalo');
    }
  });

  it('de toda la tienda: tres productos distintos de lo que vende', () => {
    const photos = offerPhotos({}, 'c', '4');
    expect(photos).toHaveLength(3);
    expect(new Set(ids(photos)).size).toBe(3);
    expect(photos.map(p => p.subcategory)).toEqual(['equipment', 'footwear', 'supplements']);
  });

  it('cada tienda demo tiene sus tres fotos', () => {
    for (const store of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm', 'n', 'o', 'p', 'q'] satisfies StoreId[]) expect(offerPhotos({}, store, '1')).toHaveLength(3);
  });

  it('de una tienda que no es de la demo: la foto de un comercio', () => {
    expect(ids(offerPhotos({}, undefined, '1'))).toEqual(['tienda-local']);
  });

  it('las fotos son las .webp del catálogo', () => {
    const product = PRODUCTS.find(p => p.id === 'camisa-lino')!;
    expect(photoUrl(product)).toBe('/images/products/camisa-lino.webp');
  });
});
