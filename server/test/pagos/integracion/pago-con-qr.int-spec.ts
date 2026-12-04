import type { NestExpressApplication } from '@nestjs/platform-express';
import type { TestingModuleBuilder } from '@nestjs/testing';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { PASARELA_DE_PAGOS } from '../../../src/modulos/pagos/aplicacion/pasarela-de-pagos.port';
import { VerificarQrUseCase } from '../../../src/modulos/pagos/aplicacion/verificar-qr.use-case';
import { TOKEN_RECHAZADO } from '../../../src/modulos/pagos/infraestructura/pasarela/demostracion-pasarela-de-pagos.adapter';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { unJugadorMas } from '../../reservas/fabricas/local-listo';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { PasarelaDePrueba } from '../dobles/pasarela-de-prueba';
import { unaParte } from '../fabricas/parte-del-pago';

const CLAVE = 'clave-del-aviso-de-pruebas-0123456789';
const conQr = (cambios: Record<string, unknown> = {}) =>
  unaParte({ medio: 'BILLETERA', token: '', ...cambios });

describe('Pagar una reserva con QR', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let reserva: { id: number; codigo: string };

  async function levantar(
    ajustar = (constructor: TestingModuleBuilder) => constructor,
  ) {
    process.env.CULQI_CLAVE_DEL_AVISO = CLAVE;
    ({ app, prisma } = await crearAppDePrueba(ajustar));
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  }
  afterEach(async () => {
    delete process.env.CULQI_CLAVE_DEL_AVISO;
    await app.close();
  });

  const api = () => request(app.getHttpServer());
  const ruta = (final = '') => `/api/reservas/${reserva.codigo}/pago${final}`;
  const pagar = (cuerpo: object) =>
    api().post(ruta()).set('Cookie', escenario.jugador).send(cuerpo);
  const verificar = () =>
    api()
      .post(ruta('/qr/verificacion'))
      .set('Cookie', escenario.jugador)
      .expect(200);
  const conPasarela =
    (pasarela: PasarelaDePrueba) => (c: TestingModuleBuilder) =>
      c.overrideProvider(PASARELA_DE_PAGOS).useValue(pasarela);

  it('crea el QR, lo muestra desde el server y al verificarlo pagado confirma la reserva', async () => {
    await levantar();

    const { body } = await pagar(conQr()).expect(200);
    expect(body).toMatchObject({ esperaQr: true, aprobado: false });
    const vista = await api().get(ruta()).set('Cookie', escenario.jugador);
    expect(vista.body.qrEnCurso).toMatchObject({ monto: '30.00' });
    const imagen = await api()
      .get(ruta('/qr'))
      .set('Cookie', escenario.jugador)
      .expect(200);
    expect(imagen.headers['content-type']).toMatch(/^image\/svg\+xml/);
    expect(imagen.headers['cache-control']).toBe('no-store');
    expect(imagen.headers['content-security-policy']).toBe(
      "default-src 'none'",
    );

    const verificado = await verificar();

    expect(verificado.body).toMatchObject({
      estado: 'CONFIRMADA',
      aprobado: true,
    });
    const pagos = await prisma.pago.findMany({
      where: { reservaId: reserva.id },
    });
    expect(pagos.map(({ metodo, monto }) => [metodo, String(monto)])).toEqual([
      ['BILLETERA', '30'],
    ]);
  });

  it('un QR que vence sin pagarse no cobra nada y deja pagar de nuevo', async () => {
    await levantar();
    await pagar(conQr({ token: TOKEN_RECHAZADO })).expect(200);

    const { body } = await verificar();

    expect(body).toMatchObject({
      aprobado: false,
      mensaje: 'El QR venció sin pagarse. No se cobró nada.',
    });
    await pagar(unaParte()).expect(200);
  });

  it('el QR va al final: debe completar lo que falta', async () => {
    await levantar();

    const { body } = await pagar(conQr({ monto: '10' })).expect(400);

    expect(JSON.stringify(body)).toContain(
      'El pago con QR va al final y completa lo que falta: S/ 30.00.',
    );
  });

  it('mientras espera el QR, la reserva no acepta otro cobro', async () => {
    await levantar();
    await pagar(conQr()).expect(200);

    const { body } = await pagar(unaParte()).expect(409);

    expect(body.message).toBe(
      'Ya hay un pago en curso de esta reserva. Espera su resultado.',
    );
  });

  it('el aviso de Culqi con la clave confirma la orden pagada; con otra clave no existe', async () => {
    const pasarela = new PasarelaDePrueba();
    await levantar(conPasarela(pasarela));
    await pagar(conQr()).expect(200);
    pasarela.estadoDeLaOrden = 'PAGADA';
    const aviso = {
      object: 'event',
      type: 'order.status.changed',
      data: '{"object":"order","id":"ord_test_1","state":"paid"}',
    };

    await api()
      .post(`/api/pagos/avisos/${'x'.repeat(40)}`)
      .send(aviso)
      .expect(404);
    await api().post(`/api/pagos/avisos/${CLAVE}`).send(aviso).expect(200);

    expect(
      (await prisma.reserva.findUniqueOrThrow({ where: { id: reserva.id } }))
        .estado,
    ).toBe('CONFIRMADA');
  });

  it('la tarea de cada minuto da por vencido el QR que la pasarela venció', async () => {
    const pasarela = new PasarelaDePrueba();
    await levantar(conPasarela(pasarela));
    await pagar(conQr()).expect(200);
    pasarela.estadoDeLaOrden = 'VENCIDA';

    expect(await app.get(VerificarQrUseCase).enCurso()).toBe(1);

    const intento = await prisma.intentoDePago.findFirstOrThrow({
      where: { reservaId: reserva.id },
    });
    expect(intento).toMatchObject({
      estado: 'RECHAZADO',
      codigoDeOrden: 'ord_test_1',
    });
  });

  it('el QR y su verificación son solo del titular', async () => {
    await levantar();
    await pagar(conQr()).expect(200);
    const otro = await unJugadorMas(app, 2);

    await api().get(ruta('/qr')).set('Cookie', otro).expect(404);
    await api().post(ruta('/qr/verificacion')).set('Cookie', otro).expect(404);
    await api().get(ruta('/qr')).expect(401);
  });

  it('la base no deja pedir a la pasarela la devolución de un pago con QR', async () => {
    await levantar();
    await pagar(conQr()).expect(200);
    await verificar();
    const intento = await prisma.intentoDePago.findFirstOrThrow({
      where: { reservaId: reserva.id },
    });

    await expect(
      prisma.devolucionEnLinea.create({
        data: {
          intentoDePagoId: intento.id,
          motivo: 'CANCELACION',
          monto: '1.00',
        },
      }),
    ).rejects.toThrow(/pasa de lo cobrado/);
  });
});
