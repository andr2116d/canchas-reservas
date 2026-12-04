import { generateKeyPairSync } from 'node:crypto';
import { ClienteDeCulqi, SinRespuestaDeCulqiError } from './cliente-de-culqi';
import type { ConfiguracionDeCulqi } from './configuracion-de-culqi';

const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

const configuracion = (
  extra: Partial<ConfiguracionDeCulqi> = {},
): ConfiguracionDeCulqi => ({
  llavePublica: 'pk_test_publica',
  llavePrivada: 'sk_test_privada',
  ...extra,
});

function unFetchQueResponde(estado: number, cuerpo: string) {
  const llamadas: { url: string; init: RequestInit }[] = [];
  const pedir = (url: string | URL | Request, init?: RequestInit) => {
    llamadas.push({ url: String(url), init: init ?? {} });
    return Promise.resolve(new Response(cuerpo, { status: estado }));
  };
  return { pedir: pedir as typeof fetch, llamadas };
}

describe('ClienteDeCulqi', () => {
  it('envía con la llave privada y en JSON a la API de Culqi', async () => {
    const { pedir, llamadas } = unFetchQueResponde(201, '{"object":"charge"}');
    const cliente = new ClienteDeCulqi(configuracion(), pedir);

    const respuesta = await cliente.enviar('/charges', { amount: 3000 });

    expect(respuesta).toEqual({ estado: 201, cuerpo: { object: 'charge' } });
    expect(llamadas[0].url).toBe('https://api.culqi.com/v2/charges');
    expect(llamadas[0].init.method).toBe('POST');
    expect(llamadas[0].init.headers).toMatchObject({
      Authorization: 'Bearer sk_test_privada',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(String(llamadas[0].init.body))).toEqual({ amount: 3000 });
  });

  it('con la llave RSA de backend cifra el cuerpo y manda su id', async () => {
    const { pedir, llamadas } = unFetchQueResponde(201, '{}');
    const cliente = new ClienteDeCulqi(
      configuracion({ rsaBackend: { id: 'rsa-1', llavePublica: pem } }),
      pedir,
    );

    await cliente.enviar('/charges', { email: 'ana@correo.pe' });

    expect(llamadas[0].init.headers).toMatchObject({
      'x-culqi-rsa-id': 'rsa-1',
    });
    const cuerpo = String(llamadas[0].init.body);
    expect(Object.keys(JSON.parse(cuerpo))).toEqual([
      'encrypted_data',
      'encrypted_key',
      'encrypted_iv',
    ]);
    expect(cuerpo).not.toContain('ana@correo.pe');
  });

  it('lee sin cuerpo ni cifrado', async () => {
    const { pedir, llamadas } = unFetchQueResponde(200, '{"data":[]}');
    const cliente = new ClienteDeCulqi(
      configuracion({ rsaBackend: { id: 'rsa-1', llavePublica: pem } }),
      pedir,
    );

    const respuesta = await cliente.leer('/charges?limit=100');

    expect(respuesta.cuerpo).toEqual({ data: [] });
    expect(llamadas[0].init.method).toBe('GET');
    expect(llamadas[0].init.body).toBeUndefined();
    expect(llamadas[0].init.headers).not.toHaveProperty('x-culqi-rsa-id');
  });

  it('lee un cargo por su código, que lleva mayúsculas', async () => {
    const { pedir, llamadas } = unFetchQueResponde(200, '{}');

    await new ClienteDeCulqi(configuracion(), pedir).leer(
      '/charges/chr_test_HAoMm9JRz0AOt4GI',
    );

    expect(llamadas[0].url).toBe(
      'https://api.culqi.com/v2/charges/chr_test_HAoMm9JRz0AOt4GI',
    );
  });

  it('devuelve los errores de Culqi con su estado para que el adaptador los lea', async () => {
    const { pedir } = unFetchQueResponde(
      400,
      '{"object":"error","type":"card_error"}',
    );

    const respuesta = await new ClienteDeCulqi(configuracion(), pedir).enviar(
      '/charges',
      {},
    );

    expect(respuesta).toEqual({
      estado: 400,
      cuerpo: { object: 'error', type: 'card_error' },
    });
  });

  it('sin conexión o sin respuesta a tiempo no sabe qué pasó: lanza SinRespuestaDeCulqiError', async () => {
    const pedir = (() =>
      Promise.reject(new TypeError('fetch failed'))) as typeof fetch;

    await expect(
      new ClienteDeCulqi(configuracion(), pedir).enviar('/charges', {}),
    ).rejects.toBeInstanceOf(SinRespuestaDeCulqiError);
  });

  it('una respuesta que no es JSON (una página de error de un proxy) tampoco dice qué pasó', async () => {
    const { pedir } = unFetchQueResponde(502, '<html>Bad gateway</html>');

    await expect(
      new ClienteDeCulqi(configuracion(), pedir).leer('/charges'),
    ).rejects.toBeInstanceOf(SinRespuestaDeCulqiError);
  });

  it('corta el pedido que tarda más que la espera', async () => {
    const pedir = ((_url: string, init: RequestInit) =>
      new Promise((_resolver, rechazar) => {
        init.signal?.addEventListener('abort', () =>
          rechazar(init.signal?.reason),
        );
      })) as unknown as typeof fetch;

    await expect(
      new ClienteDeCulqi(configuracion(), pedir, 10).leer('/charges'),
    ).rejects.toBeInstanceOf(SinRespuestaDeCulqiError);
  });

  it('solo acepta rutas de la API: nada de otro host', async () => {
    const { pedir } = unFetchQueResponde(200, '{}');
    const cliente = new ClienteDeCulqi(configuracion(), pedir);

    await expect(cliente.leer('//otro.com/x')).rejects.toThrow(
      'Ruta de Culqi no válida.',
    );
    await expect(cliente.leer('https://otro.com')).rejects.toThrow(
      'Ruta de Culqi no válida.',
    );
  });
});
