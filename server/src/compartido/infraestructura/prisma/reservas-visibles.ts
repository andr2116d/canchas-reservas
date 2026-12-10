import type { Prisma } from '../../../generated/prisma/client';

/** La ficha vinculada da acceso de consulta a lo reservado en recepción hasta su autorización. */
export async function reservasVisibles(
  db: Pick<Prisma.TransactionClient, 'vinculacionDeReservas'>,
  titularId: number,
): Promise<Prisma.ReservaWhereInput> {
  const vinculacion = await db.vinculacionDeReservas.findUnique({
    where: { cuentaId: titularId },
    select: { invitadoId: true, autorizadaEn: true, vinculadaEn: true },
  });
  if (
    !vinculacion?.vinculadaEn ||
    !vinculacion.invitadoId ||
    !vinculacion.autorizadaEn
  )
    return { titularId };
  return {
    OR: [
      { titularId },
      {
        titularId: vinculacion.invitadoId,
        canal: 'RECEPCION',
        creadoEn: { lte: vinculacion.autorizadaEn },
      },
    ],
  };
}
