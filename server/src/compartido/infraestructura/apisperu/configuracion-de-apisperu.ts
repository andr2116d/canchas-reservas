import {
  type Entorno,
  esEntornoLocal,
  exigir,
} from '../configuracion/configuracion';

const URL_DE_APISPERU = 'https://dniruc.apisperu.com/api/v1';

export interface ConfiguracionDeApisPeru {
  url: string;
  token: string;
}

/** Lee `APISPERU_URL` (HTTPS fuera de local) y `APISPERU_TOKEN` para consultar DNI o RUC. */
export function leerConfiguracionDeApisPeru(
  entorno: Entorno,
): ConfiguracionDeApisPeru {
  const url = (entorno.APISPERU_URL?.trim() || URL_DE_APISPERU).replace(
    /\/+$/,
    '',
  );
  if (!esEntornoLocal(entorno) && !url.startsWith('https://')) {
    throw new Error('APISPERU_URL debe usar HTTPS.');
  }
  return { url, token: exigir(entorno, 'APISPERU_TOKEN') };
}

/** Parsea una respuesta JSON de APIs Perú si es un objeto simple; ante basura devuelve null. */
export function leerJsonDeApisPeru(
  texto: string,
): Record<string, unknown> | null {
  try {
    const valor: unknown = JSON.parse(texto);
    return valor && typeof valor === 'object' && !Array.isArray(valor)
      ? (valor as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
