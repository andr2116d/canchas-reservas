import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';

const RUTA = '/api/desafios';

describe('Desafíos anti-bots', () => {
  let app: NestExpressApplication;

  beforeEach(async () => {
    ({ app } = await crearAppDePrueba());
  });
  afterEach(() => app.close());

  it('limita los desafíos por minuto desde una misma IP', async () => {
    const pedir = () => request(app.getHttpServer()).get(RUTA);
    for (let i = 0; i < 20; i++) await pedir().expect(200);

    await pedir().expect(429);
  });

  it('el desafío se pide sin sesión, no se guarda en caché y es distinto cada vez', async () => {
    const pedir = () => request(app.getHttpServer()).get(RUTA).expect(200);

    const [uno, otro] = await Promise.all([pedir(), pedir()]);

    expect(uno.headers['cache-control']).toBe('no-store');
    expect(uno.body.parameters.algorithm).toBe('PBKDF2/SHA-256');
    expect(uno.body.signature).not.toBe(otro.body.signature);
  });
});
