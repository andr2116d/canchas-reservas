import { randomBytes } from 'node:crypto';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

/** Genera un PNG mínimo válido y único (con relleno aleatorio para evitar choques de SHA-256). */
export function unaCapturaPngUnica(): Buffer {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.alloc(16, 0),
    randomBytes(128),
  ]);
}

/** Sube una captura PNG única como personal y devuelve su id de evidencia en S3. */
export async function subirEvidenciaDePrueba(
  app: NestExpressApplication,
  cookie: string,
  bytes: Buffer = unaCapturaPngUnica(),
): Promise<{ id: number; sha256: string; bytes: Buffer }> {
  const respuesta = await request(app.getHttpServer())
    .post('/api/recepcion/evidencias-de-pago')
    .set('Cookie', cookie)
    .send({ imagenBase64: bytes.toString('base64') })
    .expect(201);
  return { id: respuesta.body.id, sha256: respuesta.body.sha256, bytes };
}
