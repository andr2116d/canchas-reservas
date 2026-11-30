import { createHash, randomBytes } from 'node:crypto';
import type { GeneradorDeCodigoDeRecuperacion } from '../../aplicacion/generador-de-codigo-de-recuperacion.port';

// 32 bytes = 256 bits de entropía: imposible de adivinar, aun con muchos intentos.
const BYTES_DEL_CODIGO = 32;

/** Códigos aleatorios con `node:crypto`; por su entropía basta SHA-256 para guardarlos. */
export class CryptoGeneradorDeCodigoDeRecuperacionAdapter
  implements GeneradorDeCodigoDeRecuperacion
{
  generar(): string {
    return randomBytes(BYTES_DEL_CODIGO).toString('base64url');
  }

  hashear(codigo: string): string {
    return createHash('sha256')
      .update(`recuperacion:${codigo}`, 'utf8')
      .digest('hex');
  }
}
