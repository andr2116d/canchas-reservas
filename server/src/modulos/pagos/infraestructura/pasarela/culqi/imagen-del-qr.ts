import type { ImagenDelQr } from '../../../aplicacion/pasarela-de-pagos.port';

// Donde Culqi sirve las imágenes de los QR de sus órdenes (visto en su sandbox, 2026-12-04).
const SERVIDOR_DE_QR = 'niubizqr.pagoefectivo.pe';
const ESPERA = 10_000;
const TAMANO_MAXIMO = 512 * 1024;
const FIRMA_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** Solo una dirección HTTPS del servidor de QR de Culqi, sin usuario ni puerto. */
export function esQrDeCulqi(direccion: unknown): direccion is string {
  if (typeof direccion !== 'string') return false;
  try {
    const url = new URL(direccion);
    return (
      url.protocol === 'https:' &&
      url.hostname === SERVIDOR_DE_QR &&
      url.port === '' &&
      url.username === '' &&
      url.password === ''
    );
  } catch {
    return false;
  }
}

/**
 * Trae la imagen del QR para servirla desde nuestro server: sin redirecciones, con tiempo límite
 * y tamaño máximo, y solo si es un PNG. Así la web no abre su CSP a otro dominio.
 */
export async function traerImagenDelQr(
  qr: string,
  pedirHttp: typeof fetch = fetch,
): Promise<ImagenDelQr> {
  if (!esQrDeCulqi(qr)) throw new Error('El QR no es de Culqi.');
  const respuesta = await pedirHttp(qr, {
    redirect: 'error',
    signal: AbortSignal.timeout(ESPERA),
  });
  const contenido = respuesta.ok
    ? Buffer.from(await respuesta.arrayBuffer())
    : Buffer.alloc(0);
  const esPng = contenido.subarray(0, FIRMA_PNG.length).equals(FIRMA_PNG);
  if (!esPng || contenido.length > TAMANO_MAXIMO)
    throw new Error('Culqi no dio la imagen del QR.');
  return { tipo: 'image/png', contenido };
}
