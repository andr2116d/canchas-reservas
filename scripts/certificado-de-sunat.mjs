import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * Si SUNAT_CERTIFICADO y SUNAT_LLAVE_PRIVADA están vacías en el .env, crea un certificado
 * autofirmado con openssl: el servicio de pruebas de SUNAT no pide uno registrado. En producción
 * se usa el certificado digital real del emisor.
 */
export function completarCertificadoDeSunat(archivo) {
  const contenido = readFileSync(archivo, 'utf8');
  if (!/^SUNAT_CERTIFICADO=$/m.test(contenido) || !/^SUNAT_LLAVE_PRIVADA=$/m.test(contenido)) return false;
  const carpeta = mkdtempSync(join(tmpdir(), 'sunat-'));
  try {
    const llave = join(carpeta, 'llave.pem');
    const certificado = join(carpeta, 'certificado.pem');
    const resultado = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', llave, '-out', certificado, '-days', '730', '-subj', '/CN=La Previa - pruebas SUNAT/C=PE'], { stdio: 'ignore' });
    if (resultado.status !== 0) return false;
    const enUnaLinea = (ruta) => `"${readFileSync(ruta, 'utf8').trim().replaceAll('\n', '\\n')}"`;
    writeFileSync(
      archivo,
      contenido
        .replace(/^SUNAT_CERTIFICADO=$/m, `SUNAT_CERTIFICADO=${enUnaLinea(certificado)}`)
        .replace(/^SUNAT_LLAVE_PRIVADA=$/m, `SUNAT_LLAVE_PRIVADA=${enUnaLinea(llave)}`),
    );
    return true;
  } finally {
    rmSync(carpeta, { recursive: true, force: true });
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const archivo = process.argv[2] ?? 'server/.env';
  console.log(completarCertificadoDeSunat(archivo) ? `Certificado de pruebas de SUNAT creado en ${archivo}.` : `${archivo} ya tiene certificado de SUNAT (o falta openssl).`);
}
