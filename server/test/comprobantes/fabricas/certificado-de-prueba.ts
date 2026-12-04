import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { X509Certificate } from 'node:crypto';

/**
 * Un certificado autofirmado creado con openssl al correr las pruebas: no hay ninguna llave
 * guardada en el repositorio y no sirve para nada fuera de ellas.
 */
function crearCertificado() {
  const carpeta = mkdtempSync(join(tmpdir(), 'certificado-de-prueba-'));
  try {
    const llave = join(carpeta, 'llave.pem');
    const certificado = join(carpeta, 'certificado.pem');
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-keyout',
        llave,
        '-out',
        certificado,
        '-days',
        '1',
        '-subj',
        '/CN=Pruebas de La Previa',
      ],
      { stdio: 'ignore' },
    );
    return {
      llave: readFileSync(llave, 'utf8'),
      certificado: readFileSync(certificado, 'utf8'),
    };
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

const creado = crearCertificado();

export const LLAVE_DE_PRUEBA = creado.llave;
export const CERTIFICADO_DE_PRUEBA = creado.certificado;
export const LLAVE_PUBLICA_DE_PRUEBA = new X509Certificate(
  creado.certificado,
).publicKey
  .export({ type: 'spki', format: 'pem' })
  .toString();
