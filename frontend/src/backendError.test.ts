import { describe, expect, it } from 'vitest';
import { backendErrorText, parseErrorBody, RequestError, requestError } from './backendError.ts';

const response = (status: number, body: string) => new Response(body, { status });

describe('parseErrorBody', () => {
  it('lee error y código del JSON', () => {
    expect(parseErrorBody('{"error":"Too many","code":"TOO_MANY_CAMPAIGNS"}')).toEqual({ error: 'Too many', code: 'TOO_MANY_CAMPAIGNS' });
  });

  it('ignora lo que no es ese JSON', () => {
    expect(parseErrorBody('Bad gateway')).toEqual({});
    expect(parseErrorBody('null')).toEqual({});
    expect(parseErrorBody('{"error":1,"code":2}')).toEqual({});
  });
});

describe('requestError', () => {
  it('con JSON, su mensaje, su código y el estado HTTP', async () => {
    const e = await requestError(response(429, '{"error":"Too many reports","code":"TOO_MANY_INSIGHTS"}'));
    expect(e).toBeInstanceOf(RequestError);
    expect([e.message, e.code, e.status]).toEqual(['Too many reports', 'TOO_MANY_INSIGHTS', 429]);
  });

  it('sin error en el JSON, el mensaje por defecto; sin él, el cuerpo', async () => {
    expect((await requestError(response(500, '{}'), 'Failed to build')).message).toBe('Failed to build');
    expect((await requestError(response(502, 'Bad gateway'))).message).toBe('Bad gateway');
    expect((await requestError(response(500, ''))).message).toBe('Request failed (500)');
  });
});

describe('backendErrorText', () => {
  it('traduce los códigos conocidos', () => {
    const e = new RequestError('Too many offers', 429, 'TOO_MANY_CAMPAIGNS');
    expect(backendErrorText(e, 'es')).toBe('Has publicado muchas ofertas en poco tiempo. Prueba dentro de un rato.');
    expect(backendErrorText(e, 'en')).toBe("You've published a lot of offers in a short time. Try again in a while.");
  });

  it('sin código, con uno desconocido o con otro error, undefined', () => {
    expect(backendErrorText(new RequestError('x', 400), 'es')).toBeUndefined();
    expect(backendErrorText(new RequestError('x', 400, 'NOPE'), 'es')).toBeUndefined();
    expect(backendErrorText(new RequestError('x', 400, 'toString'), 'es')).toBeUndefined();
    expect(backendErrorText(new Error('x'), 'es')).toBeUndefined();
  });
});
