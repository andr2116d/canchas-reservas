import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { EstadoDeReserva } from './reserva.repository';

const MOTIVO_MINIMO = 10;
const MOTIVO_MAXIMO = 300;

/**
 * El titular no llegó: la reserva sigue confirmada y ya terminó su tolerancia de llegada.
 * El sistema no la marca solo; recepción decide.
 */
export function sinLlegar(
  estado: EstadoDeReserva,
  finDeLaTolerancia: Date,
  ahora: Date,
): boolean {
  return estado === 'CONFIRMADA' && ahora > finDeLaTolerancia;
}

/** Por qué administración corrige una ausencia: obligatorio, de 10 a 300 caracteres. */
export function motivoDeCorreccion(texto: string | undefined): string {
  const motivo = texto?.trim() ?? '';
  if (motivo.length < MOTIVO_MINIMO || motivo.length > MOTIVO_MAXIMO) {
    throw new ValorInvalidoError(
      `Escribe un motivo de ${MOTIVO_MINIMO} a ${MOTIVO_MAXIMO} caracteres.`,
    );
  }
  return motivo;
}
