import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { RESERVAS_DEL_TITULAR } from '../../../src/modulos/reservas/aplicacion/reservas-del-titular.port';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { dentroDe } from '../../compartido/soporte/fechas-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { prepararElLocal, unJugadorMas } from '../fabricas/local-listo';
import { guardarReserva } from '../fabricas/reserva-de-prueba';

describe('Mis reservas: seguridad', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let local: Awaited<ReturnType<typeof prepararElLocal>>;
  let jugador: string;

  async function levantar(
    ajustar = (constructor: TestingModuleBuilder) => constructor,
  ) {
    ({ app, prisma } = await crearAppDePrueba(ajustar));
    await limpiarTablas(prisma);
    local = await prepararElLocal(app);
    jugador = await unJugadorMas(app, 1);
  }
  afterEach(() => app.close());

  const misReservas = (consulta: object = {}, cookie = jugador) =>
    request(app.getHttpServer())
      .get('/api/reservas')
      .query(consulta)
      .set('Cookie', cookie);

  it('sin sesión responde 401 y administración recibe 403', async () => {
    await levantar();

    await request(app.getHttpServer()).get('/api/reservas').expect(401);
    await misReservas({}, local.administrador).expect(403);
  });

  it.each(['0', '-1', 'dos', '99999999999', '100001'])(
    'la página %s responde 400 con su motivo, nunca 500',
    async (pagina) => {
      await levantar();

      const { body } = await misReservas({ pagina }).expect(400);

      expect(body.errores.pagina).toMatch(/^Elige una página/);
    },
  );

  it('texto hostil, campos de más o una página repetida responden 400', async () => {
    await levantar();

    await misReservas({ pagina: '1\u0000' }).expect(400);
    await misReservas({ pagina: '\u0007' }).expect(400);
    await misReservas({ titularId: '1' }).expect(400);
    await request(app.getHttpServer())
      .get('/api/reservas?pagina=1&pagina=2')
      .set('Cookie', jugador)
      .expect(400);
  });

  it('la respuesta no expone ids, al titular ni datos internos', async () => {
    await levantar();
    await guardarReserva(prisma, {
      canchaId: local.canchas[0].id,
      inicio: `${dentroDe(2)}T19:00:00-05:00`,
    });

    const { text } = await misReservas().expect(200);

    for (const interno of [
      '"id"',
      'titular',
      'cifrad',
      'Hash',
      'reglaDeCancelacionId',
      'creadaPor',
    ])
      expect(text).not.toContain(interno);
  });

  it('una falla al leer responde 500 sin detalles', async () => {
    await levantar((constructor) =>
      constructor.overrideProvider(RESERVAS_DEL_TITULAR).useValue({
        proximas: () =>
          Promise.reject(new Error('relation "reserva" does not exist')),
        historial: () =>
          Promise.reject(new Error('relation "reserva" does not exist')),
      }),
    );

    const { body, text } = await misReservas().expect(500);

    expect(body.mensaje).toBeDefined();
    expect(text).not.toContain('relation');
  });
});
