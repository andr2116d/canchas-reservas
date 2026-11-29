import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';

describe('Cancelar desde recepción: seguridad', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let recepcion: string;
  let codigo: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    recepcion = await sesionDeRecepcionista(app, escenario.local.administrador);
    codigo = (await escenario.reservaEn(72)).codigo;
  });
  afterEach(() => app.close());

  const ruta = (cual = codigo) =>
    `/api/recepcion/reservas/${encodeURIComponent(cual)}/cancelacion`;
  const cancelar = (cuerpo: object, cookie = recepcion, cual = codigo) =>
    request(app.getHttpServer())
      .post(ruta(cual))
      .set('Cookie', cookie)
      .send(cuerpo);

  it('sin sesión responde 401 y un jugador, aunque sea el titular, recibe 403', async () => {
    await request(app.getHttpServer())
      .get(ruta())
      .query({ motivo: 'FALLA_DEL_LOCAL' })
      .expect(401);
    await cancelar(
      { motivo: 'A_PEDIDO_DEL_CLIENTE', totalADevolver: '0.00' },
      escenario.jugador,
    ).expect(403);
  });

  it('un código inexistente o raro responde 404, nunca 500', async () => {
    for (const raro of ['ZZZZZZ', '7k3q9x', "' OR 1=1 --", 'A'.repeat(500)])
      await cancelar(
        { motivo: 'A_PEDIDO_DEL_CLIENTE', totalADevolver: '0.00' },
        recepcion,
        raro,
      ).expect(404);
  });

  it('un motivo inventado, campos de más o texto hostil responden 400 por campo', async () => {
    const motivo = await cancelar({
      motivo: 'CAPRICHO',
      totalADevolver: '0.00',
    }).expect(400);
    await request(app.getHttpServer())
      .get(ruta())
      .query({ motivo: 'CAPRICHO' })
      .set('Cookie', recepcion)
      .expect(400);
    await cancelar({
      motivo: 'A_PEDIDO_DEL_CLIENTE',
      totalADevolver: '0.00',
      titularId: 1,
    }).expect(400);
    await cancelar({
      motivo: 'FALLA_DEL_LOCAL',
      descripcion: 'Se cortó la luz\u0000 en la cuadra.',
      totalADevolver: '0.00',
    }).expect(400);

    expect(motivo.body.errores.motivo).toBe(
      'Elige el motivo de la cancelación.',
    );
    expect(
      (await prisma.reserva.findUniqueOrThrow({ where: { codigo } })).estado,
    ).toBe('CONFIRMADA');
  });

  it('dos personas a la vez cancelan una sola vez', async () => {
    const pedido = { motivo: 'A_PEDIDO_DEL_CLIENTE', totalADevolver: '0.00' };

    const respuestas = await Promise.all([
      cancelar(pedido),
      cancelar(pedido, escenario.local.administrador),
      cancelar(pedido),
    ]);

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409, 409,
    ]);
    expect(await prisma.cancelacionDeReserva.count()).toBe(1);
  });
});
