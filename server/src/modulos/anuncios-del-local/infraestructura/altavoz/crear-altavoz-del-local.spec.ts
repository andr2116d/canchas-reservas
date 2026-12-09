import { crearAltavozDelLocal } from './crear-altavoz-del-local';
import { VoiceMonkeyAltavozAdapter } from './voice-monkey-altavoz.adapter';

describe('crearAltavozDelLocal', () => {
  const fetchOriginal = global.fetch;
  afterEach(() => {
    global.fetch = fetchOriginal;
  });

  it('sin indicarlo, el altavoz queda apagado y no se anuncia nada', () => {
    expect(crearAltavozDelLocal({}).encendido).toBe(false);
  });

  it('con Voice Monkey usa su token y el altavoz elegido', () => {
    const altavoz = crearAltavozDelLocal({
      ALTAVOZ_DEL_LOCAL: 'voicemonkey',
      VOICE_MONKEY_TOKEN: 'token',
      VOICE_MONKEY_ALTAVOZ: 'echo-del-local',
    });

    expect(altavoz).toBeInstanceOf(VoiceMonkeyAltavozAdapter);
    expect(altavoz.encendido).toBe(true);
  });

  it('sin voz ni idioma habla con Mia, en español de México, y no con el acento del Echo', async () => {
    const llamadas: RequestInit[] = [];
    global.fetch = ((_url: string, init: RequestInit) => {
      llamadas.push(init);
      return Promise.resolve(new Response('{"success":true}'));
    }) as unknown as typeof fetch;
    const altavoz = crearAltavozDelLocal({
      ALTAVOZ_DEL_LOCAL: 'voicemonkey',
      VOICE_MONKEY_TOKEN: 'token',
      VOICE_MONKEY_ALTAVOZ: 'echo-del-local',
    });

    await altavoz.anunciar('Hola');

    expect(JSON.parse(llamadas[0].body as string)).toMatchObject({
      voice: 'Mia',
      language: 'es-MX',
    });
  });

  it('con Voice Monkey exige el token y el altavoz', () => {
    expect(() =>
      crearAltavozDelLocal({ ALTAVOZ_DEL_LOCAL: 'voicemonkey' }),
    ).toThrow('Falta la variable de entorno VOICE_MONKEY_TOKEN.');
    expect(() =>
      crearAltavozDelLocal({
        ALTAVOZ_DEL_LOCAL: 'voicemonkey',
        VOICE_MONKEY_TOKEN: 'token',
      }),
    ).toThrow('Falta la variable de entorno VOICE_MONKEY_ALTAVOZ.');
  });

  it('rechaza un altavoz que no conoce', () => {
    expect(() => crearAltavozDelLocal({ ALTAVOZ_DEL_LOCAL: 'google' })).toThrow(
      'ALTAVOZ_DEL_LOCAL admite «ninguno» o «voicemonkey».',
    );
  });
});
