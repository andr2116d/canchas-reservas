import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';
import { detalleDeUnTurno } from '../fabricas/cancelacion-de-prueba';

const FALLA = 'Se cortó la luz en toda la cuadra.';

describe('Cancelar desde recepción', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let recepcion: string;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    recepcion = await sesionDeRecepcionista(app, escenario.local.administrador);
  });
  afterEach(() => app.close());

  const ruta = (codigo: string) =>
    `/api/recepcion/reservas/${codigo}/cancelacion`;
  const prever = (codigo: string, motivo: string, cookie = recepcion) =>
    request(app.getHttpServer())
      .get(ruta(codigo))
      .query({ motivo })
      .set('Cookie', cookie);
  const cancelar = (codigo: string, cuerpo: object, cookie = recepcion) =>
    request(app.getHttpServer())
      .post(ruta(codigo))
      .set('Cookie', cookie)
      .send(cuerpo);

  it('a pedido del cliente aplica la regla de la reserva', async () => {
    const reserva = await escenario.reservaEn(3);
    await escenario.pagar(reserva.id, '30.00');

    const { body } = await prever(
      reserva.codigo,
      'A_PEDIDO_DEL_CLIENTE',
    ).expect(200);

    expect(body).toMatchObject({ totalADevolver: '0.00', retenido: '30.00' });
    expect(body.reserva).toMatchObject({
      codigo: reserva.codigo,
      cancha: 'Cancha 1',
    });
    expect(body.reserva.cliente).toBeDefined();
  });

  it('por una falla del local devuelve el 100 %, guarda quién y la descripción, y avisa al titular', async () => {
    const reserva = await escenario.reservaEn(3);
    await escenario.pagar(reserva.id, '30.00');

    const { body } = await cancelar(reserva.codigo, {
      motivo: 'FALLA_DEL_LOCAL',
      descripcion: FALLA,
      forma: 'CREDITO',
      totalADevolver: '30.00',
    }).expect(200);

    expect(body).toMatchObject({
      estado: 'CANCELADA',
      devolucionEnCredito: '30.00',
      retenido: '0.00',
    });
    const guardada = await prisma.cancelacionDeReserva.findUniqueOrThrow({
      where: { reservaId: reserva.id },
      include: { canceladaPor: true },
    });
    expect(guardada).toMatchObject({
      motivo: 'FALLA_DEL_LOCAL',
      descripcion: FALLA,
    });
    expect(guardada.canceladaPor.rol).toBe('RECEPCIONISTA');
    expect(
      await prisma.aviso.count({
        where: {
          tipo: 'RESERVA_CANCELADA',
          referencia: reserva.codigo,
          destinatarioId: escenario.titularId,
        },
      }),
    ).toBe(1);
  });

  it('administración también puede cancelar', async () => {
    const reserva = await escenario.reservaEn(72);

    await cancelar(
      reserva.codigo,
      { motivo: 'A_PEDIDO_DEL_CLIENTE', totalADevolver: '0.00' },
      escenario.local.administrador,
    ).expect(200);
  });

  it('una falla del local sin descripción no cancela y dice qué falta', async () => {
    const reserva = await escenario.reservaEn(3);

    const { body } = await cancelar(reserva.codigo, {
      motivo: 'FALLA_DEL_LOCAL',
      totalADevolver: '0.00',
    }).expect(400);

    expect(body.errores.descripcion).toBe(
      'Describe la falla del local en 10 a 300 caracteres.',
    );
    expect(
      (await prisma.reserva.findUniqueOrThrow({ where: { id: reserva.id } }))
        .estado,
    ).toBe('CONFIRMADA');
  });

  it('la base no acepta una falla del local sin descripción ni una descripción a pedido del cliente', async () => {
    const reserva = await escenario.reservaEn(72);
    const base = {
      reservaId: reserva.id,
      canceladaPorId: escenario.titularId,
      canceladaEn: new Date(),
      minutosDeAnticipacion: 10,
      desdeHoras: 0,
      porcentaje: 0,
      pagado: '0',
      devolucionEnDinero: '0',
      devolucionEnCredito: '0',
      retenido: '0',
    };
    // Con un detalle por turno que cuadra, solo falla la descripción según el motivo.
    const turnos = await detalleDeUnTurno(prisma, reserva.id, {
      anticipo: '0.00',
    });

    await expect(
      prisma.cancelacionDeReserva.create({
        data: { ...base, turnos, motivo: 'FALLA_DEL_LOCAL' },
      }),
    ).rejects.toThrow('cancelacion_de_reserva_descripcion_segun_motivo');
    await expect(
      prisma.cancelacionDeReserva.create({
        data: { ...base, turnos, descripcion: FALLA },
      }),
    ).rejects.toThrow('cancelacion_de_reserva_descripcion_segun_motivo');
  });
});
