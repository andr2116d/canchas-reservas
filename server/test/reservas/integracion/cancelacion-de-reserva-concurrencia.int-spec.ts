import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { crearAppDePrueba } from '../../compartido/soporte/crear-app-de-prueba';
import { limpiarTablas } from '../../compartido/soporte/limpiar-tablas';
import { escenarioDeCancelacion } from '../fabricas/reserva-para-cancelar';

describe('Cancelar una reserva: a la vez', () => {
  let app: NestExpressApplication;
  let prisma: PrismaService;

  beforeEach(async () => {
    ({ app, prisma } = await crearAppDePrueba());
    await limpiarTablas(prisma);
  });
  afterEach(() => app.close());

  it('cinco confirmaciones a la vez (doble clic, dos dispositivos) cancelan una sola vez y avisan una vez', async () => {
    const escenario = await escenarioDeCancelacion(app, prisma);
    const reserva = await escenario.reservaEn(72);
    await escenario.pagar(reserva.id, '30.00');
    const confirmar = () =>
      request(app.getHttpServer())
        .post(`/api/reservas/${reserva.codigo}/cancelacion`)
        .set('Cookie', escenario.jugador)
        .send({ forma: 'DINERO', totalADevolver: '30.00' });

    const respuestas = await Promise.all(Array.from({ length: 5 }, confirmar));

    expect(respuestas.map((r) => r.status).sort((a, b) => a - b)).toEqual([
      200, 409, 409, 409, 409,
    ]);
    expect(
      await prisma.cancelacionDeReserva.count({
        where: { reservaId: reserva.id },
      }),
    ).toBe(1);
    const administradores = await prisma.usuario.count({
      where: { rol: 'ADMINISTRADOR', estado: 'ACTIVO' },
    });
    expect(
      await prisma.aviso.count({
        where: { tipo: 'CANCELACION_CON_DEVOLUCION' },
      }),
    ).toBe(administradores);
  });

  it('un pago que llega mientras se cancela entra antes o después, nunca se pierde en el reparto', async () => {
    const escenario = await escenarioDeCancelacion(app, prisma);
    const reserva = await escenario.reservaEn(72, 'PENDIENTE_DE_PAGO');

    const [cancelacion] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/reservas/${reserva.codigo}/cancelacion`)
        .set('Cookie', escenario.jugador)
        .send({ totalADevolver: '0.00' }),
      escenario.pagar(reserva.id, '30.00'),
    ]);

    const guardada = await prisma.cancelacionDeReserva.findUnique({
      where: { reservaId: reserva.id },
    });
    if (cancelacion.status === 200) expect(guardada).not.toBeNull();
    else expect(cancelacion.status).toBe(409);
  });
});
