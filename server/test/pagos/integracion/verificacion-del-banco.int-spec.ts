import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { PASARELA_DE_PAGOS } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { unJugadorMas } from '../../reservas/fabricas/local-listo';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { PasarelaDePrueba } from '../dobles/pasarela-de-prueba';
import { unaParte } from '../fabricas/parte-del-pago';

const DEL_BANCO = {
  eci: '05',
  xid: 'MDAwMDAwMDAwMDAwMDAwMDAwMDE=',
  cavv: 'AAABBBCCC111222333444555666=',
  protocolVersion: '2.1.0',
  directoryServerTransactionId: '6f0a6c4e-0f4e-4d2e-9c1a-1b2c3d4e5f60',
};
const conElBanco = (cambios: object = {}) => ({
  token: 'tkn_test_1',
  dispositivo: 'huella-1',
  autenticacion: DEL_BANCO,
  ...cambios,
});

describe('Pagar con una tarjeta que el banco pide verificar', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let pasarela: PasarelaDePrueba;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let reserva: { id: number; codigo: string };

  beforeEach(async () => {
    pasarela = new PasarelaDePrueba();
    pasarela.respuesta = { aprobado: false, pideAutenticacion: true };
    ({ app, prisma } = await crearAppDePrueba((constructor) =>
      constructor.overrideProvider(PASARELA_DE_PAGOS).useValue(pasarela),
    ));
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  });
  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pagar = () =>
    api()
      .post(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(unaParte({ token: 'tkn_test_1', dispositivo: 'huella-1' }));
  const verificar = (
    cuerpo: object = conElBanco(),
    cookie = escenario.jugador,
  ) =>
    api()
      .post(`/api/reservas/${reserva.codigo}/pago/autenticacion`)
      .set('Cookie', cookie)
      .send(cuerpo);
  const dejar = () =>
    api()
      .delete(`/api/reservas/${reserva.codigo}/pago/autenticacion`)
      .set('Cookie', escenario.jugador);
  const intento = () =>
    prisma.intentoDePago.findFirstOrThrow({ where: { reservaId: reserva.id } });

  it('el cobro queda esperando al banco, sin pago y con la reserva retenida', async () => {
    const { body } = await pagar().expect(200);

    expect(body).toEqual({
      codigo: reserva.codigo,
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
      mensaje: null,
      pideAutenticacion: true,
    });
    expect(await intento()).toMatchObject({
      estado: 'EN_CURSO',
      autenticacionPedidaEn: expect.any(Date),
      autenticacionEnviadaEn: null,
    });
    expect(await prisma.pago.count({ where: { reservaId: reserva.id } })).toBe(
      0,
    );
  });

  it('con la verificación se vuelve a pedir el cobro y la reserva se confirma', async () => {
    await pagar().expect(200);
    pasarela.respuesta = { aprobado: true, codigoDeCargo: 'chr_test_3ds' };

    const { body } = await verificar().expect(200);

    expect(body).toMatchObject({
      estado: 'CONFIRMADA',
      aprobado: true,
      pideAutenticacion: false,
    });
    expect(pasarela.cobros[1]).toMatchObject({
      autenticacion: DEL_BANCO,
      dispositivo: 'huella-1',
    });
    expect(await intento()).toMatchObject({
      estado: 'APROBADO',
      codigoDeCargo: 'chr_test_3ds',
      autenticacionEnviadaEn: expect.any(Date),
    });
  });

  it('cinco envíos a la vez de la verificación cobran una sola vez', async () => {
    await pagar().expect(200);
    pasarela.respuesta = { aprobado: true, codigoDeCargo: 'chr_test_3ds' };

    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () => verificar()),
    );

    const estados = respuestas.map(({ status }) => status);
    expect(estados).not.toContain(500);
    expect(estados.filter((estado) => estado === 200)).toHaveLength(1);
    expect(pasarela.cobros).toHaveLength(2);
    expect(await prisma.pago.count({ where: { reservaId: reserva.id } })).toBe(
      1,
    );
  });

  it('dejar la verificación rechaza el cobro y permite volver a pagar', async () => {
    await pagar().expect(200);

    const { body } = await dejar().expect(200);

    expect(body).toMatchObject({
      estado: 'PENDIENTE_DE_PAGO',
      aprobado: false,
    });
    expect(await intento()).toMatchObject({ estado: 'RECHAZADO' });
    pasarela.respuesta = { aprobado: true, codigoDeCargo: 'chr_test_2' };
    await pagar().expect(200);
  });

  it('dejar y verificar a la vez: si se reenvió el cobro, ya no se deja', async () => {
    await pagar().expect(200);
    pasarela.respuesta = { aprobado: true, codigoDeCargo: 'chr_test_3ds' };

    const [verificado, dejado] = await Promise.all([verificar(), dejar()]);

    expect([verificado.status, dejado.status].sort()).toEqual([200, 409]);
    const final = await intento();
    expect(final.estado === 'APROBADO').toBe(verificado.status === 200);
  });

  it('sin un cobro esperando al banco responde 409 con qué hacer', async () => {
    const { body } = await verificar().expect(409);

    expect(body.message).toMatch(/ya no espera la verificación/);
    await dejar().expect(409);
  });

  it('pasados 6 minutos ya no se reenvía', async () => {
    await pagar().expect(200);
    await prisma.intentoDePago.updateMany({
      where: { reservaId: reserva.id },
      data: { creadoEn: new Date(Date.now() - 7 * 60_000) },
    });

    await verificar().expect(409);
    expect(pasarela.cobros).toHaveLength(1);
  });

  it('la reserva de otra persona no existe', async () => {
    await pagar().expect(200);

    const otro = await unJugadorMas(app, 2);

    await verificar(conElBanco(), otro).expect(404);
  });

  it('rechaza una verificación incompleta o con valores raros', async () => {
    await pagar().expect(200);

    const sinVerificacion = await verificar({ token: 'tkn_test_1' }).expect(
      400,
    );
    const rara = await verificar(
      conElBanco({ autenticacion: { ...DEL_BANCO, cavv: '<script>' } }),
    ).expect(400);
    const deMas = await verificar(conElBanco({ monto: '1' })).expect(400);

    expect(sinVerificacion.body.errores.autenticacion).toBe(
      'La verificación del banco llegó incompleta. Vuelve a pagar.',
    );
    expect(JSON.stringify(rara.body.errores)).toContain(
      'La verificación del banco llegó incompleta. Vuelve a pagar.',
    );
    expect(deMas.status).toBe(400);
    expect(pasarela.cobros).toHaveLength(1);
  });

  it('sin sesión responde 401', async () => {
    await api()
      .post(`/api/reservas/${reserva.codigo}/pago/autenticacion`)
      .send(conElBanco())
      .expect(401);
    await api()
      .delete(`/api/reservas/${reserva.codigo}/pago/autenticacion`)
      .expect(401);
  });
});
