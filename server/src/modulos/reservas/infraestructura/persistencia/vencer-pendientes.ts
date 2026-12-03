import type { Prisma } from '../../../../generated/prisma/client';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PAGOS_DEL_TURNO, pagadoDeLasFilas } from './pagos-del-turno';

// Solo lo que hace falta para avisar a quien tenía la reserva.
const EXPIRADA = { codigo: true, titularId: true } as const;

/**
 * Cierra las pendientes de pago vencidas que cumplen `donde`: la que ya cubrió su adelanto queda
 * confirmada (lo que falta se paga en el local) y las demás expiran. Devuelve las expiradas.
 */
export async function vencerPendientes(
  tx: Prisma.TransactionClient,
  donde: Prisma.ReservaWhereInput,
  ahora: Date,
): Promise<{ codigo: string; titularId: number }[]> {
  const vencida = {
    ...donde,
    estado: 'PENDIENTE_DE_PAGO',
    venceEn: { lte: ahora },
  } as const satisfies Prisma.ReservaWhereInput;
  const filas = await tx.reserva.findMany({
    where: vencida,
    select: { id: true, adelanto: true, pagos: PAGOS_DEL_TURNO },
  });
  const cubiertas = filas.filter(
    ({ adelanto, pagos }) =>
      pagadoDeLasFilas(pagos).centimos >= aMonto(adelanto).centimos,
  );
  const porExpirar = filas.filter((fila) => !cubiertas.includes(fila));
  if (cubiertas.length)
    await tx.reserva.updateMany({
      where: { ...vencida, id: { in: cubiertas.map(({ id }) => id) } },
      data: { estado: 'CONFIRMADA', venceEn: null },
    });
  // Solo las leídas: una que recibió un pago mientras tanto espera a la próxima vuelta.
  return tx.reserva.updateManyAndReturn({
    where: { ...vencida, id: { in: porExpirar.map(({ id }) => id) } },
    data: { estado: 'EXPIRADA', expiradaEn: ahora },
    select: EXPIRADA,
  });
}
