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
        'En producción WHATSAPP_MODO es obligatorio: «registro», «meta» o «baileys».',
      );
    return null;
  }
  if (modo === 'registro' || modo === 'baileys') return null;
  if (modo !== 'meta')
    throw new Error('WHATSAPP_MODO debe ser «registro», «meta» o «baileys».');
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

/** Con WHATSAPP_MODO=baileys se envía desde un número vinculado por WhatsApp Web (solo la demo). */
export function usaBaileys(entorno: Entorno): boolean {
  return entorno.WHATSAPP_MODO?.trim() === 'baileys';
}

/**
 * Fuera de producción, todo WhatsApp va a WHATSAPP_DESTINO_DE_PRUEBA (con código de país, sin «+»):
 * el número de prueba de Meta solo escribe a los números que se agregan en su lista.
 */
export function leerDestinoDePrueba(entorno: Entorno): string | null {
  const destino = entorno.WHATSAPP_DESTINO_DE_PRUEBA?.trim();
  if (!destino) return null;
  if (entorno.NODE_ENV === 'production')
    throw new Error(
      'En producción no se usa WHATSAPP_DESTINO_DE_PRUEBA: cada aviso va al celular del titular.',
    );
  if (!/^\d{10,15}$/.test(destino))
    throw new Error(
      'WHATSAPP_DESTINO_DE_PRUEBA lleva el código de país y el número, sin «+»: 51987654321.',
    );
  return destino;
}
