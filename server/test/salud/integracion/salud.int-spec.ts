import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';

describe('GET /api/salud', () => {
  let app: NestExpressApplication;

  beforeEach(async () => {
    ({ app } = await crearAppDePrueba());
  });
  afterEach(() => app.close());

  it('responde sin sesión que la API está en pie, para el balanceador de carga', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/api/salud')
      .expect(200);

    expect(body).toEqual({ estado: 'ok' });
  });

  it('el chequeo de salud no cuenta para el límite de pedidos por IP', async () => {
    const consultas = Array.from({ length: 120 }, () =>
      request(app.getHttpServer()).get('/api/salud'),
    );

    const estados = (await Promise.all(consultas)).map((r) => r.status);

    expect(estados.every((estado) => estado === 200)).toBe(true);
  });
});
