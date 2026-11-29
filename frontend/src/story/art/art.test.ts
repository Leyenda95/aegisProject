import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Lang } from '../../api.ts';
import { PreferencesProvider } from '../../app/PreferencesProvider.tsx';
import type { ArtId } from '../ids.ts';
import { TOURS } from '../tour.ts';
import Art from './Art.tsx';

const IDS: ArtId[] = [
  'disclaimer', 'problem', 'idea', 'players', 'flow', 'ready', 'beyond', 'repo', 'docs',
  'wallet', 'registry', 'counters', 'vault', 'cart', 'seal', 'qr', 'disclosure', 'proof', 'market', 'agent',
  'offer', 'credential', 'coupon', 'explore', 'buyers', 'crosses', 'shelf',
];

function draw(id: ArtId, lang: Lang): string {
  vi.stubGlobal('localStorage', { getItem: (key: string) => (key === 'aegis-lang' ? lang : null), setItem: () => {} });
  return renderToStaticMarkup(createElement(PreferencesProvider, null, createElement(Art, { id })));
}

describe('las ilustraciones del recorrido', () => {
  beforeEach(() => vi.stubGlobal('navigator', { language: 'es-ES' }));
  afterEach(() => vi.unstubAllGlobals());

  it.each(IDS.flatMap(id => [[id, 'es'], [id, 'en']] as const))('%s se dibuja en %s sin medidas rotas', (id, lang) => {
    const svg = draw(id, lang);
    expect(svg).toContain('<svg');
    expect(svg).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('los rótulos cambian con el idioma', () => {
    expect(draw('offer', 'es')).toContain('Deportes › Calzado');
    expect(draw('offer', 'en')).toContain('Sports › Footwear');
    expect(draw('coupon', 'en')).toContain('Store');
  });

  it('cada paso del tour tiene su propio dibujo', () => {
    const arts = TOURS.tour.map(step => step.art);
    expect(new Set(arts).size).toBe(arts.length);
  });
});
