import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

/**
 * Guarda una regla del local como lo hace su pantalla: lee la versión que rige y la manda como
 * `versionLeida`. Sirve para el plazo, el adelanto, la ventana de check-in y el tope de turnos.
 */
export async function guardarSobreLaVigente(
  app: NestExpressApplication,
  cookie: string,
  ruta: string,
  cuerpo: object,
) {
  const { body } = await request(app.getHttpServer())
    .get(ruta)
    .set('Cookie', cookie)
    .expect(200);
  const consultada = body as {
    vigente?: { version?: number } | null;
    version?: number;
  };
  const versionLeida = (consultada.vigente ?? consultada).version ?? null;
  return request(app.getHttpServer())
    .put(ruta)
    .set('Cookie', cookie)
    .send({ ...cuerpo, versionLeida });
}
