import { describe, expect, it, vi } from 'vitest';
import { backendErrorText, isRetrySignal, parseErrorBody, RequestError, requestError, retryIfOvertaken } from './backendError.ts';
import { T } from './i18n.ts';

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

  it('RETRY_SIGNAL, con el error de envío de siempre, nunca el mensaje en inglés', () => {
    const e = new RequestError('State changed, prove again', 409, 'RETRY_SIGNAL');
    expect(backendErrorText(e, 'es')).toBe(T.es.sendSignalError);
    expect(backendErrorText(e, 'en')).toBe(T.en.sendSignalError);
  });

  it('sin código, con uno desconocido o con otro error, undefined', () => {
    expect(backendErrorText(new RequestError('x', 400), 'es')).toBeUndefined();
    expect(backendErrorText(new RequestError('x', 400, 'NOPE'), 'es')).toBeUndefined();
    expect(backendErrorText(new RequestError('x', 400, 'toString'), 'es')).toBeUndefined();
    expect(backendErrorText(new Error('x'), 'es')).toBeUndefined();
  });
});

describe('retryIfOvertaken', () => {
  const overtaken = () => new RequestError('State changed, prove again', 409, 'RETRY_SIGNAL');

  it('si sale bien, una sola vez', async () => {
    const attempt = vi.fn(async () => 'ok');
    await expect(retryIfOvertaken(attempt, 'fallo', 0)).resolves.toBe('ok');
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('si otra transacción se adelanta, vuelve a probar una vez sin avisar', async () => {
    const attempt = vi.fn().mockRejectedValueOnce(overtaken()).mockResolvedValueOnce(true);
    await expect(retryIfOvertaken(attempt, 'fallo', 0)).resolves.toBe(true);
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('si vuelve a pasar, el error de esa acción y no más intentos', async () => {
    const attempt = vi.fn().mockRejectedValue(overtaken());
    await expect(retryIfOvertaken(attempt, 'No se pudo completar la solicitud', 0)).rejects.toThrow('No se pudo completar la solicitud');
    expect(attempt).toHaveBeenCalledTimes(2);
  });

  it('otros errores no se reintentan', async () => {
    const attempt = vi.fn().mockRejectedValue(new RequestError('Too many', 429, 'TOO_MANY_SPONSORED'));
    await expect(retryIfOvertaken(attempt, 'fallo', 0)).rejects.toThrow('Too many');
    expect(attempt).toHaveBeenCalledTimes(1);
  });

  it('espera antes de volver a probar', async () => {
    vi.useFakeTimers();
    try {
      const attempt = vi.fn().mockRejectedValueOnce(overtaken()).mockResolvedValueOnce('ok');
      const result = retryIfOvertaken(attempt, 'fallo');
      await vi.advanceTimersByTimeAsync(5_000);
      expect(attempt).toHaveBeenCalledTimes(1);
      await vi.advanceTimersByTimeAsync(1_000);
      await expect(result).resolves.toBe('ok');
    } finally {
      vi.useRealTimers();
    }
  });

  it('isRetrySignal solo reconoce ese código', () => {
    expect(isRetrySignal(overtaken())).toBe(true);
    expect(isRetrySignal(new RequestError('x', 409))).toBe(false);
    expect(isRetrySignal(new Error('RETRY_SIGNAL'))).toBe(false);
  });
});
