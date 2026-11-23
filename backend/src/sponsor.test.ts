import { describe, expect, it } from 'vitest';
import { isSubmissionRejected } from './sponsor.js';

describe('isSubmissionRejected', () => {
  it('reconoce el rechazo del nodo al enviar, también dentro de la cadena de causas', () => {
    expect(isSubmissionRejected(new Error('Sponsor failed: Transaction submission error'))).toBe(true);
    const node = new Error('1010: Invalid Transaction: Custom error: 104');
    expect(isSubmissionRejected(new Error('Transaction submission failed', { cause: node }))).toBe(true);
    expect(isSubmissionRejected(new Error('wrapped', { cause: new Error('Custom error: 100') }))).toBe(true);
  });

  it('no cuenta que el bot no responda o no esté listo, ni otros códigos', () => {
    expect(isSubmissionRejected(new TypeError('fetch failed'))).toBe(false);
    expect(isSubmissionRejected(new Error('Sponsor failed: Sponsor wallet is still syncing'))).toBe(false);
    expect(isSubmissionRejected(new Error('Custom error: 1040'))).toBe(false);
    expect(isSubmissionRejected(new Error('Custom error: 117'))).toBe(false);
    expect(isSubmissionRejected(undefined)).toBe(false);
  });
});
