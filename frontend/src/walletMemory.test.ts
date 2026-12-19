import { describe, expect, it } from 'vitest';
import { planReconnect } from './walletMemory.ts';

describe('planReconnect', () => {
  it('sin wallet recordada no pide nada', () => {
    expect(planReconnect(null, 0)).toBeNull();
  });

  it('con una que conectó bien, sí, cuando sea', () => {
    expect(planReconnect('com.midnight.1am', 9e12)?.rdns).toBe('com.midnight.1am');
  });

  it('una petición sin respuesta no se repite, salvo una recarga rápida y una sola vez', () => {
    const asked = planReconnect('com.midnight.1am', 0)!.asking(1000);
    expect(planReconnect(asked, 10_000)).toBeNull();
    const again = planReconnect(asked, 1500)!;
    expect(again.rdns).toBe('com.midnight.1am');
    expect(planReconnect(again.asking(1600), 1700)).toBeNull();
  });
});
