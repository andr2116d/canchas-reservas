import type { ConfiguracionDeMeta } from './cloud-api-de-meta';

// La versión de la Graph API de los ejemplos de Meta al implementarlo (2026-12-04).
const VERSION_POR_DEFECTO = 'v27.0';

type Entorno = Record<string, string | undefined>;

/**
 * Con WHATSAPP_MODO=meta se envía por la Cloud API y hacen falta el id del número y el token; si
 * no, se registra sin enviar. En producción el modo es obligatorio.
 */
export function leerConfiguracionDeWhatsapp(
  entorno: Entorno,
): ConfiguracionDeMeta | null {
  const modo = entorno.WHATSAPP_MODO?.trim();
  if (!modo) {
    if (entorno.NODE_ENV === 'production')
      throw new Error(
        'En producción WHATSAPP_MODO es obligatorio: «registro» o «meta».',
      );
    return null;
  }
  if (modo === 'registro') return null;
  if (modo !== 'meta')
    throw new Error('WHATSAPP_MODO debe ser «registro» o «meta».');
  const idDelNumero = entorno.WHATSAPP_ID_DEL_NUMERO?.trim();
  const token = entorno.WHATSAPP_TOKEN?.trim();
  if (!idDelNumero || !/^\d+$/.test(idDelNumero))
    throw new Error('Falta WHATSAPP_ID_DEL_NUMERO (solo números).');
  if (!token) throw new Error('Falta WHATSAPP_TOKEN para enviar por WhatsApp.');
  return {
    idDelNumero,
    token,
    version: entorno.WHATSAPP_VERSION?.trim() || VERSION_POR_DEFECTO,
  };
}
