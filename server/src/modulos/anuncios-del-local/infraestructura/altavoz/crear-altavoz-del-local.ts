import {
  type Entorno,
  exigir,
} from '../../../../compartido/infraestructura/configuracion/configuracion';
import type { AltavozDelLocal } from '../../aplicacion/altavoz-del-local.port';
import { VoiceMonkeyAltavozAdapter } from './voice-monkey-altavoz.adapter';

const APAGADO: AltavozDelLocal = {
  encendido: false,
  anunciar: () => Promise.resolve(),
};

/**
 * El altavoz que indica `ALTAVOZ_DEL_LOCAL`: «voicemonkey» o «ninguno» (por defecto: no se
 * anuncia nada). Otro altavoz es sumar aquí su adaptador.
 */
export function crearAltavozDelLocal(entorno: Entorno): AltavozDelLocal {
  const altavoz = entorno.ALTAVOZ_DEL_LOCAL?.trim() || 'ninguno';
  if (altavoz === 'ninguno') return APAGADO;
  if (altavoz !== 'voicemonkey')
    throw new Error('ALTAVOZ_DEL_LOCAL admite «ninguno» o «voicemonkey».');
  return new VoiceMonkeyAltavozAdapter({
    token: exigir(entorno, 'VOICE_MONKEY_TOKEN'),
    altavoz: exigir(entorno, 'VOICE_MONKEY_ALTAVOZ'),
    voz: entorno.VOICE_MONKEY_VOZ?.trim() || undefined,
    idioma: entorno.VOICE_MONKEY_IDIOMA?.trim() || undefined,
  });
}
