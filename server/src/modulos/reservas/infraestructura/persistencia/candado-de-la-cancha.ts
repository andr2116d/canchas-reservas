import type { Prisma } from '../../../../generated/prisma/client';

/**
 * Un cambio a la vez en las reservas de una cancha, hasta que termine la transacción. Con dos
 * rangos que se cruzan en parte guardados a la vez, la exclusión de la base puede trabarse en
 * un bloqueo mutuo; con el candado, el segundo ve al primero ya guardado y choca sin error. Se
 * toma antes de bloquear filas de reservas, para que el orden sea siempre el mismo.
 */
export async function esperarTurnoEnLaCancha(
  tx: Pick<Prisma.TransactionClient, '$queryRaw'>,
  canchaId: number,
): Promise<void> {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`reservas-de-la-cancha:${canchaId}`}))::text`;
}
