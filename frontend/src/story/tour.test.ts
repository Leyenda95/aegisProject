import { describe, expect, it } from 'vitest';
import { advanceDelay, advancesOn, blocksNext, retreatsOn, cartGoal, focusState, isComplete, isDone, labTabShown, parseStep, parseTourPath, revealScroll, saleStart, TOURS, type TourFacts, type TourStep } from './tour.ts';

const TOUR: readonly TourStep[] = TOURS.tour;

const step = (patch: Partial<TourStep>): TourStep => ({ id: 'store', view: 'demo', side: 'store', focus: [], art: 'registry', ...patch });

describe('resaltado del tour', () => {
  it('sin foco no apaga nada: se ve la demo tal cual', () => {
    expect(focusState(step({ focus: [] }), 'phone')).toBeUndefined();
  });

  it('resalta lo que toca y apaga lo demás', () => {
    const s = step({ focus: ['phone'] });
    expect(focusState(s, 'phone')).toBe('selected');
    expect(focusState(s, 'ribbon')).toBe('muted');
  });

  it('con el foco en una parte de la caja, la caja no se apaga pero sí su otra parte', () => {
    const s = step({ focus: ['catalog'] });
    expect(focusState(s, 'catalog')).toBe('selected');
    expect(focusState(s, 'pos')).toBeUndefined();
    expect(focusState(s, 'basket')).toBe('muted');
  });

  it('con el foco en la caja entera, sus partes van con ella', () => {
    const s = step({ focus: ['pos'] });
    expect(focusState(s, 'pos')).toBe('selected');
    expect(focusState(s, 'catalog')).toBeUndefined();
  });

  it('el registro y el recibo son partes de la caja', () => {
    expect(focusState(step({ focus: ['registry'] }), 'pos')).toBeUndefined();
    expect(focusState(step({ focus: ['receipt'] }), 'pos')).toBeUndefined();
    expect(focusState(step({ focus: ['receipt'] }), 'registry')).toBe('muted');
  });

  it('con el foco en la wallet de la cabecera, la demo entera se apaga', () => {
    const s = step({ focus: ['wallet'] });
    expect(focusState(s, 'wallet')).toBe('selected');
    expect(focusState(s, 'pos')).toBe('muted');
  });
});

const facts = (patch: Partial<TourFacts>): TourFacts => ({
  stage: 'shop', wallet: false, cartCount: 0, cartGoal: 1,
  offerPublished: false, couponIssued: false, nothingToApply: false, ...patch,
});

describe('la cesta, venta a venta', () => {
  const addToCart = step({ waitFor: 'cart' });
  const cart = (cartCount: number, cartGoal: number) => facts({ stage: cartCount > 0 ? 'cart' : 'shop', cartCount, cartGoal });

  it('la primera venta pide un producto; a partir de la segunda, tres', () => {
    expect(cartGoal(false)).toBe(1);
    expect(cartGoal(true)).toBe(3);
  });

  it('la primera venta avanza con el primer producto', () => {
    expect(advancesOn(addToCart, cart(0, 1), cart(1, 1))).toBe(true);
  });

  it('a partir de la segunda, no avanza hasta el tercero', () => {
    expect(advancesOn(addToCart, cart(0, 3), cart(1, 3))).toBe(false);
    expect(advancesOn(addToCart, cart(1, 3), cart(2, 3))).toBe(false);
    expect(advancesOn(addToCart, cart(2, 3), cart(3, 3))).toBe(true);
  });

  it('con la señal anterior aún en el agregado, también espera al tercero', () => {
    const published = facts({ stage: 'aggregated', cartCount: 0, cartGoal: 3 });
    expect(advancesOn(addToCart, published, cart(1, 3))).toBe(false);
    expect(advancesOn(addToCart, cart(2, 3), cart(3, 3))).toBe(true);
  });

  it('con algo en la cesta ya se puede seguir con «Siguiente», sin llegar a la meta', () => {
    expect(blocksNext(addToCart, cart(0, 3))).toBe(true);
    expect(blocksNext(addToCart, cart(1, 3))).toBe(false);
  });

  it('no se da por hecha hasta la meta, salvo que ya se haya pasado a cobrar', () => {
    expect(isComplete(addToCart, cart(2, 3))).toBe(false);
    expect(isComplete(addToCart, cart(3, 3))).toBe(true);
    expect(isComplete(addToCart, facts({ stage: 'sealed', cartCount: 1, cartGoal: 3 }))).toBe(true);
  });

  it('«Nueva venta» vuelve al paso de añadir a la cesta', () => {
    expect(TOUR[saleStart('tour') - 1].waitFor).toBe('cart');
  });
});

