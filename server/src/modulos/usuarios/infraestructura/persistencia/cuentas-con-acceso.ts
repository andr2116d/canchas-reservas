import type { Prisma } from '../../../../generated/prisma/client';

/** Un registro sin contraseña puede ser titular de una reserva, pero no tiene acceso web. */
export const CON_ACCESO = {
  contrasenaHash: { not: null },
} as const satisfies Prisma.UsuarioWhereInput;

/** La web y recepción deciden por documento en el mismo orden de llegada a la base. */
export async function bloquearAltaDeJugador(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  documentoHash: string,
): Promise<void> {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`alta-jugador:${documentoHash}`}, 0::bigint))::text`;
}
