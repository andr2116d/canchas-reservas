import { createHash, timingSafeEqual } from 'node:crypto';
import { CODIGO_DE_ORDEN } from './ordenes-de-culqi';

const CAMBIO_DE_ESTADO = 'order.status.changed';

function leerData(data: unknown): Record<string, unknown> | null {
  if (data && typeof data === 'object') return data as Record<string, unknown>;
  if (typeof data !== 'string') return null;
  try {
    const leido: unknown = JSON.parse(data);
    return leido && typeof leido === 'object'
      ? (leido as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

/**
 * La orden de un aviso `order.status.changed` de Culqi, o null. Del aviso solo se toma el código:
 * Culqi no lo firma, así que lo que pasó se pregunta a su API con la llave privada.
 */
export function ordenDelEvento(cuerpo: unknown): string | null {
  if (!cuerpo || typeof cuerpo !== 'object') return null;
  const evento = cuerpo as Record<string, unknown>;
  if (evento.type !== CAMBIO_DE_ESTADO) return null;
  const id = leerData(evento.data)?.id;
  return typeof id === 'string' && CODIGO_DE_ORDEN.test(id) ? id : null;
}

const huella = (texto: string) => createHash('sha256').update(texto).digest();

/** Compara en tiempo constante la clave de la dirección del aviso con la configurada. */
export function claveDelAvisoValida(
  configurada: string | null,
  recibida: string,
): boolean {
  if (!configurada) return false;
  return timingSafeEqual(huella(configurada), huella(recibida));
}

const LARGO_MINIMO_DE_LA_CLAVE = 32;

/**
 * La clave de la dirección del aviso (`CULQI_CLAVE_DEL_AVISO`). Sin ella no se reciben avisos y
 * los QR se confirman al preguntar; si está, debe ser larga para que no se adivine.
 */
export function leerClaveDelAviso(
  entorno: Record<string, string | undefined>,
): string | null {
  const clave = entorno.CULQI_CLAVE_DEL_AVISO?.trim();
  if (!clave) return null;
  if (
    clave.length < LARGO_MINIMO_DE_LA_CLAVE ||
    !/^[A-Za-z0-9_-]+$/.test(clave)
  )
    throw new Error(
      `CULQI_CLAVE_DEL_AVISO debe tener al menos ${LARGO_MINIMO_DE_LA_CLAVE} letras, números, «-» o «_».`,
    );
  return clave;
}