describe('avance automático', () => {
  const charge = step({ waitFor: 'sealed' });

  it('avanza cuando la demo llega a lo que el paso pide', () => {
    expect(advancesOn(charge, facts({ stage: 'sealing' }), facts({ stage: 'sealed' }))).toBe(true);
  });

  it('no avanza en un paso sin acción', () => {
    expect(advancesOn(step({}), facts({ stage: 'cart' }), facts({ stage: 'sealed' }))).toBe(false);
  });

  it('no avanza si la demo aún no ha llegado', () => {
    expect(advancesOn(charge, facts({ stage: 'cart' }), facts({ stage: 'sealing' }))).toBe(false);
  });

  it('no avanza sin cambio: volver atrás a un paso ya hecho no rebota', () => {
    expect(advancesOn(charge, facts({ stage: 'sealed' }), facts({ stage: 'sealed' }))).toBe(false);
  });

  it('no avanza si el paso ya estaba hecho antes del cambio', () => {
    expect(advancesOn(charge, facts({ stage: 'sealed' }), facts({ stage: 'sharing' }))).toBe(false);
  });

  it('avanza aunque la demo se salte etapas', () => {
    expect(advancesOn(step({ waitFor: 'cart' }), facts({ stage: 'shop' }), facts({ stage: 'sealing' }))).toBe(true);
  });

  it('avanza al conectar la wallet', () => {
    const wallet = step({ waitFor: 'wallet', optional: true });
    expect(advancesOn(wallet, facts({}), facts({ wallet: true }))).toBe(true);
    expect(advancesOn(wallet, facts({}), facts({ stage: 'cart' }))).toBe(false);
  });
});

describe('«Siguiente» bloqueado', () => {
  it('un paso con acción lo bloquea hasta que se hace', () => {
    expect(blocksNext(step({ waitFor: 'sealed' }), facts({ stage: 'cart' }))).toBe(true);
    expect(blocksNext(step({ waitFor: 'sealed' }), facts({ stage: 'sealed' }))).toBe(false);
  });

  it('una acción opcional no lo bloquea nunca', () => {
    expect(blocksNext(step({ waitFor: 'wallet', optional: true }), facts({}))).toBe(false);
  });

  it('un paso sin acción tampoco', () => {
    expect(blocksNext(step({}), facts({}))).toBe(false);
  });
});

describe('publicar la señal', () => {
  const share = TOUR.find(s => s.id === 'share')!;

  it('es un solo paso: «Siguiente» espera a que empiece la prueba, no a que llegue la señal', () => {
    expect(blocksNext(share, facts({ stage: 'sharing' }))).toBe(true);
    expect(blocksNext(share, facts({ stage: 'proving' }))).toBe(false);
  });

  it('avanza solo unos segundos después de enviar la señal', () => {
    expect(advancesOn(share, facts({ stage: 'proving' }), facts({ stage: 'sent' }))).toBe(true);
    expect(advancesOn(share, facts({ stage: 'sharing' }), facts({ stage: 'proving' }))).toBe(false);
    expect(advanceDelay(share)).toBeGreaterThanOrEqual(2000);
  });

  it('si se cierra la ventana sin publicar, vuelve al paso del ticket', () => {
    expect(retreatsOn(share, facts({ stage: 'sharing' }), facts({ stage: 'sealed' }))).toBe(true);
    expect(retreatsOn(share, facts({ stage: 'proving' }), facts({ stage: 'sent' }))).toBe(false);
    expect(retreatsOn(share, facts({ stage: 'sealed' }), facts({ stage: 'sealed' }))).toBe(false);
  });

  it('nextFrom solo adelanta «Siguiente» a partir de su hito', () => {
    const s = step({ waitFor: 'sent', nextFrom: 'proving' });
    expect(blocksNext(s, facts({ stage: 'cart' }))).toBe(true);
    expect(blocksNext(s, facts({ stage: 'sent' }))).toBe(false);
  });
});

describe('espera antes de avanzar', () => {
  it('solo espera tras enviar la señal: el resto de pasos con acción avanza al momento', () => {
    expect(advanceDelay(step({ waitFor: 'sent' }))).toBeGreaterThan(0);
    expect(advanceDelay(step({ waitFor: 'sealed' }))).toBe(0);
    expect(advanceDelay(step({ waitFor: 'wallet' }))).toBe(0);
    expect(advanceDelay(step({}))).toBe(0);
  });
});

describe('paso hecho', () => {
  it('un paso sin acción nunca está hecho', () => {
    expect(isDone(step({}), facts({ stage: 'aggregated', wallet: true }))).toBe(false);
  });

  it('con la wallet conectada, el paso de la wallet está hecho', () => {
    expect(isDone(step({ waitFor: 'wallet' }), facts({ wallet: true }))).toBe(true);
    expect(isDone(step({ waitFor: 'wallet' }), facts({}))).toBe(false);
  });
});

