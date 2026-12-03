import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';
import { darCredito, unaParte } from '../fabricas/parte-del-pago';

describe('Pagar una reserva en línea: pedidos a la vez', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;
  let escenario: Awaited<ReturnType<typeof escenarioDeCancelacion>>;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
    escenario = await escenarioDeCancelacion(app, prisma);
  });
  afterEach(() => app.close());

  const pagar = (codigo: string, cuerpo: object) =>
    request(app.getHttpServer())
      .post(`/api/reservas/${codigo}/pago`)
      .set('Cookie', escenario.jugador)
      .send(cuerpo);

  it('un doble clic o dos pestañas cobran una sola vez', async () => {
    const reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');

    const respuestas = await Promise.all(
      Array.from({ length: 5 }, () => pagar(reserva.codigo, unaParte())),
    );

    const estados = respuestas.map(({ status }) => status);
    expect(estados).not.toContain(500);
    expect(estados.filter((estado) => estado === 200)).toHaveLength(1);
    const intentos = await prisma.intentoDePago.findMany({
      where: { reservaId: reserva.id },
    });
    expect(intentos).toHaveLength(1);
    const pagos = await prisma.pago.findMany({
      where: { reservaId: reserva.id },
    });
    expect(pagos.map(({ monto }) => String(monto))).toEqual(['30']);
  });

  it('dos reservas pagadas a la vez no usan dos veces el mismo crédito', async () => {
    const primera = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');
    const segunda = await escenario.reservaEn(96, 'PENDIENTE_DE_PAGO');
    await darCredito(
      prisma,
      {
        canchaId: escenario.local.canchas[0].id,
        titularId: escenario.titularId,
      },
      '30.00',
    );

    const respuestas = await Promise.all([
      pagar(primera.codigo, unaParte({ token: 'demostracion-rechazado' })),
      pagar(segunda.codigo, unaParte({ token: 'demostracion-rechazado' })),
    ]);

    expect(respuestas.map(({ status }) => status)).not.toContain(500);
    const usado = await prisma.pago.aggregate({
      where: { metodo: 'CREDITO', reserva: { titularId: escenario.titularId } },
      _sum: { monto: true },
    });
    expect(String(usado._sum.monto)).toBe('30');
  });
});
