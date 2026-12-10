import type { NestExpressApplication } from '@nestjs/platform-express';
import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { prepararElLocal, unJugadorMas } from './local-listo';
import { guardarReserva } from './reserva-de-prueba';

const HORA = 3_600_000;

/** El local listo, un jugador con sesión y una forma de guardarle reservas a tantas horas de hoy. */
export async function escenarioDeCancelacion(
  app: NestExpressApplication,
  prisma: PrismaService,
) {
  const local = await prepararElLocal(app);
  const jugador = await unJugadorMas(app, 1);
  const titularId = (
    await prisma.usuario.findFirstOrThrow({ where: { rol: 'JUGADOR' } })
  ).id;
  const reservaEn = (
    horas: number,
    estado: Parameters<typeof guardarReserva>[1]['estado'] = 'CONFIRMADA',
    turnos = 1,
  ) =>
    guardarReserva(prisma, {
      canchaId: local.canchas[0].id,
      inicio: new Date(Date.now() + horas * HORA).toISOString(),
      estado,
      turnos,
      titularId,
      venceEn:
        estado === 'PENDIENTE_DE_PAGO'
          ? new Date(Date.now() + 10 * 60_000)
          : undefined,
    });
  const pagar = (
    reservaId: number,
    monto: string,
    concepto: 'ADELANTO' | 'SALDO' = 'ADELANTO',
  ) =>
    prisma.pago.create({
      data: {
        reservaId,
        concepto,
        monto,
        metodo: 'EFECTIVO',
        registradoPorId: titularId,
        registradoEn: new Date(),
      },
    });
  return { local, jugador, titularId, reservaEn, pagar };
}