describe('paso del tour en la URL', () => {
  it('acepta del 1 al último', () => {
    expect(parseStep('tour', '1')).toBe(1);
    expect(parseStep('tour', String(TOUR.length))).toBe(TOUR.length);
  });

  it('rechaza lo que no es un paso', () => {
    for (const bad of [undefined, '', '0', String(TOUR.length + 1), '2.5', 'abc', '-1']) {
      expect(parseStep('tour', bad)).toBeNull();
    }
  });
});

describe('tour de la ruta', () => {
  it('reconoce el tour y su paso', () => {
    expect(parseTourPath('/tour/3')).toEqual({ tour: 'tour', index: 3 });
  });

  it('sin paso válido, sabe que es el tour pero no el paso', () => {
    expect(parseTourPath('/tour')).toEqual({ tour: 'tour', index: null });
    expect(parseTourPath('/tour/99')).toEqual({ tour: 'tour', index: null });
  });

  it('otras rutas no son del tour', () => {
    for (const path of ['/', '/demo', '/intro/1', '/tourx/1', '/tour/1/2']) {
      expect(parseTourPath(path)).toBeNull();
    }
  });
});

describe('poner a la vista lo resaltado', () => {
  const visible = { top: 80, bottom: 800 };

  it('lo que ya se ve entero, con su margen, no se mueve', () => {
    expect(revealScroll({ top: 200, bottom: 500 }, visible, 16)).toBeNull();
  });

  it('lo que cabe pero asoma solo en parte se centra', () => {
    // Hueco con margen: de 96 a 784, centro en 440; la zona, centrada en 750.
    expect(revealScroll({ top: 600, bottom: 900 }, visible, 16)).toBe(310);
    // Pegada bajo la cabecera, sin su margen: baja (la página sube).
    expect(revealScroll({ top: 85, bottom: 300 }, visible, 16)).toBe(192.5 - 440);
  });

  it('lo que no cabe se enseña desde su principio, con su margen bajo la cabecera', () => {
    expect(revealScroll({ top: 600, bottom: 1900 }, visible, 16)).toBe(504);
    expect(revealScroll({ top: 30, bottom: 1500 }, visible, 16)).toBe(-66);
  });

  it('lo que no cabe y ya empieza justo bajo la cabecera no se mueve', () => {
    expect(revealScroll({ top: 97, bottom: 1500 }, visible, 16)).toBeNull();
  });

  it('el margen cuenta para saber si cabe', () => {
    expect(revealScroll({ top: 100, bottom: 784 }, visible, 16)).toBeNull();
    // 690 px no caben en los 688 que deja el margen: se alinea arriba.
    expect(revealScroll({ top: 100, bottom: 790 }, visible, 16)).toBe(4);
  });
});

describe('el recorrido del tour', () => {
  const ids = TOUR.map(s => s.id);

  it('el tour tiene 11 pasos, en su orden', () => {
    expect(ids).toEqual([
      'market', 'buyers', 'board', 'wallet', 'addToCart', 'charge', 'ticket', 'share', 'offer', 'apply', 'explore',
    ]);
  });

  it('empieza por los dos pilares del Mercado, solo mirando, y luego va a la compra', () => {
    const pillars = TOUR.slice(0, 3);
    expect(pillars.map(s => [s.view, s.focus])).toEqual([
      ['market', ['market']], ['market', ['market']], ['market', ['board']],
    ]);
    expect(pillars.every(s => s.waitFor === undefined)).toBe(true);
    expect(TOUR.slice(3).every(s => s.view === 'demo')).toBe(true);
  });

  it('la wallet abre la compra: al conectarla avanza, pero no la exige porque Aegis patrocina', () => {
    const wallet = TOUR[ids.indexOf('wallet')];
    expect(ids[ids.indexOf('wallet') + 1]).toBe('addToCart');
    expect(wallet.focus).toEqual(['wallet']);
    expect(wallet.waitFor).toBe('wallet');
    expect(blocksNext(wallet, facts({}))).toBe(false);
  });

  it('cobrar sella el recibo sin pasar antes por el registro, y luego va al móvil', () => {
    const charge = ids.indexOf('charge');
    expect(TOUR[charge].focus).toEqual(['basket']);
    expect(TOUR[charge].waitFor).toBe('sealed');
    expect(TOUR[charge + 1].focus).toEqual(['phone']);
    expect(TOUR.some(s => s.focus.some(f => f === 'registry' || f === 'receipt' || f === 'report'))).toBe(false);
  });

  it('no resalta dos pasos seguidos en la misma zona, salvo en otra pestaña del mercado', () => {
    for (let i = 1; i < TOUR.length; i++) {
      const [before, now] = [TOUR[i - 1], TOUR[i]];
      if (now.lab !== undefined && before.lab !== undefined) expect(now.lab).not.toBe(before.lab);
      else expect(now.focus).not.toEqual(before.focus);
    }
  });

  it('tras enviar la señal, una tienda publica su oferta', () => {
    const publish = TOUR.findIndex(s => s.waitFor === 'sent');
    expect(TOUR[publish + 1].id).toBe('offer');
  });

  it('vuelve arriba del todo en cada paso del Mercado, en la wallet y al final', () => {
    expect(TOUR.filter(s => s.top).map(s => s.id)).toEqual(['market', 'buyers', 'board', 'wallet', 'explore']);
  });
});

