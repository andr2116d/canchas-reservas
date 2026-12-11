import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const ALGORITMO = 'aes-256-gcm';
const PREFIJO = Buffer.from('LPE2', 'ascii');
const BYTES_CLAVE = 32;
const BYTES_IV = 12;
const BYTES_ETIQUETA = 16;

function exigirClave(clave: Buffer): void {
  if (clave.length !== BYTES_CLAVE) {
    throw new Error(`La clave de cifrado debe tener ${BYTES_CLAVE} bytes.`);
  }
}

/** Cifra bytes con AES-256-GCM y datos asociados (AAD): `LPE2 || iv(12) || tag(16) || datos`. */
export function cifrarBinario(
  datos: Buffer,
  clave: Buffer,
  contexto: string,
): Buffer {
  exigirClave(clave);
  const iv = randomBytes(BYTES_IV);
  const cifrador = createCipheriv(ALGORITMO, clave, iv);
  cifrador.setAAD(Buffer.from(contexto, 'utf8'));
  const cuerpo = Buffer.concat([cifrador.update(datos), cifrador.final()]);
  return Buffer.concat([PREFIJO, iv, cifrador.getAuthTag(), cuerpo]);
}

/** Descifra bytes generados por `cifrarBinario` comprobando su integridad y su contexto. */
export function descifrarBinario(
  cifrado: Buffer,
  clave: Buffer,
  contexto: string,
): Buffer {
  exigirClave(clave);
  const minimo = PREFIJO.length + BYTES_IV + BYTES_ETIQUETA;
  if (cifrado.length < minimo || !cifrado.subarray(0, 4).equals(PREFIJO)) {
    throw new Error('La evidencia cifrada no tiene un formato reconocido.');
  }
  const inicioIv = PREFIJO.length;
  const inicioTag = inicioIv + BYTES_IV;
  const inicioCuerpo = inicioTag + BYTES_ETIQUETA;
  const descifrador = createDecipheriv(
    ALGORITMO,
    clave,
    cifrado.subarray(inicioIv, inicioTag),
  );
  descifrador.setAAD(Buffer.from(contexto, 'utf8'));
  descifrador.setAuthTag(cifrado.subarray(inicioTag, inicioCuerpo));
  return Buffer.concat([
    descifrador.update(cifrado.subarray(inicioCuerpo)),
    descifrador.final(),
  ]);
}
