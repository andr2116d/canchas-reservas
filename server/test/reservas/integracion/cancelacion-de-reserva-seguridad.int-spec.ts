import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { REGISTRO_DE_CANCELACIONES } from '../../../src/modulos/reservas/aplicacion/registro-de-cancelaciones.port';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { unJugadorMas } from '../fabricas/local-listo';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';

describe('Cancelar una reserva: seguridad', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let codigo: string;

  async function levantar(
    ajustar = (constructor: TestingModuleBuilder) => constructor,
  ) {
    ({ app, prisma } = await crearAppDePrueba(ajustar));
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    codigo = (await escenario.reservaEn(72)).codigo;
  }
  afterEach(() => app.close());

  const ruta = (cual = codigo) =>
    `/api/reservas/${encodeURIComponent(cual)}/cancelacion`;
  const cancelar = (
    cuerpo: object,
    cookie = escenario.jugador,
    cual = codigo,
  ) =>
    request(app.getHttpServer())
      .post(ruta(cual))
      .set('Cookie', cookie)
      .send(cuerpo);

  it('sin sesión responde 401 y administración recibe 403', async () => {
    await levantar();

    await request(app.getHttpServer()).get(ruta()).expect(401);
    await request(app.getHttpServer())
      .post(ruta())
      .send({ totalADevolver: '0.00' })
      .expect(401);
    await request(app.getHttpServer())
      .get(ruta())
      .set('Cookie', escenario.local.administrador)
      .expect(403);
  });

  it('la reserva de otra persona, o un código raro, responde como si no existiera y no se toca', async () => {
    await levantar();
    const otro = await unJugadorMas(app, 2);

    await cancelar({ totalADevolver: '0.00' }, otro).expect(404);
    await request(app.getHttpServer())
      .get(ruta())
      .set('Cookie', otro)
      .expect(404);
    for (const raro of ['ZZZZZZ', '7k3q9x', "' OR 1=1 --", 'A'.repeat(500)])
      await cancelar(
        { totalADevolver: '0.00' },
        escenario.jugador,
        raro,
      ).expect(404);
    expect(
      (await prisma.reserva.findUniqueOrThrow({ where: { codigo } })).estado,
    ).toBe('CONFIRMADA');
  });

  it('campos de más, una forma inventada o un total que no es texto responden 400 por campo', async () => {
    await levantar();

    const deMas = await cancelar({
      totalADevolver: '0.00',
      titularId: 1,
    }).expect(400);
    const forma = await cancelar({
      totalADevolver: '0.00',
      forma: 'EFECTIVO',
    }).expect(400);
    const total = await cancelar({ totalADevolver: 30 }).expect(400);
    await cancelar({}).expect(400);

    expect(deMas.body.mensaje).toBeDefined();
    expect(forma.body.errores.forma).toBe('Elige cómo recibir la devolución.');
    expect(total.body.errores.totalADevolver).toBe(
      'Indica el total que se mostró.',
    );
  });

  it('texto hostil en el total responde 400, nunca 500', async () => {
    await levantar();

    await cancelar({ totalADevolver: '0.00\u0000' }).expect(400);
    await cancelar({ totalADevolver: '\u0007' }).expect(400);
  });

  it('la respuesta no expone ids, al titular ni datos internos', async () => {
    await levantar();

    const { text } = await request(app.getHttpServer())
      .get(ruta())
      .set('Cookie', escenario.jugador)
      .expect(200);

    for (const interno of ['"id"', 'titular', 'cifrad', 'reglaDeCancelacionId'])
      expect(text).not.toContain(interno);
  });

  it('una falla al guardar responde 500 sin detalles', async () => {
    await levantar((constructor) =>
      constructor.overrideProvider(REGISTRO_DE_CANCELACIONES).useValue({
        delTitular: () =>
          Promise.reject(new Error('relation "reserva" does not exist')),
        cancelar: () =>
          Promise.reject(new Error('relation "reserva" does not exist')),
      }),
    );

    const { body, text } = await cancelar({ totalADevolver: '0.00' }).expect(
      500,
    );

    expect(body.mensaje).toBeDefined();
    expect(text).not.toContain('relation');
  });
});
