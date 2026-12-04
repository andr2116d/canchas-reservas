import {
  constants,
  createCipheriv,
  publicEncrypt,
  randomBytes,
} from 'node:crypto';

/** El cuerpo como lo pide Culqi cuando el endpoint está protegido con una llave RSA. */
export interface CuerpoCifrado {
  encrypted_data: string;
  encrypted_key: string;
  encrypted_iv: string;
}

/**
 * Cifrado híbrido de Culqi: el cuerpo con AES-256-GCM (clave de 32 bytes e iv de 16, nuevos en
 * cada envío) y la clave y el iv con su llave pública RSA (OAEP con SHA-256). Culqi espera el
 * texto cifrado sin la etiqueta de GCM: con ella responde «problemas al desencriptar».
 */
export function cifrarParaCulqi(
  cuerpo: unknown,
  llavePublica: string,
): CuerpoCifrado {
  const clave = randomBytes(32);
  const iv = randomBytes(16);
  const cifrador = createCipheriv('aes-256-gcm', clave, iv);
  const datos = Buffer.concat([
    cifrador.update(JSON.stringify(cuerpo), 'utf8'),
    cifrador.final(),
  ]);
  const conRsa = (valor: Buffer) =>
    publicEncrypt(
      {
        key: llavePublica,
        padding: constants.RSA_PKCS1_OAEP_PADDING,
        oaepHash: 'sha256',
      },
      valor,
    ).toString('base64');
  return {
    encrypted_data: datos.toString('base64'),
    encrypted_key: conRsa(clave),
    encrypted_iv: conRsa(iv),
  };
}
