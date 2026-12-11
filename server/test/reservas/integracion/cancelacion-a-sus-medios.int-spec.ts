import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { DevolverPagosDeVencidasUseCase } from '../../../src/modulos/pagos/aplicacion/devolver-pagos-de-vencidas.use-case';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { darCredito, unaParte } from '../../pagos/fabricas/parte-del-pago';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';

describe('Cancelar devolviendo a los medios con que se pagó', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let reserva: { id: number; codigo: string };

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pagar = (cuerpo: Record<string, unknown>) =>
    api()
      .post(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(unaParte(cuerpo))
      .expect(200);
  const prever = () =>
    api()
      .get(`/api/reservas/${reserva.codigo}/cancelacion`)
      .set('Cookie', escenario.jugador)
      .expect(200);
  const cancelar = (cuerpo: object) =>
    api()
      .post(`/api/reservas/${reserva.codigo}/cancelacion`)
      .set('Cookie', escenario.jugador)
      .send(cuerpo);
  const devoluciones = () =>
    prisma.devolucionEnLinea.findMany({ orderBy: { id: 'asc' } });

  it('ofrece devolver a la tarjeta y al Yape o todo como crédito, sin todo en recepción', async () => {
    await pagar({ objetivo: 'TOTAL', medio: 'YAPE', monto: '20' });
    await pagar({ objetivo: 'TOTAL', medio: 'TARJETA', monto: '40' });

    const { body } = await prever();

    expect(body.formas).toEqual(['A_SUS_MEDIOS', 'CREDITO']);
    expect(body.aSusMedios).toEqual([
      { medio: 'TARJETA', monto: '40.00', vuelveSolo: true },
      { medio: 'YAPE', monto: '20.00', vuelveSolo: true },
    ]);
  });

  it('a los medios deja cada devolución guardada y la tarea la pide a la pasarela una sola vez', async () => {
    await pagar({ objetivo: 'TOTAL', medio: 'YAPE', monto: '20' });
    await pagar({ objetivo: 'TOTAL', medio: 'TARJETA', monto: '40' });

    const { body } = await cancelar({
      forma: 'A_SUS_MEDIOS',
      totalADevolver: '60.00',
    }).expect(200);

    expect(body).toMatchObject({
      devolucionPorLaPasarela: '60.00',
      devolucionEnDinero: '0.00',
      devolucionEnCredito: '0.00',
    });
    const guardadas = await devoluciones();
    expect(guardadas.map(({ motivo, monto }) => [motivo, String(monto)])).toEqual([
      ['CANCELACION', '40'],
      ['CANCELACION', '20'],
    ]);
    const devolver = () => app.get(DevolverPagosDeVencidasUseCase).ejecutar();
    expect(await devolver()).toBe(2);
    expect(await devolver()).toBe(0);
    expect((await devoluciones()).every(({ estado }) => estado === 'DEVUELTA')).toBe(true);
  });

  it('a los medios no deja nada por devolver a recepción ni le avisa', async () => {
    await pagar({ monto: '30' });

    await cancelar({ forma: 'A_SUS_MEDIOS', totalADevolver: '30.00' }).expect(200);

    const cancelacion = await prisma.cancelacionDeReserva.findUniqueOrThrow({
      where: { reservaId: reserva.id },
    });
    expect(String(cancelacion.devolucionPorLaPasarela)).toBe('30');
    expect(String(cancelacion.devolucionEnDinero)).toBe('0');
    expect(
      await prisma.aviso.count({ where: { tipo: 'CANCELACION_CON_DEVOLUCION' } }),
    ).toBe(0);
  });

  it('lo pagado con tarjeta no se entrega en recepción: no cancela ni pide nada a la pasarela', async () => {
    await pagar({ medio: 'TARJETA', monto: '30' });

    await cancelar({ forma: 'DINERO', totalADevolver: '30.00' }).expect(400);

    expect(await devoluciones()).toEqual([]);
    expect(
      await prisma.cancelacionDeReserva.count({ where: { reservaId: reserva.id } }),
    ).toBe(0);
  });

  it('pagado solo con Yape, todo en recepción sigue disponible y no pide nada a la pasarela', async () => {
    await pagar({ medio: 'YAPE', monto: '30' });

    const { body } = await cancelar({
      forma: 'DINERO',
      totalADevolver: '30.00',
    }).expect(200);

    expect(body.devolucionEnDinero).toBe('30.00');
    expect(await devoluciones()).toEqual([]);
  });

  it('lo pagado con crédito vuelve solo al crédito, nunca a recepción', async () => {
    await darCredito(
      prisma,
      { canchaId: escenario.local.canchas[0].id, titularId: escenario.titularId },
      '20.00',
    );
    await pagar({ objetivo: 'TOTAL', medio: 'TARJETA', monto: '40' });
    const credito = () =>
      api().get('/api/mi-credito').set('Cookie', escenario.jugador).expect(200);
    expect((await credito()).body).toMatchObject({ disponible: '0.00' });

    expect((await prever()).body.formas).toEqual(['A_SUS_MEDIOS', 'CREDITO']);
    await cancelar({ forma: 'DINERO', totalADevolver: '60.00' }).expect(400);
    const { body } = await cancelar({
      forma: 'A_SUS_MEDIOS',
      totalADevolver: '60.00',
    }).expect(200);

    expect(body).toMatchObject({
      devolucionPorLaPasarela: '40.00',
      devolucionAlCredito: '20.00',
      devolucionEnDinero: '0.00',
      devolucionEnCredito: '0.00',
    });
    expect((await credito()).body).toMatchObject({ disponible: '20.00' });
    const { body: detalle } = await api()
      .get(`/api/reservas/${reserva.codigo}`)
      .set('Cookie', escenario.jugador)
      .expect(200);
    expect(detalle.cancelacion).toMatchObject({
      devueltoASusMedios: '40.00',
      devueltoAlCredito: '20.00',
      compensacion: null,
    });
  });

  it('el detalle de la reserva cancelada dice cuánto vuelve a los medios', async () => {
    await pagar({ monto: '30' });
    await cancelar({ forma: 'A_SUS_MEDIOS', totalADevolver: '30.00' }).expect(200);

    const { body } = await api()
      .get(`/api/reservas/${reserva.codigo}`)
      .set('Cookie', escenario.jugador)
      .expect(200);

    expect(body.cancelacion).toMatchObject({
      devueltoASusMedios: '30.00',
      compensacion: null,
    });
  });

  it('rechaza una forma que no existe', async () => {
    await pagar({ monto: '30' });

    const { body } = await cancelar({
      forma: 'A_OTRA_TARJETA',
      totalADevolver: '30.00',
    }).expect(400);

    expect(JSON.stringify(body)).toContain('Elige cómo recibir la devolución.');
  });
});
