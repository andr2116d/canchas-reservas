import {
  constants,
  createDecipheriv,
  generateKeyPairSync,
  privateDecrypt,
} from 'node:crypto';
import { cifrarParaCulqi } from './cifrado-de-culqi';

const { publicKey, privateKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const pem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

const abrirConRsa = (valor: string) =>
  privateDecrypt(
    {
      key: privateKey,
      padding: constants.RSA_PKCS1_OAEP_PADDING,
      oaepHash: 'sha256',
    },
    Buffer.from(valor, 'base64'),
  );

describe('cifrarParaCulqi', () => {
  it('cifra el cuerpo con AES-256-GCM y protege la clave y el iv con la llave RSA', () => {
    const cuerpo = { amount: 3000, email: 'ana@correo.pe' };

    const cifrado = cifrarParaCulqi(cuerpo, pem);

    const clave = abrirConRsa(cifrado.encrypted_key);
    const iv = abrirConRsa(cifrado.encrypted_iv);
    expect(clave).toHaveLength(32);
    expect(iv).toHaveLength(16);
    const descifrador = createDecipheriv('aes-256-gcm', clave, iv);
    const texto = descifrador
      .update(Buffer.from(cifrado.encrypted_data, 'base64'))
      .toString('utf8');
    expect(JSON.parse(texto)).toEqual(cuerpo);
  });

  it('usa una clave y un iv nuevos en cada envío', () => {
    const primero = cifrarParaCulqi({ amount: 1 }, pem);
    const segundo = cifrarParaCulqi({ amount: 1 }, pem);

    expect(primero.encrypted_data).not.toBe(segundo.encrypted_data);
    expect(abrirConRsa(primero.encrypted_key)).not.toEqual(
      abrirConRsa(segundo.encrypted_key),
    );
  });

  it('el texto cifrado no lleva el cuerpo a la vista', () => {
    const cifrado = cifrarParaCulqi({ email: 'ana@correo.pe' }, pem);

    expect(JSON.stringify(cifrado)).not.toContain('ana@correo.pe');
  });
});
