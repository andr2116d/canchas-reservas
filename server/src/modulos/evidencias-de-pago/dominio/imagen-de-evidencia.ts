import { createHash } from 'node:crypto';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

export type MimeDeEvidencia = 'image/jpeg' | 'image/png' | 'image/webp';

export const TAMANO_MINIMO_DE_EVIDENCIA = 100;
export const TAMANO_MAXIMO_DE_EVIDENCIA = 2 * 1024 * 1024;

export interface ImagenDeEvidencia {
  bytes: Buffer;
  mime: MimeDeEvidencia;
  tamanoBytes: number;
  sha256: string;
}

const PREFIJO_DATA_URL = /^data:image\/(?:jpeg|jpg|png|webp);base64,/i;

function detectarMime(bytes: Buffer): MimeDeEvidencia | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 12 &&
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

/** Valida la captura en base64 por bytes mágicos reales (JPEG, PNG o WebP), tamaño y calcula SHA-256. */
export function validarImagenDeEvidencia(imagenBase64: string): ImagenDeEvidencia {
  const limpio = imagenBase64.trim().replace(PREFIJO_DATA_URL, '');
  if (!limpio) {
    throw new ValorInvalidoError('Sube la captura del comprobante de pago.');
  }
  if (!/^[A-Za-z0-9+/=\s]+$/.test(limpio)) {
    throw new ValorInvalidoError('La captura no tiene un formato válido.');
  }
  const bytes = Buffer.from(limpio, 'base64');
  if (bytes.length > TAMANO_MAXIMO_DE_EVIDENCIA) {
    throw new ValorInvalidoError('La captura supera el tamaño máximo de 2 MB.');
  }
  const mime = detectarMime(bytes);
  if (!mime) {
    throw new ValorInvalidoError('La captura debe ser una imagen JPEG, PNG o WebP.');
  }
  if (bytes.length < TAMANO_MINIMO_DE_EVIDENCIA) {
    throw new ValorInvalidoError('La captura no es una imagen válida.');
  }
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  return { bytes, mime, tamanoBytes: bytes.length, sha256 };
}
