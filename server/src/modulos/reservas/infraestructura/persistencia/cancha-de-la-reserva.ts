import type { Prisma } from '../../../../generated/prisma/client';
import type { ReservaNueva } from '../../dominio/reserva.repository';
import { TurnoNoDisponibleError } from '../../dominio/turno-no-disponible.error';

/**
 * Bloquea la cancha hasta guardar la reserva y comprueba que siga como cuando se eligió
 * el turno: operativa, del mismo tamaño, con la luz que tenía y sin un bloqueo en ese
 * rango. Así administración no la cambia ni la bloquea a la vez sin enterarse de la reserva.
 */
export async function exigirCanchaComoSeEligio(
  tx: Prisma.TransactionClient,
  { canchaId, canchaElegida, inicio, fin }: Pick<ReservaNueva, 'canchaId' | 'canchaElegida' | 'inicio' | 'fin'>,
): Promise<void> {
  await tx.$queryRaw`SELECT id FROM cancha WHERE id = ${canchaId} FOR SHARE`;
  const [cancha, bloqueos] = await Promise.all([
    tx.cancha.findUnique({
      where: { id: canchaId },
      select: { estado: true, tipo: true, tieneIluminacion: true },
    }),
    tx.bloqueoDeCancha.count({
      where: {
        canchaId,
        inicio: { lt: fin },
        // Un bloqueo liberado deja de contar desde que se liberó.
        OR: [
          { liberadoEn: null, fin: { gt: inicio } },
          { liberadoEn: { gt: inicio } },
        ],
      },
    }),
  ]);
  const perdioLaLuz =
    canchaElegida.tieneIluminacion && !cancha?.tieneIluminacion;
  if (
    !cancha ||
    cancha.estado !== 'OPERATIVA' ||
    cancha.tipo !== canchaElegida.tipo ||
    perdioLaLuz ||
    bloqueos > 0
  )
    throw new TurnoNoDisponibleError();
}
