import type { PrismaService } from '../../../src/compartido/infraestructura/prisma/prisma.service';
import { TOKEN_APROBADO } from '../../../src/modulos/pagos/infraestructura/pasarela/demostracion-pasarela-de-pagos.adapter';
import { detalleDeUnTurno } from '../../reservas/fabricas/cancelacion-de-prueba';
import { guardarReserva } from '../../reservas/fabricas/reserva-de-prueba';

/** El cuerpo de una parte del pago: S/ 30 de adelanto con tarjeta, aprobado y con la regla aceptada. */
export const unaParte = (cambios: Record<string, unknown> = {}) => ({
  objetivo: 'ADELANTO',
  medio: 'TARJETA',
  monto: '30',
  token: TOKEN_APROBADO,
  aceptaCondiciones: true,
  versionDeCondiciones: '2026-12-11-2',
  ...cambios,
});

/** Crédito a favor del titular, habilitado por la cancelación de otra reserva suya. */
export async function darCredito(
  prisma: PrismaService,
  { canchaId, titularId }: { canchaId: number; titularId: number },
  monto: string,
): Promise<void> {
  const cancelada = await guardarReserva(prisma, {
    canchaId,
    titularId,
    inicio: new Date(Date.now() + 200 * 3_600_000).toISOString(),
    estado: 'CANCELADA',
  });
  const ahora = new Date();
  await prisma.cancelacionDeReserva.create({
    data: {
      reservaId: cancelada.id,
      canceladaEn: ahora,
      canceladaPorId: titularId,
      minutosDeAnticipacion: 12_000,
      desdeHoras: 0,
      porcentaje: 100,
      pagado: monto,
      devolucionEnDinero: '0.00',
      devolucionEnCredito: monto,
      retenido: '0.00',
      turnos: await detalleDeUnTurno(prisma, cancelada.id, {
        anticipo: Math.min(Number(cancelada.adelanto), Number(monto)).toFixed(
          2,
        ),
      }),
      credito: {
        create: {
          titularId,
          monto,
          habilitadoPorId: titularId,
          habilitadoEn: ahora,
        },
      },
    },
  });
}
