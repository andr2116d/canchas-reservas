import type {
  DecisionDeCancelacion,
  ReservaParaCancelar,
} from '../dominio/cancelacion-del-jugador';

export const REGISTRO_DE_CANCELACIONES = Symbol('REGISTRO_DE_CANCELACIONES');

/** Las reservas que su titular cancela, una solicitud a la vez por reserva. */
export interface RegistroDeCancelaciones {
  /** La reserva del titular; una ajena o inexistente no aparece. */
  delTitular(
    titularId: number,
    codigo: string,
  ): Promise<ReservaParaCancelar | undefined>;

  /**
   * Vuelve a leer la reserva bloqueada, aplica `decidir` y, en la misma operación, la deja
   * cancelada con su compensación. Lanza ReservaNoEncontradaError si no es del titular.
   */
  cancelar(
    titularId: number,
    codigo: string,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ): Promise<DecisionDeCancelacion>;
}
