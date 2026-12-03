export const AVISOS_DE_PAGO = Symbol('AVISOS_DE_PAGO');

/** Los avisos que deja un pago en línea. */
export interface AvisosDePago {
  /** Al titular, a recepción y a administración, cuando la reserva quedó confirmada. */
  reservaPagada(codigo: string, titularId: number): Promise<void>;

  /** A su titular, cuando el plazo venció sin completar el adelanto. */
  reservaVencida(codigo: string, titularId: number): Promise<void>;

  /** A su titular, cuando se le devolvió lo pagado en línea. */
  pagoDevuelto(codigo: string, titularId: number): Promise<void>;
}
