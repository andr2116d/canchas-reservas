import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { TOKEN_APROBADO } from '../../../src/modulos/pagos/infraestructura/pasarela/demostracion-pasarela-de-pagos.adapter';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { unaParte } from '../fabricas/parte-del-pago';

describe('Pagar en línea con PAGO_CON_QR=desactivado', () => {
  const valorAnterior = process.env.PAGO_CON_QR;
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;
  let reserva: { id: number; codigo: string };

  beforeAll(() => {
    process.env.PAGO_CON_QR = 'desactivado';
  });

  afterAll(() => {
    if (valorAnterior === undefined) delete process.env.PAGO_CON_QR;
    else process.env.PAGO_CON_QR = valorAnterior;
  });

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
    reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
  });

  afterEach(() => app.close());

  const api = () => request(app.getHttpServer());
  const pagar = (cuerpo: object) =>
    api()
      .post(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(cuerpo);

  it('el club y la vista del pago informan QR desactivado y tope de 2 cobros', async () => {
    const { body: club } = await api().get('/api/club').expect(200);
    const { body: vista } = await api()
      .get(`/api/reservas/${reserva.codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .expect(200);

    expect(club.pagoConQr).toBe(false);
    expect(vista.conQr).toBeNull();
    expect(vista.maximoDeCobros).toBe(2);
  });

  it('rechaza BILLETERA sin crear intento y un medio inválido no menciona QR', async () => {
    const conQr = await pagar(
      unaParte({ medio: 'BILLETERA', token: '' }),
    ).expect(400);
    const invalido = await pagar(unaParte({ medio: 'EFECTIVO' })).expect(400);

    expect(conQr.body.errores).toEqual({
      medio:
        'El pago con QR no está disponible por ahora. Paga con tarjeta o Yape.',
    });
    expect(invalido.body.errores.medio).toBe(
      'Elige cómo pagar: tarjeta o Yape.',
    );
    expect(
      await prisma.intentoDePago.count({ where: { reservaId: reserva.id } }),
    ).toBe(0);
  });

  it('permite 2 partes entre Yape y tarjeta, exige completar en la segunda y frena un tercero', async () => {
    await pagar(
      unaParte({ medio: 'YAPE', monto: '10', token: TOKEN_APROBADO }),
    ).expect(200);

    const incompleto = await pagar(
      unaParte({ medio: 'TARJETA', monto: '10', token: TOKEN_APROBADO }),
    ).expect(400);
    expect(incompleto.body.errores).toEqual({
      monto: 'El segundo pago debe completar lo que falta: S/ 20.00.',
    });

    const final = await pagar(
      unaParte({ medio: 'TARJETA', monto: '20', token: TOKEN_APROBADO }),
    ).expect(200);
    expect(final.body).toMatchObject({ aprobado: true, estado: 'CONFIRMADA' });
  });

  it('con 2 cobros aprobados y saldo pendiente rechaza un tercer cobro, incluso en paralelo', async () => {
    await pagar(
      unaParte({
        objetivo: 'TOTAL',
        medio: 'YAPE',
        monto: '10',
        token: TOKEN_APROBADO,
      }),
    ).expect(200);
    // Simula una reserva que quedó con 2 cobros aprobados antes de bajar el tope.
    const segundo = await prisma.intentoDePago.create({
      data: {
        reservaId: reserva.id,
        objetivo: 'TOTAL',
        monto: 10,
        medio: 'TARJETA',
        estado: 'APROBADO',
        codigoDeCargo: 'demo_previo_2',
        resueltoEn: new Date(),
      },
    });
    await prisma.pago.create({
      data: {
        reservaId: reserva.id,
        concepto: 'ADELANTO',
        monto: 10,
        metodo: 'TARJETA',
        registradoPorId: escenario.titularId,
        registradoEn: new Date(),
        intentoDePagoId: segundo.id,
      },
    });

    const respuestas = await Promise.all([
      pagar(
        unaParte({
          objetivo: 'TOTAL',
          medio: 'TARJETA',
          monto: '40',
          token: TOKEN_APROBADO,
        }),
      ),
      pagar(
        unaParte({
          objetivo: 'TOTAL',
          medio: 'BILLETERA',
          monto: '40',
          token: '',
        }),
      ),
    ]);

    expect(respuestas.every((r) => r.status === 400)).toBe(true);
    expect(respuestas[0].body.errores).toEqual({
      monto: 'Ya se hicieron los 2 pagos permitidos.',
    });
    expect(respuestas[1].body.errores).toEqual({
      medio:
        'El pago con QR no está disponible por ahora. Paga con tarjeta o Yape.',
    });
  });
});
