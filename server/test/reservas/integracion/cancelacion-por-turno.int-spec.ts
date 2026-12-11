import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';

const FALLA = 'Se cortó la luz en toda la cuadra.';

/** Dos turnos de S/ 60 con S/ 30 de adelanto cada uno; regla: 100 % desde 24 h, 0 % antes. */
describe('Cancelar hora por hora una reserva de varios turnos', () => {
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

  const api = () => request(app.getHttpServer());
  const delJugador = (codigo: string) => `/api/reservas/${codigo}/cancelacion`;
  const deRecepcion = (codigo: string) =>
    `/api/recepcion/reservas/${codigo}/cancelacion`;
  /** Lo guardado de cada turno, del primero al último. */
  const detalle = async (reservaId: number) =>
    (
      await prisma.cancelacionDeTurno.findMany({
        where: { reservaId },
        include: { turno: { select: { inicio: true } } },
      })
    )
      .sort((a, b) => a.turno.inicio.getTime() - b.turno.inicio.getTime())
      .map((fila) => [
        fila.porcentaje,
        fila.anticipo.toFixed(2),
        fila.devuelto.toFixed(2),
        fila.retenido.toFixed(2),
      ]);

  it('la primera hora cae en 0 % y la segunda en 100 %: se devuelve solo la segunda', async () => {
    // A la primera le faltan 23 h 30 y a la segunda, 24 h 30.
    const reserva = await escenario.reservaEn(23.5, 'CONFIRMADA', 2);
    await escenario.pagar(reserva.id, '60.00');

    const { body: prevision } = await api()
      .get(delJugador(reserva.codigo))
      .set('Cookie', escenario.jugador)
      .expect(200);
    await api()
      .post(delJugador(reserva.codigo))
      .set('Cookie', escenario.jugador)
      .send({ forma: 'DINERO', totalADevolver: '30.00' })
      .expect(200);

    expect(prevision).toMatchObject({
      pagado: '60.00',
      totalADevolver: '30.00',
      retenido: '30.00',
      formas: ['DINERO', 'CREDITO'],
    });
    expect(
      prevision.turnos.map((t: { porcentaje: number }) => t.porcentaje),
    ).toEqual([0, 100]);
    expect(await detalle(reserva.id)).toEqual([
      [0, '30.00', '0.00', '30.00'],
      [100, '30.00', '30.00', '0.00'],
    ]);
    const cancelacion = await prisma.cancelacionDeReserva.findUniqueOrThrow({
      where: { reservaId: reserva.id },
    });
    expect(cancelacion.retenido.toFixed(2)).toBe('30.00');
    expect(cancelacion.devolucionEnDinero.toFixed(2)).toBe('30.00');
  });

  it('el historial dice el rango que siguió cada hora', async () => {
    const reserva = await escenario.reservaEn(23.5, 'CONFIRMADA', 2);
    await escenario.pagar(reserva.id, '60.00');
    await api()
      .post(delJugador(reserva.codigo))
      .set('Cookie', escenario.jugador)
      .send({ forma: 'DINERO', totalADevolver: '30.00' })
      .expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'RESERVAS', accion: 'CANCELACION' })
      .set('Cookie', escenario.local.administrador)
      .expect(200);

    const regla = (
      body.registros[0].detalle as { campo: string; despues: string }[]
    ).find(({ campo }) => campo === 'Regla aplicada');
    expect(regla?.despues).toMatch(
      /^Versión \d+ · hora por hora: \d{2}:\d{2} desde 0 h, 0 % · \d{2}:\d{2} desde 24 h, 100 %$/,
    );
  });

  it('lo pagado que no cubre el adelanto se reparte entre las horas en proporción a su parte', async () => {
    const reserva = await escenario.reservaEn(23.5, 'PENDIENTE_DE_PAGO', 2);
    await escenario.pagar(reserva.id, '45.00');

    await api()
      .post(delJugador(reserva.codigo))
      .set('Cookie', escenario.jugador)
      .send({ forma: 'DINERO', totalADevolver: '22.50' })
      .expect(200);

    expect(await detalle(reserva.id)).toEqual([
      [0, '22.50', '0.00', '22.50'],
      [100, '22.50', '22.50', '0.00'],
    ]);
  });

  it('por una falla del local cada hora devuelve todo, aunque la primera ya haya empezado', async () => {
    const reserva = await escenario.reservaEn(-0.5, 'CONFIRMADA', 2);
    await escenario.pagar(reserva.id, '60.00');

    await api()
      .post(deRecepcion(reserva.codigo))
      .set('Cookie', recepcion)
      .send({
        motivo: 'FALLA_DEL_LOCAL',
        descripcion: FALLA,
        forma: 'DINERO',
        totalADevolver: '60.00',
      })
      .expect(200);

    expect(await detalle(reserva.id)).toEqual([
      [100, '30.00', '30.00', '0.00'],
      [100, '30.00', '30.00', '0.00'],
    ]);
    const minutos = (
      await prisma.cancelacionDeTurno.findMany({
        where: { reservaId: reserva.id },
      })
    ).map((fila) => fila.minutosDeAnticipacion);
    expect(Math.min(...minutos)).toBe(0);
  });

  it('el jugador y recepción a la vez cancelan una sola vez, con el detalle de cada hora', async () => {
    const reserva = await escenario.reservaEn(23.5, 'CONFIRMADA', 2);
    await escenario.pagar(reserva.id, '60.00');

    const respuestas = await Promise.all([
      api()
        .post(delJugador(reserva.codigo))
        .set('Cookie', escenario.jugador)
        .send({ forma: 'DINERO', totalADevolver: '30.00' }),
      api().post(deRecepcion(reserva.codigo)).set('Cookie', recepcion).send({
        motivo: 'A_PEDIDO_DEL_CLIENTE',
        forma: 'DINERO',
        totalADevolver: '30.00',
      }),
    ]);

    expect(respuestas.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await detalle(reserva.id)).toHaveLength(2);
  });

  describe('la base', () => {
    const cancelacionDe = (reservaId: number, retenido = '60.00') => ({
      reservaId,
      canceladaPorId: escenario.titularId,
      canceladaEn: new Date(),
      minutosDeAnticipacion: 10,
      desdeHoras: 0,
      porcentaje: 0,
      pagado: '60.00',
      devolucionEnDinero: (60 - Number(retenido)).toFixed(2),
      devolucionEnCredito: '0',
      retenido,
    });
    const turnosDe = (reservaId: number) =>
      prisma.turnoDeReserva.findMany({
        where: { reservaId },
        orderBy: { inicio: 'asc' },
      });
    const fila = (turnoDeReservaId: number, retenido = '30.00') => ({
      turnoDeReservaId,
      minutosDeAnticipacion: 10,
      desdeHoras: 0,
      porcentaje: 0,
      anticipo: '30.00',
      devuelto: (30 - Number(retenido)).toFixed(2),
      retenido,
    });

    it('exige el detalle de cada turno, que sume lo retenido, y solo de turnos de la misma reserva', async () => {
      const reserva = await escenario.reservaEn(48, 'CANCELADA', 2);
      const otra = await escenario.reservaEn(72, 'CANCELADA', 2);
      const [primero, segundo] = await turnosDe(reserva.id);
      const [ajeno] = await turnosDe(otra.id);
      await escenario.pagar(reserva.id, '60.00');
      const crear = (turnos: ReturnType<typeof fila>[], retenido?: string) =>
        prisma.cancelacionDeReserva.create({
          data: {
            ...cancelacionDe(reserva.id, retenido),
            turnos: { create: turnos },
          },
        });

      await expect(crear([fila(primero.id)])).rejects.toThrow('no cuadra');
      await expect(
        crear([fila(primero.id), fila(segundo.id, '0.00')]),
      ).rejects.toThrow('no cuadra');
      await expect(crear([fila(primero.id), fila(ajeno.id)])).rejects.toThrow(
        'no cuadra',
      );
      await expect(
        crear([fila(primero.id), { ...fila(segundo.id), devuelto: '5.00' }]),
      ).rejects.toThrow('cancelacion_de_turno_montos_check');
      await crear([fila(primero.id), fila(segundo.id)]);
      expect(await detalle(reserva.id)).toHaveLength(2);
    });

    it('no deja editar ni borrar el detalle de un turno cancelado', async () => {
      const reserva = await escenario.reservaEn(23.5, 'CONFIRMADA', 2);
      await escenario.pagar(reserva.id, '60.00');
      await api()
        .post(delJugador(reserva.codigo))
        .set('Cookie', escenario.jugador)
        .send({ forma: 'DINERO', totalADevolver: '30.00' })
        .expect(200);
      const [primero] = await turnosDe(reserva.id);

      await expect(
        prisma.cancelacionDeTurno.update({
          where: { turnoDeReservaId: primero.id },
          data: { retenido: '0.00', devuelto: '30.00' },
        }),
      ).rejects.toThrow('no se edita ni se borra');
      await expect(
        prisma.cancelacionDeTurno.delete({
          where: { turnoDeReservaId: primero.id },
        }),
      ).rejects.toThrow('no se edita ni se borra');
    });
  });
});
