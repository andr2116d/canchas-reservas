import type {
  DecisionDeCancelacion,
  ReservaParaCancelar,
} from '../dominio/cancelacion-del-jugador';

export const REGISTRO_DE_CANCELACIONES = Symbol('REGISTRO_DE_CANCELACIONES');

/** La reserva como la ve el personal antes de cancelarla: de quién es, dónde y cuándo. */
export type ReservaParaElPersonal = ReservaParaCancelar & {
  codigo: string;
  titularId: number;
  cliente: string;
  cancha: string;
  fin: Date;
};

/** Las reservas que cancela su titular o el personal, una solicitud a la vez por reserva. */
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

  /** La reserva por su código, de cualquier titular, para el personal. */
  buscar(codigo: string): Promise<ReservaParaElPersonal | undefined>;

  /** Como `cancelar`, pero la cancela el personal: de cualquier titular, que se devuelve para avisarle. */
  cancelarEnRecepcion(
    codigo: string,
    canceladaPorId: number,
    canceladaEn: Date,
    decidir: (reserva: ReservaParaCancelar) => DecisionDeCancelacion,
  ): Promise<{ decision: DecisionDeCancelacion; titularId: number }>;
}
