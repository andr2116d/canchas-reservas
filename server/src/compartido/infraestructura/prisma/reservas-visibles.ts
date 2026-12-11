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
  const propias = [{ titularId }, { solicitudInvitada: { cuentaVinculadaId: titularId } }];
  if (
    !vinculacion?.vinculadaEn ||
    !vinculacion.invitadoId ||
    !vinculacion.autorizadaEn
  )
    return { OR: propias };
  return {
    OR: [
      ...propias,
      {
        titularId: vinculacion.invitadoId,
        canal: 'RECEPCION',
        creadoEn: { lte: vinculacion.autorizadaEn },
      },
    ],
  };
}
