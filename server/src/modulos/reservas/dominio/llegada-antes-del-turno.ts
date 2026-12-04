import type { EstadoDeReserva } from './reserva.repository';

/**
 * Con el check-in hecho antes del inicio, la reserva ya está en juego para las reglas, pero la
 * cancha puede seguir ocupada por el turno anterior: hasta su hora se muestra que llegó, no que juega.
 */
export function llegoAntesDelTurno(
  reserva: { estado: EstadoDeReserva; inicio: Date; checkInEn?: Date | null },
  ahora: Date,
): Date | null {
  const esperaSuHora = reserva.estado === 'EN_JUEGO' && ahora < reserva.inicio;
  return esperaSuHora ? (reserva.checkInEn ?? null) : null;
}
