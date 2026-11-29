import { ocupaElTurno } from '../../../compartido/dominio/reserva-que-ocupa';
import { estadoALaVista } from './reserva-a-la-vista';
import type { EstadoDeReserva } from './reserva.repository';

/** Dónde ve el jugador cada reserva en «Mis reservas». */
export type SeccionDeMisReservas = 'PROXIMAS' | 'HISTORIAL';

/**
 * Próximas: las que ocupan su turno y aún no terminaron. Un turno ya terminado va al
 * Historial aunque recepción no lo haya cerrado; una pendiente vencida también.
 */
export function seccionDeLaReserva(
  reserva: { estado: EstadoDeReserva; venceEn: Date | null; fin: Date },
  ahora: Date,
): SeccionDeMisReservas {
  const porJugar =
    ocupaElTurno(estadoALaVista(reserva, ahora)) && reserva.fin > ahora;
  return porJugar ? 'PROXIMAS' : 'HISTORIAL';
}
