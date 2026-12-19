import { afterEach, describe, expect, it, vi } from 'vitest';
import { connectWallet, isDeliberateWalletRejection, isWalletDisconnected, laceBalanceAndSubmit } from './lace.ts';

describe('isWalletDisconnected', () => {
  it('reconoce el código Disconnected de la spec', () => {
    expect(isWalletDisconnected({ type: 'DAppConnectorAPIError', code: 'Disconnected', reason: 'This connection has ended.' })).toBe(true);
  });

  it('reconoce los textos de las wallets que no mandan código', () => {
    expect(isWalletDisconnected(new Error('Not connected to wallet'))).toBe(true);
    expect(isWalletDisconnected(new Error('Wallet API shutdown'))).toBe(true);
    expect(isWalletDisconnected(new Error('This API can no longer be used'))).toBe(true);
  });

  it('no confunde otros fallos con una desconexión', () => {
    expect(isWalletDisconnected(new Error('Request failed'))).toBe(false);
    expect(isWalletDisconnected({ code: 'Rejected', reason: 'The user declined' })).toBe(false);
    expect(isWalletDisconnected(undefined)).toBe(false);
  });
});

describe('isDeliberateWalletRejection', () => {
  it('solo cuenta lo que el usuario rechazó', () => {
    expect(isDeliberateWalletRejection({ code: 'Rejected' })).toBe(true);
    expect(isDeliberateWalletRejection({ code: 'PermissionRejected' })).toBe(true);
    expect(isDeliberateWalletRejection({ code: 'Disconnected' })).toBe(false);
  });
});

// Cada petición puede abrir la ventana de la wallet: un fallo no la repite.
describe('peticiones a la wallet', () => {
  afterEach(() => vi.unstubAllGlobals());

  const failures = [new Error('Request failed'), { code: 'Rejected', reason: 'User rejected the pending transaction' }, undefined];

  it('conectar se pide una sola vez, falle como falle', async () => {
    for (const failure of failures) {
      const connect = vi.fn(() => Promise.reject(failure));
      vi.stubGlobal('window', { midnight: { '1am': { connect } } });
      await expect(connectWallet('1am', 'preprod')).rejects.toBe(failure);
      expect(connect).toHaveBeenCalledTimes(1);
    }
  });

  it('firmar también', async () => {
    for (const failure of [failures[0], { ...failures[1] as object, message: 'User rejected the pending transaction' }]) {
      const balanceUnsealedTransaction = vi.fn(() => Promise.reject(failure));
      await expect(laceBalanceAndSubmit({ balanceUnsealedTransaction, getUnshieldedAddress: vi.fn() }, '00')).rejects.toBe(failure);
      expect(balanceUnsealedTransaction).toHaveBeenCalledTimes(1);
    }
  });
});
