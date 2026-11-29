import { describe, expect, it } from 'vitest';
import {
  PILLAR_PARAM, catalogFigures, demoIntent, intentState, monogram, pillarForStep, pillarFromParam, withPillar,
} from './marketPillars.ts';
import type { OfferStatus } from './offers.ts';
import { TOURS } from './story/tour.ts';

describe('qué parte del Mercado está abierta', () => {
  it('fuera del tour la dice la URL, y sin nada es la inteligencia de mercado', () => {
    expect(pillarFromParam(null)).toBe('insights');
    expect(pillarFromParam('insights')).toBe('insights');
    expect(pillarFromParam('offers')).toBe('offers');
    expect(pillarFromParam('otra')).toBe('insights');
  });

  it('en el tour, el paso que resalta el catálogo lo abre; el que resalta los datos, la inteligencia de mercado', () => {
    expect(pillarForStep(['board'])).toBe('offers');
    expect(pillarForStep(['market'])).toBe('insights');
    expect(pillarForStep([])).toBe('insights');
  });

  it('en el tour, los pasos de los datos abren la inteligencia de mercado y el del catálogo, las ofertas', () => {
    const opened = TOURS.tour.filter(step => step.view === 'market').map(step => [step.id, pillarForStep(step.focus)]);
    expect(opened).toEqual([['market', 'insights'], ['buyers', 'insights'], ['board', 'offers']]);
  });

  it('al elegir una parte va en la URL solo la que no es por defecto, y se conserva el resto', () => {
    const search = new URLSearchParams('lang=en');
    const offers = withPillar(search, 'offers');
    expect(offers.get(PILLAR_PARAM)).toBe('offers');
    expect(offers.get('lang')).toBe('en');
    expect(withPillar(offers, 'insights').toString()).toBe('lang=en');
    // No toca los parámetros que recibe.
    expect(search.toString()).toBe('lang=en');
  });
});

describe('las cifras del catálogo (catalogFigures)', () => {
  const offer = (store: string, applications: number, status: OfferStatus) => ({ campaign: { store, applications }, status });

  it('sin ofertas, todo a cero', () => {
    expect(catalogFigures([])).toEqual({ total: 0, applications: 0, forYou: 0, stores: [] });
  });

  it('suma las solicitudes, cuenta solo las ofertas en las que el cliente puede hacer algo y no repite tiendas', () => {
    const figures = catalogFigures([
      offer('bb', 2, 'coupon'), offer('cc', 0, 'eligible'), offer('bb', 3, 'publishFirst'),
      offer('dd', 1, 'notYet'), offer('cc', 4, 'redeemed'), offer('ee', 0, 'expired'),
    ]);
    expect(figures).toEqual({ total: 6, applications: 10, forYou: 2, stores: ['bb', 'cc', 'dd', 'ee'] });
  });
});

describe('la insignia de una tienda (monogram)', () => {
  it('las iniciales de las dos primeras palabras, en mayúsculas', () => {
    expect(monogram('Bazar Olmo')).toBe('BO');
    expect(monogram('la percha de barrio')).toBe('LP');
  });

  it('con una palabra, su inicial; sin nombre, nada', () => {
    expect(monogram('Olmo')).toBe('O');
    expect(monogram('  ')).toBe('');
  });
});

describe('a qué se va del catálogo a la demo (demoIntent)', () => {
  it('lee lo que dejó intentState', () => {
    expect(demoIntent(intentState('offers'))).toBe('offers');
    expect(demoIntent(intentState('createOffer'))).toBe('createOffer');
    expect(demoIntent(intentState('publish'))).toBe('publish');
  });

  it('sin estado, o con uno que no es suyo, no hay nada que hacer', () => {
    expect(demoIntent(null)).toBeNull();
    expect(demoIntent(undefined)).toBeNull();
    expect(demoIntent('offers')).toBeNull();
    expect(demoIntent({ aegisIntent: 'otra' })).toBeNull();
  });
});
