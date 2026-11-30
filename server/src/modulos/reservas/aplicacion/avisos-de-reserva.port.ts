export const AVISOS_DE_RESERVA = Symbol('AVISOS_DE_RESERVA');

/** Avisa lo que pasa con las reservas. Si el aviso falla, la reserva sigue en pie. */
export interface AvisosDeReserva {
  /** A recepción y a administración, con el código de la reserva. */
  nuevaReserva(codigo: string): Promise<void>;

  /** A su titular, cuando la reserva venció sin pago. */
  reservaVencida(codigo: string, titularId: number): Promise<void>;

  /** A su titular, cuando recepción marcó que no se presentó. */
  reservaAusente(codigo: string, titularId: number): Promise<void>;

  /** A su titular, cuando recepción pasó su reserva a otra cancha por una falla del local. */
  reservaReubicada(codigo: string, titularId: number): Promise<void>;

  /** A su titular, cuando el personal canceló su reserva. */
  reservaCancelada(codigo: string, titularId: number): Promise<void>;

  /** A recepción y a administración, cuando el titular canceló y hay algo que devolver o acreditar. */
  cancelacionConDevolucion(codigo: string): Promise<void>;
}
