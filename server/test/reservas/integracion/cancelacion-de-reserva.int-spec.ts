import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';
import { detalleDeUnTurno } from '../fabricas/cancelacion-de-prueba';

describe('Cancelar una reserva (jugador)', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const prever = (codigo: string) =>
    api()
      .get(`/api/reservas/${codigo}/cancelacion`)
      .set('Cookie', escenario.jugador);
  const cancelar = (codigo: string, cuerpo: object) =>
    api()
      .post(`/api/reservas/${codigo}/cancelacion`)
      .set('Cookie', escenario.jugador)
      .send(cuerpo);

  it('antes de confirmar muestra lo pagado, el rango de su regla y lo que se devuelve', async () => {
    const reserva = await escenario.reservaEn(72);
    await escenario.pagar(reserva.id, '30.00');

    const { body } = await prever(reserva.codigo).expect(200);

    expect(body).toMatchObject({
      pagado: '30.00',
      desdeHoras: 24,
      porcentaje: 100,
      totalADevolver: '30.00',
      formas: ['DINERO', 'CREDITO'],
    });
  });

  it('confirmar la deja cancelada con su compensación y avisa a administración', async () => {
    const reserva = await escenario.reservaEn(72);
    await escenario.pagar(reserva.id, '30.00');

    const { body } = await cancelar(reserva.codigo, {
      forma: 'CREDITO',
      totalADevolver: '30.00',
    }).expect(200);

    expect(body).toEqual({
      codigo: reserva.codigo,
      estado: 'CANCELADA',
      devolucionEnDinero: '0.00',
      devolucionEnCredito: '30.00',
      devolucionPorLaPasarela: '0.00',
      devolucionAlCredito: '0.00',
      retenido: '0.00',
    });
    expect(
      await prisma.reserva.findUniqueOrThrow({ where: { id: reserva.id } }),
    ).toMatchObject({ estado: 'CANCELADA', venceEn: null });
    const guardada = await prisma.cancelacionDeReserva.findUniqueOrThrow({
      where: { reservaId: reserva.id },
    });
    expect(guardada).toMatchObject({
      canceladaPorId: escenario.titularId,
      desdeHoras: 24,
      porcentaje: 100,
    });
    expect(String(guardada.devolucionEnCredito)).toBe('30');
    const avisos = await prisma.aviso.findMany({
      where: { tipo: 'CANCELACION_CON_DEVOLUCION', referencia: reserva.codigo },
    });
    expect(avisos.length).toBeGreaterThan(0);
  });

  it('tarde retiene el adelanto y devuelve en dinero lo pagado por encima', async () => {
    const reserva = await escenario.reservaEn(3);
    await escenario.pagar(reserva.id, '30.00');
    await escenario.pagar(reserva.id, '30.00', 'SALDO');

    const { body } = await cancelar(reserva.codigo, {
      totalADevolver: '30.00',
    }).expect(200);

    expect(body).toMatchObject({
      devolucionEnDinero: '30.00',
      devolucionEnCredito: '0.00',
      retenido: '30.00',
    });
  });

  it('sin nada pagado se cancela sin compensación ni aviso', async () => {
    const reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');

    await cancelar(reserva.codigo, { totalADevolver: '0.00' }).expect(200);

    expect(
      await prisma.aviso.count({
        where: { tipo: 'CANCELACION_CON_DEVOLUCION' },
      }),
    ).toBe(0);
  });

  it('si lo que se devuelve cambió desde que se mostró, no cancela y da el nuevo resultado', async () => {
    const reserva = await escenario.reservaEn(3);
    await escenario.pagar(reserva.id, '30.00');

    const { body } = await cancelar(reserva.codigo, {
      forma: 'DINERO',
      totalADevolver: '30.00',
    }).expect(409);

    expect(body.datos.prevision).toMatchObject({
      totalADevolver: '0.00',
      retenido: '30.00',
    });
    expect(
      (await prisma.reserva.findUniqueOrThrow({ where: { id: reserva.id } }))
        .estado,
    ).toBe('CONFIRMADA');
  });

  it('con un pago por validar pide esperar su resultado, y una reserva ya cancelada no se cancela otra vez', async () => {
    const porValidar = await escenario.reservaEn(72, 'PENDIENTE_DE_VALIDACION');
    const cancelada = await escenario.reservaEn(96, 'CANCELADA');

    const { body } = await prever(porValidar.codigo).expect(409);
    const otraVez = await cancelar(cancelada.codigo, {
      totalADevolver: '0.00',
    }).expect(409);

    expect(body.mensaje).toBe(
      'Hay un pago por validar: espera su resultado antes de cancelar.',
    );
    expect(otraVez.body.mensaje).toBe(
      'La reserva está cancelada: ya no se puede cancelar.',
    );
  });

  it('la base no deja editar ni borrar una cancelación, ni repartir mal lo pagado', async () => {
    const reserva = await escenario.reservaEn(72);
    await cancelar(reserva.codigo, { totalADevolver: '0.00' }).expect(200);
    const otra = await escenario.reservaEn(96);

    await expect(
      prisma.cancelacionDeReserva.update({
        where: { reservaId: reserva.id },
        data: { retenido: '1' },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.cancelacionDeReserva.delete({ where: { reservaId: reserva.id } }),
    ).rejects.toThrow();
    // Con un detalle por turno que cuadra, solo falla el reparto de lo pagado.
    await expect(
      prisma.cancelacionDeReserva.create({
        data: {
          reservaId: otra.id,
          canceladaPorId: escenario.titularId,
          canceladaEn: new Date(),
          minutosDeAnticipacion: 10,
          desdeHoras: 0,
          porcentaje: 0,
          pagado: '30',
          devolucionEnDinero: '30',
          devolucionEnCredito: '0',
          retenido: '30',
          turnos: await detalleDeUnTurno(prisma, otra.id, {
            anticipo: '30.00',
            retenido: '30.00',
          }),
        },
      }),
    ).rejects.toThrow('cancelacion_de_reserva_montos_validos');
  });

  it('entra al historial como importante, con quién, la regla aplicada y los importes', async () => {
    const reserva = await escenario.reservaEn(72);
    await escenario.pagar(reserva.id, '30.00');
    await cancelar(reserva.codigo, {
      forma: 'DINERO',
      totalADevolver: '30.00',
    }).expect(200);

    const { body } = await api()
      .get('/api/historial')
      .query({ categoria: 'RESERVAS', accion: 'CANCELACION' })
      .set('Cookie', escenario.local.administrador)
      .expect(200);

    expect(body.registros).toHaveLength(1);
    expect(body.registros[0]).toMatchObject({
      accion: 'CANCELACION',
      importante: true,
      sujeto: `Reserva ${reserva.codigo}`,
    });
    expect(body.registros[0].detalle).toEqual(
      expect.arrayContaining([
        { campo: 'Pagado', antes: null, despues: 'S/ 30.00' },
        { campo: 'Compensación', antes: null, despues: 'Devolución en dinero' },
        { campo: 'Devuelto en dinero', antes: null, despues: 'S/ 30.00' },
      ]),
    );
  });

  it('el detalle de la reserva cancelada muestra la compensación pendiente', async () => {
    const reserva = await escenario.reservaEn(72);
    await escenario.pagar(reserva.id, '30.00');
    await cancelar(reserva.codigo, {
      forma: 'CREDITO',
      totalADevolver: '30.00',
    }).expect(200);

    const { body } = await api()
      .get(`/api/reservas/${reserva.codigo}`)
      .set('Cookie', escenario.jugador)
      .expect(200);

    expect(body).toMatchObject({
      estado: 'CANCELADA',
      saldo: null,
      acciones: [],
      plazos: [],
      cancelacion: {
        retenido: '0.00',
        compensacion: {
          forma: 'CREDITO',
          importe: '30.00',
          estado: 'PENDIENTE',
        },
      },
    });
  });
});
