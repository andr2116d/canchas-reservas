import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { sesionDeRecepcionista } from '../../compartido/soporte/sesiones-de-prueba';
import { escenarioDeCancelacion } from '../../reservas/fabricas/reserva-para-cancelar';

/**
 * Dos cancelaciones con algo pendiente: una del jugador que pidió su dinero (S/ 30.00) y otra
 * por falla del local que dejó un crédito (S/ 30.00).
 */
export async function compensacionesListas(
  app: NestExpressApplication,
  prisma: PrismaService,
) {
  const escenario = await escenarioDeCancelacion(app, prisma);
  const recepcion = await sesionDeRecepcionista(
    app,
    escenario.local.administrador,
  );
  const enDinero = await escenario.reservaEn(72);
  const enCredito = await escenario.reservaEn(96);
  await escenario.pagar(enDinero.id, '30.00');
  await escenario.pagar(enCredito.id, '30.00');
  await request(app.getHttpServer())
    .post(`/api/reservas/${enDinero.codigo}/cancelacion`)
    .set('Cookie', escenario.jugador)
    .send({ forma: 'DINERO', totalADevolver: '30.00' })
    .expect(200);
  await request(app.getHttpServer())
    .post(`/api/recepcion/reservas/${enCredito.codigo}/cancelacion`)
    .set('Cookie', recepcion)
    .send({
      motivo: 'FALLA_DEL_LOCAL',
      descripcion: 'Se cortó la luz en toda la cuadra.',
      forma: 'CREDITO',
      totalADevolver: '30.00',
    })
    .expect(200);
  return {
    ...escenario,
    recepcion,
    enDinero: enDinero.codigo,
    enCredito: enCredito.codigo,
  };
}
