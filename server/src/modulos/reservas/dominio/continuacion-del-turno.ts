import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { fechaEnLima } from '../../../compartido/dominio/momento-en-lima';

interface ReservaEnContinuacion {
  estado: string;
  inicio: Date;
  fin: Date;
}

/** La continuación solo sale de un turno que ya se está jugando, dentro del mismo día. */
export function sePuedeConsultarContinuacion(
  reserva: ReservaEnContinuacion,
  ahora: Date,
): boolean {
  return (
    reserva.estado === 'EN_JUEGO' &&
    ahora >= reserva.inicio &&
    fechaEnLima(reserva.inicio) === fechaEnLima(ahora) &&
    fechaEnLima(reserva.inicio) === fechaEnLima(reserva.fin)
  );
}

export function validarContinuacion<T extends { fin: Date }>({
  reserva,
  turno,
  ahora,
  tolerancia,
}: {
  reserva: ReservaEnContinuacion;
  turno?: T;
  ahora: Date;
  tolerancia: number;
}): T {
  if (!sePuedeConsultarContinuacion(reserva, ahora))
    throw new ConflictoError(
      'La reserva debe estar en juego y el turno adicional debe ser del mismo día.',
      {},
    );
  if (ahora.getTime() > reserva.fin.getTime() + tolerancia * 60_000)
    throw new ConflictoError(
      'Ya pasó la tolerancia de llegada para continuar en esta cancha.',
      {},
    );
  if (!turno)
    throw new ConflictoError(
      'El siguiente turno no está disponible en esta cancha.',
      {},
    );
  if (ahora >= turno.fin)
    throw new ConflictoError('El siguiente turno ya terminó.', {});
  return turno;
}
