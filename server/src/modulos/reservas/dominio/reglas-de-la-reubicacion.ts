import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { EstadoDeReserva } from './reserva.repository';

const MOTIVO_MINIMO = 10;
const MOTIVO_MAXIMO = 300;

/** Las reservas que recepción puede pasar a otra cancha: las que esperan su turno o ya lo juegan. */
const REUBICABLES: readonly EstadoDeReserva[] = [
  'PENDIENTE_DE_PAGO',
  'CONFIRMADA',
  'EN_JUEGO',
];

export const esReubicable = (estado: EstadoDeReserva): boolean =>
  REUBICABLES.includes(estado);

/** Se reubica mientras dure el turno: al terminar ya no hay horario que mantener. */
export const turnoSigueEnPie = (fin: Date, ahora: Date): boolean => ahora < fin;

/** Por qué la reserva pasa a otra cancha: obligatorio, de 10 a 300 caracteres. */
export function motivoDeReubicacion(texto: string | undefined): string {
  const motivo = texto?.trim() ?? '';
  if (motivo.length < MOTIVO_MINIMO || motivo.length > MOTIVO_MAXIMO) {
    throw new ValorInvalidoError(
      `Escribe un motivo de ${MOTIVO_MINIMO} a ${MOTIVO_MAXIMO} caracteres.`,
    );
  }
  return motivo;
}

/** La cancha a la que pasa la reserva: una de las que se ofrecen. */
export function canchaDeDestino(id: number | undefined): number {
  if (id === undefined || !Number.isInteger(id) || id < 1)
    throw new ValorInvalidoError('Elige la cancha a la que pasa la reserva.');
  return id;
}
