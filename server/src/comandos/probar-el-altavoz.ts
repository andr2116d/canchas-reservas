import { ejecutarComando } from '../compartido/infraestructura/comandos/ejecutar-comando';
import {
  ALTAVOZ_DEL_LOCAL,
  type AltavozDelLocal,
} from '../modulos/anuncios-del-local/aplicacion/altavoz-del-local.port';

const SALUDO =
  'Hola, soy el altavoz de La Previa. Desde ahora anuncio las reservas y los turnos del local.';

// Hace hablar al Echo del local con el altavoz configurado, sin crear ninguna reserva.
ejecutarComando(async (app) => {
  const altavoz = app.get<AltavozDelLocal>(ALTAVOZ_DEL_LOCAL);
  if (!altavoz.encendido)
    return 'El altavoz está apagado: pon ALTAVOZ_DEL_LOCAL=voicemonkey con su token y su altavoz.';
  await altavoz.anunciar(SALUDO);
  return 'Listo: el Echo debió decir el saludo.';
}, 'No se pudo probar el altavoz.');
