import { VoiceMonkeyAltavozAdapter } from './voice-monkey-altavoz.adapter';

function unFetchQueResponde(estado: number, cuerpo: string) {
  const llamadas: { url: string; init: RequestInit }[] = [];
  const pedir = (url: string, init?: RequestInit) => {
    llamadas.push({ url, init: init ?? {} });
    return Promise.resolve(new Response(cuerpo, { status: estado }));
  };
  return { pedir: pedir as unknown as typeof fetch, llamadas };
}

const CONFIGURACION = { token: 'token-secreto', altavoz: 'echo-del-local' };

describe('VoiceMonkeyAltavozAdapter', () => {
  it('pide decir el texto en el altavoz, con el token en la cabecera y no en la dirección', async () => {
    const { pedir, llamadas } = unFetchQueResponde(
      200,
      '{"success":true,"data":"OK"}',
    );
    const altavoz = new VoiceMonkeyAltavozAdapter(CONFIGURACION, pedir);

    await altavoz.anunciar('Valeria llegó para su turno en la Cancha 3.');

    expect(llamadas[0].url).toBe('https://api-v3.voicemonkey.io/announce');
    expect(llamadas[0].init.method).toBe('POST');
    expect(llamadas[0].init.headers).toMatchObject({
      Authorization: 'Bearer token-secreto',
      'Content-Type': 'application/json',
    });
    expect(JSON.parse(llamadas[0].init.body as string)).toEqual({
      device: 'echo-del-local',
      speech: 'Valeria llegó para su turno en la Cancha 3.',
    });
  });

  it('agrega la voz y el idioma solo si se configuran', async () => {
    const { pedir, llamadas } = unFetchQueResponde(200, '{"success":true}');
    const altavoz = new VoiceMonkeyAltavozAdapter(
      { ...CONFIGURACION, voz: 'Lupe', idioma: 'es-US' },
      pedir,
    );

    await altavoz.anunciar('Hola');

    expect(JSON.parse(llamadas[0].init.body as string)).toMatchObject({
      voice: 'Lupe',
      language: 'es-US',
    });
  });

  it('falla si Voice Monkey rechaza el anuncio, sin repetir el texto ni el token', async () => {
    for (const [estado, cuerpo] of [
      [401, '{"success":false,"error":"INVALID_TOKEN"}'],
      [429, '{"success":false,"error":"THROTTLED"}'],
      [200, '{"success":false}'],
      [200, 'no es json'],
    ] as const) {
      const { pedir } = unFetchQueResponde(estado, cuerpo);
      const error = await new VoiceMonkeyAltavozAdapter(CONFIGURACION, pedir)
        .anunciar('Valeria llegó')
        .then(
          () => undefined,
          (e: unknown) => e as Error,
        );

      expect(error).toBeInstanceOf(Error);
      expect(error?.message).not.toMatch(/Valeria|token-secreto/);
    }
  });

  it('falla si Voice Monkey no responde', async () => {
    const sinRespuesta = (() =>
      Promise.reject(new TypeError('sin red'))) as unknown as typeof fetch;

    await expect(
      new VoiceMonkeyAltavozAdapter(CONFIGURACION, sinRespuesta).anunciar(
        'Hola',
      ),
    ).rejects.toThrow('Voice Monkey no respondió.');
  });
});
