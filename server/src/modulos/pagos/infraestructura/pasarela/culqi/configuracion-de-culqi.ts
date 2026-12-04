import {
  type Entorno,
  exigir,
} from '../../../../../compartido/infraestructura/configuracion/configuracion';

/** Una llave RSA de Culqi: su id (cabecera `x-culqi-rsa-id`) y su llave pública en PEM. */
export interface LlaveRsaDeCulqi {
  id: string;
  llavePublica: string;
}

export interface ConfiguracionDeCulqi {
  /** Solo crea tokens: puede ir al navegador. */
  llavePublica: string;
  /** Cobra y devuelve: nunca sale del servidor. */
  llavePrivada: string;
  rsaBackend?: LlaveRsaDeCulqi;
  rsaFrontend?: LlaveRsaDeCulqi;
}

function leerLlave(
  entorno: Entorno,
  variable: string,
  prefijo: 'pk' | 'sk',
): string {
  const llave = exigir(entorno, variable).trim();
  if (
    !llave.startsWith(`${prefijo}_test_`) &&
    !llave.startsWith(`${prefijo}_live_`)
  )
    throw new Error(
      `${variable} debe empezar con ${prefijo}_test_ o ${prefijo}_live_.`,
    );
  return llave;
}

// Un .env guarda el PEM en una línea con «\n» donde van los saltos.
const conSaltosDeLinea = (pem: string) => pem.trim().replace(/\\n/g, '\n');

function leerRsa(
  entorno: Entorno,
  nombre: 'BACKEND' | 'FRONTEND',
): LlaveRsaDeCulqi | undefined {
  const variableId = `CULQI_RSA_${nombre}_ID`;
  const variableLlave = `CULQI_RSA_${nombre}_LLAVE_PUBLICA`;
  if (!entorno[variableId] && !entorno[variableLlave]) return undefined;
  return {
    id: exigir(entorno, variableId).trim(),
    llavePublica: conSaltosDeLinea(exigir(entorno, variableLlave)),
  };
}

/** Las llaves de prueba solo fuera de producción y las live solo en producción: nadie cobra dinero real probando. */
function exigirLlavesDelEntorno(entorno: Entorno, llaves: string[]) {
  const sonDePrueba = llaves.every((llave) => llave.includes('_test_'));
  if (
    entorno.NODE_ENV === 'production' &&
    llaves.some((llave) => llave.includes('_test_'))
  )
    throw new Error(
      'En producción se usan las llaves live de Culqi (pk_live_ y sk_live_).',
    );
  if (entorno.NODE_ENV !== 'production' && !sonDePrueba)
    throw new Error(
      'Fuera de producción solo se usan las llaves de prueba de Culqi (pk_test_ y sk_test_).',
    );
}

/** Las llaves de Culqi, validadas al arrancar con la pasarela «culqi». */
export function leerConfiguracionDeCulqi(
  entorno: Entorno,
): ConfiguracionDeCulqi {
  const llavePublica = leerLlave(entorno, 'CULQI_LLAVE_PUBLICA', 'pk');
  const llavePrivada = leerLlave(entorno, 'CULQI_LLAVE_PRIVADA', 'sk');
  exigirLlavesDelEntorno(entorno, [llavePublica, llavePrivada]);
  return {
    llavePublica,
    llavePrivada,
    rsaBackend: leerRsa(entorno, 'BACKEND'),
    rsaFrontend: leerRsa(entorno, 'FRONTEND'),
  };
}
