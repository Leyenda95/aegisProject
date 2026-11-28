import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addCoupon, clearCoupons, markRedeemed, type Coupon } from './coupons.ts';
import { deviceList } from './deviceList.ts';
import type { ReceiptJSON } from './lace.ts';
import { addReceipt, clearVault, markPublished, markReviewed } from './vault.ts';

function fakeBrowser() {
  const data = new Map<string, string>();
  const target = new EventTarget();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  });
  vi.stubGlobal('window', target);
  return { data, target };
}

beforeEach(() => { fakeBrowser(); });
afterEach(() => vi.unstubAllGlobals());

describe('una lista guardada en el dispositivo', () => {
  it('lo que se guarda es lo que se lee, también desde otra instancia (otra pestaña)', () => {
    deviceList<number>('k').write([1, 2]);
    expect(deviceList<number>('k').read()).toEqual([1, 2]);
  });

  it('devuelve el mismo array mientras nada cambie', () => {
    const list = deviceList<number>('k');
    list.write([1]);
    expect(list.read()).toBe(list.read());
  });

  it('avisa del cambio a quien escucha', () => {
    const { target } = fakeBrowser();
    const heard = vi.fn();
    target.addEventListener('device-list:k', heard);
    deviceList<number>('k').write([1]);
    expect(heard).toHaveBeenCalledOnce();
  });

  it.each([['texto corrupto', '{no es json'], ['algo que no es una lista', '{"a":1}']])('con %s guardado, empieza de cero', (_name, raw) => {
    const { data } = fakeBrowser();
    data.set('k', raw);
    expect(deviceList<number>('k').read()).toEqual([]);
  });

  it('con el almacenamiento bloqueado, la lista vive en memoria', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
    });
    const list = deviceList<number>('k');
    list.write([7]);
    expect(list.read()).toEqual([7]);
  });
});

const receipt = (nonce: string): ReceiptJSON => ({ store: 'aa', lines: [], timestamp: '1', nonce });
const readVault = () => deviceList<{ receipt: ReceiptJSON; publishedAt?: number; sponsored?: boolean; reviewStars?: number }>('aegis-vault-v2').read();

describe('los tickets del cliente', () => {
  it('el más nuevo va primero y el mismo ticket no se guarda dos veces', () => {
    addReceipt(receipt('a'));
    addReceipt(receipt('b'));
    addReceipt(receipt('a'));
    expect(readVault().map(e => e.receipt.nonce)).toEqual(['b', 'a']);
  });

  it('publicar y reseñar marcan solo ese ticket', () => {
    addReceipt(receipt('a'));
    addReceipt(receipt('b'));
    markPublished('a', true);
    markReviewed('a', 4);
    const [b, a] = readVault();
    expect(a).toMatchObject({ sponsored: true, reviewStars: 4 });
    expect(a.publishedAt).toBeTypeOf('number');
    expect(b.publishedAt).toBeUndefined();
  });

  it('"Borrar mis datos" no deja ninguno', () => {
    addReceipt(receipt('a'));
    clearVault();
    expect(readVault()).toEqual([]);
  });
});

const coupon = (campaignId: string): Coupon => ({ campaignId, key: 'k', store: 'aa', discount: 15, receiptNonce: 'n', appliedAt: 1 });
const readCoupons = () => deviceList<Coupon>('aegis-coupons-v1').read();

describe('los cupones del cliente', () => {
  it('hay uno por campaña, y canjear marca solo el suyo', () => {
    addCoupon(coupon('0'));
    addCoupon(coupon('1'));
    addCoupon({ ...coupon('0'), key: 'otra' });
    markRedeemed('1');
    const [one, zero] = readCoupons();
    expect(readCoupons()).toHaveLength(2);
    expect(zero.key).toBe('k');
    expect(one.redeemedAt).toBeTypeOf('number');
    expect(zero.redeemedAt).toBeUndefined();
    // Si el catálogo y la pestaña Ofertas lo marcan los dos, se queda la primera fecha.
    const first = one.redeemedAt;
    vi.spyOn(Date, 'now').mockReturnValue(first! + 1000);
    markRedeemed('1');
    vi.restoreAllMocks();
    expect(readCoupons()[0].redeemedAt).toBe(first);
  });

  it('con la llave canjeada, solo marca el cupón si la llave es la suya', () => {
    addCoupon({ ...coupon('3'), key: 'ab' });
    markRedeemed('3', 'cd');
    expect(readCoupons()[0].redeemedAt).toBeUndefined();
    markRedeemed('3', 'AB');
    expect(readCoupons()[0].redeemedAt).toBeTypeOf('number');
  });

  it('"Borrar mis datos" no deja ninguno', () => {
    addCoupon(coupon('0'));
    clearCoupons();
    expect(readCoupons()).toEqual([]);
  });
});
