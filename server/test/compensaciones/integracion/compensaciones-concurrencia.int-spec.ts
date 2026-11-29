import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { compensacionesListas } from '../fabricas/compensaciones-listas';

describe('Compensaciones: a la vez', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
  });
  afterEach(() => app.close());

  it('dos personas que entregan todo a la vez no devuelven dos veces', async () => {
    const e = await compensacionesListas(app, prisma);
    const devolver = (cookie: string) =>
      request(app.getHttpServer())
        .post(`/api/compensaciones/${e.enDinero}/devoluciones`)
        .set('Cookie', cookie)
        .send({ monto: '30', metodo: 'EFECTIVO' });

    const respuestas = await Promise.all([
      devolver(e.recepcion),
      devolver(e.local.administrador),
      devolver(e.recepcion),
    ]);

    expect(respuestas.filter((r) => r.status === 200)).toHaveLength(1);
    expect(respuestas.every((r) => r.status < 500)).toBe(true);
    expect(await prisma.devolucionEntregada.count()).toBe(1);
  });

  it('dos personas que habilitan el crédito a la vez lo habilitan una vez', async () => {
    const e = await compensacionesListas(app, prisma);
    const acreditar = (cookie: string) =>
      request(app.getHttpServer())
        .post(`/api/compensaciones/${e.enCredito}/credito`)
        .set('Cookie', cookie);

    const respuestas = await Promise.all([
      acreditar(e.recepcion),
      acreditar(e.local.administrador),
    ]);

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409,
    ]);
    expect(await prisma.creditoHabilitado.count()).toBe(1);
  });
});
