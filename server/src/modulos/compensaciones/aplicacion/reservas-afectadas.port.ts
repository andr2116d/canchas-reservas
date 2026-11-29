export const RESERVAS_AFECTADAS = Symbol('RESERVAS_AFECTADAS');

/** Una reserva por jugar que se cruza con un bloqueo de emergencia de su cancha. */
export interface ReservaAfectada {
  codigo: string;
  estado: 'PENDIENTE_DE_PAGO' | 'CONFIRMADA';
  cliente: { nombre: string; celular: string | null };
  cancha: string;
  inicio: Date;
  fin: Date;
  /** El personal ve el motivo del bloqueo; el jugador, nunca. */
  bloqueo: { motivo: string; inicio: Date; fin: Date };
}

/** Las reservas que una emergencia dejó sin cancha, para cancelarlas por falla del local. */
export interface ReservasAfectadas {
  porEmergencia(ahora: Date): Promise<ReservaAfectada[]>;
}
