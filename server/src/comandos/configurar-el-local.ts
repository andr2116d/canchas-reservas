import { ejecutarComando } from '../compartido/infraestructura/comandos/ejecutar-comando';
import {
  configurarElLocal,
  type ConfiguracionDelLocal,
} from './configuracion-del-local';

/** Configura el local con el JSON de CONFIGURACION_DEL_LOCAL a nombre del correo dado. */
ejecutarComando(async (app) => {
  const [correo] = process.argv.slice(2);
  const json = process.env.CONFIGURACION_DEL_LOCAL;
  if (!correo || !json)
    throw new Error(
      'Proporciona el correo de administración y CONFIGURACION_DEL_LOCAL.',
    );
  const hechos = await configurarElLocal(
    app,
    correo,
    JSON.parse(json) as ConfiguracionDelLocal,
  );
  return ['Local configurado.', ...hechos].join('\n');
}, 'No se pudo configurar el local.');
