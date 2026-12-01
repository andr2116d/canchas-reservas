/** Una reserva que impide el cambio, con la cancha en que está. */
export interface ReservaQueImpide {
  canchaId: number;
  inicio: Date;
  fin: Date;
  titular: string;
}

/**
 * Al escribir, con la cancha bloqueada, aparecieron reservas que impiden el
 * cambio: llegaron mientras se revisaba. El caso de uso lo explica a quien lo pidió.
 */
export class ReservasQueImpidenError extends Error {
  constructor(readonly reservas: ReservaQueImpide[]) {
    super('La cancha tiene reservas que impiden el cambio.');
  }
}
