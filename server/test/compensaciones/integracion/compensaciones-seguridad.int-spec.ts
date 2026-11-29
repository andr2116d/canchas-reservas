import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { REGISTRO_DE_COMPENSACIONES } from '../../../src/modulos/compensaciones/dominio/registro-de-compensaciones.repository';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { compensacionesListas } from '../fabricas/compensaciones-listas';

describe('Compensaciones: seguridad', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let e: Awaited<ReturnType<typeof compensacionesListas>>;

  async function levantar(
    ajustar = (constructor: TestingModuleBuilder) => constructor,
  ) {
    ({ app, prisma } = await crearAppDePrueba(ajustar));
    await limpiarTablas(prisma);
    e = await compensacionesListas(app, prisma);
  }
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());

  it('sin sesión responde 401; un jugador no atiende compensaciones y recepción no ve un crédito ajeno', async () => {
    await levantar();

    await api().get('/api/compensaciones').expect(401);
    await api().get('/api/compensaciones').set('Cookie', e.jugador).expect(403);
    await api()
      .post(`/api/compensaciones/${e.enCredito}/credito`)
      .set('Cookie', e.jugador)
      .expect(403);
    await api().get('/api/mi-credito').set('Cookie', e.recepcion).expect(403);
  });

  it('un código raro o una reserva sin compensación responden 404, nunca 500', async () => {
    await levantar();
    const sinPago = (await e.reservaEn(120)).codigo;

    for (const raro of [
      'ZZZZZZ',
      '7k3q9x',
      "' OR 1=1 --",
      'A'.repeat(500),
      sinPago,
    ])
      await api()
        .post(`/api/compensaciones/${encodeURIComponent(raro)}/credito`)
        .set('Cookie', e.recepcion)
        .expect(404);
  });

  it('campos de más, un método inventado o texto hostil responden 400 por campo', async () => {
    await levantar();
    const devolver = (cuerpo: object) =>
      api()
        .post(`/api/compensaciones/${e.enDinero}/devoluciones`)
        .set('Cookie', e.recepcion)
        .send(cuerpo);

    await devolver({ monto: '1', metodo: 'EFECTIVO', titularId: 1 }).expect(
      400,
    );
    const metodo = await devolver({ monto: '1', metodo: 'TARJETA' }).expect(
      400,
    );
    await devolver({ monto: '1\u0000', metodo: 'EFECTIVO' }).expect(400);
    await devolver({ monto: 'mil', metodo: 'EFECTIVO' }).expect(400);

    expect(metodo.body.errores.metodo).toBe('Elige efectivo, Yape o Plin.');
    expect(await prisma.devolucionEntregada.count()).toBe(0);
  });

  it('una falla al leer responde 500 sin detalles', async () => {
    await levantar((constructor) =>
      constructor.overrideProvider(REGISTRO_DE_COMPENSACIONES).useValue({
        pendientes: () =>
          Promise.reject(
            new Error('relation "cancelacion_de_reserva" does not exist'),
          ),
      }),
    );

    const { body, text } = await api()
      .get('/api/compensaciones')
      .set('Cookie', e.recepcion)
      .expect(500);

    expect(body.mensaje).toBeDefined();
    expect(text).not.toContain('relation');
  });
});
