import type { AltavozDelLocal } from '../../aplicacion/altavoz-del-local.port';

const ANUNCIO = 'https://api-v3.voicemonkey.io/announce';
// Lo que se espera a Voice Monkey antes de dar el anuncio por fallido y reintentarlo.
const ESPERA = 10_000;

export interface ConfiguracionDeVoiceMonkey {
  token: string;
  /** El id del «Speaker» de Voice Monkey que habla en el Echo del local. */
  altavoz: string;
  /** Una voz de Alexa; si falta, la del Echo. */
  voz?: string;
  /** Un idioma BCP-47, como «es-US»; si falta, el del Echo. */
  idioma?: string;
}

/**
 * Dice el texto en el Echo del local con la API de anuncios de Voice Monkey. El token va en la
 * cabecera, nunca en la dirección, y los errores no repiten el texto ni el token.
 */
export class VoiceMonkeyAltavozAdapter implements AltavozDelLocal {
  readonly encendido = true;

  constructor(
    private readonly configuracion: ConfiguracionDeVoiceMonkey,
    private readonly pedirHttp: typeof fetch = fetch,
  ) {}

  async anunciar(texto: string): Promise<void> {
    const { token, altavoz, voz, idioma } = this.configuracion;
    const respuesta = await this.pedirHttp(ANUNCIO, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        device: altavoz,
        speech: texto,
        ...(voz && { voice: voz }),
        ...(idioma && { language: idioma }),
      }),
      signal: AbortSignal.timeout(ESPERA),
    }).catch(() => {
      throw new Error('Voice Monkey no respondió.');
    });
    const cuerpo = (await respuesta.json().catch(() => null)) as {
      success?: boolean;
    } | null;
    if (!respuesta.ok || cuerpo?.success !== true)
      throw new Error(`Voice Monkey rechazó el anuncio (${respuesta.status}).`);
  }
}
