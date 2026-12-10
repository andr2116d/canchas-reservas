/** Selección Prisma del último turno de una reserva, para medir la tolerancia de llegada. */
export const ULTIMO_TURNO = {
  select: { inicio: true },
  orderBy: { inicio: 'desc' },
  take: 1,
} as const;

/** Inicio del último turno de la reserva, o `inicio` si solo tiene uno o no se cargaron filas. */
export function inicioDelUltimoTurno(
  turnos: readonly { inicio: Date }[],
  inicio: Date,
): Date {
  return turnos[0]?.inicio ?? inicio;
}
