import type { NestExpressApplication } from '@nestjs/platform-express';
import { type Challenge, solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/pbkdf2';
import request from 'supertest';

/** Pide un desafío anti-bots a la API y lo resuelve como el widget del navegador. */
export async function desafioResuelto(
  app: NestExpressApplication,
): Promise<string> {
  const { body } = await request(app.getHttpServer())
    .get('/api/libro-de-reclamaciones/desafio')
    .expect(200);
  const challenge = body as Challenge;
  const solution = await solveChallenge({ challenge, deriveKey });
  return Buffer.from(
    JSON.stringify({
      challenge: {
        parameters: challenge.parameters,
        signature: challenge.signature,
      },
      solution,
    }),
  ).toString('base64');
}

/** Una hoja lista para enviar sin sesión: con el desafío resuelto. */
export async function conDesafio(
  app: NestExpressApplication,
  hoja: object,
): Promise<object> {
  return { ...hoja, desafio: await desafioResuelto(app) };
}