describe('el mercado en el tour', () => {
  const ids = TOUR.map(s => s.id);

  it('recorre la actividad y quién compra, cada uno en su pestaña, y luego el catálogo de ofertas', () => {
    expect(ids.slice(0, 3)).toEqual(['market', 'buyers', 'board']);
    expect(TOUR.slice(0, 2).map(s => [s.view, s.lab])).toEqual([['market', 'pulse'], ['market', 'buyers']]);
  });

  it('solo los pasos de la inteligencia de mercado abren una pestaña', () => {
    expect(TOUR.filter(s => s.lab !== undefined).map(s => s.id)).toEqual(['market', 'buyers']);
  });

  it('en un paso que abre pestaña se ve la suya, aunque la URL diga otra', () => {
    const buyers = TOUR[ids.indexOf('buyers')];
    expect(labTabShown(buyers, null, 'sectors')).toBe('buyers');
  });

  it('dentro de ese paso, la pestaña que se elija manda sobre la del paso', () => {
    const buyers = TOUR[ids.indexOf('buyers')];
    expect(labTabShown(buyers, 'lab', 'pulse')).toBe('lab');
  });

  it('fuera del tour, o en un paso sin pestaña, manda la URL', () => {
    expect(labTabShown(null, null, 'sectors')).toBe('sectors');
    expect(labTabShown(TOUR[ids.indexOf('board')], null, 'sectors')).toBe('sectors');
  });
});

describe('las recompensas en el tour', () => {
  const ids = TOUR.map(s => s.id);

  it('el catálogo se ve en el mercado, con el catálogo resaltado y el resto del mercado sin apagar', () => {
    const board = TOUR[ids.indexOf('board')];
    expect(board.view).toBe('market');
    expect(board.waitFor).toBeUndefined();
    expect(focusState(board, 'board')).toBe('selected');
    expect(focusState(board, 'market')).toBeUndefined();
    expect(focusState(board, 'campaign')).toBe('muted');
  });

  it('cada paso avanza solo con su hito, y con ningún otro', () => {
    const [offer, apply] = ['offer', 'apply'].map(id => TOUR[ids.indexOf(id)]);
    expect(advancesOn(offer, facts({}), facts({ offerPublished: true }))).toBe(true);
    expect(advancesOn(apply, facts({ offerPublished: true }), facts({ offerPublished: true, couponIssued: true }))).toBe(true);
    expect(advancesOn(apply, facts({}), facts({ offerPublished: true }))).toBe(false);
  });

  it('son obligatorios: «Siguiente» espera a la oferta publicada y al cupón', () => {
    const [offer, apply] = ['offer', 'apply'].map(id => TOUR[ids.indexOf(id)]);
    expect(blocksNext(offer, facts({}))).toBe(true);
    expect(blocksNext(offer, facts({ offerPublished: true }))).toBe(false);
    expect(blocksNext(apply, facts({ offerPublished: true }))).toBe(true);
    expect(blocksNext(apply, facts({ offerPublished: true, couponIssued: true }))).toBe(false);
  });

  it('aplicar no deja el tour sin salida: sin ninguna oferta a la que aplicar, «Siguiente» se desbloquea', () => {
    const apply = TOUR[ids.indexOf('apply')];
    expect(blocksNext(apply, facts({ offerPublished: true, nothingToApply: true }))).toBe(false);
    // Pero no cuenta como hecho: no avanza solo por eso.
    expect(advancesOn(apply, facts({}), facts({ nothingToApply: true }))).toBe(false);
  });

  it('la oferta resalta las herramientas enteras: el informe del agente y crear oferta, sin apagar ninguno', () => {
    const offer = TOUR[ids.indexOf('offer')];
    const apply = TOUR[ids.indexOf('apply')];
    expect(focusState(offer, 'tools')).toBe('selected');
    expect(focusState(offer, 'report')).toBeUndefined();
    expect(focusState(offer, 'campaign')).toBeUndefined();
    expect(focusState(offer, 'phone')).toBe('muted');
    expect(focusState(apply, 'offers')).toBe('selected');
    expect(focusState(apply, 'phone')).toBeUndefined();
    expect(focusState(apply, 'pos')).toBe('muted');
  });
});
