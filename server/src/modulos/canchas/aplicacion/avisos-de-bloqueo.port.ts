export const AVISOS_DE_BLOQUEO = Symbol('AVISOS_DE_BLOQUEO');

export interface ReservaAfectadaParaAviso {
  codigo: string;
  titularId: number;
}

/** Avisos que se disparan al guardar un bloqueo por emergencia que afecta reservas. */
export interface AvisosDeBloqueo {
  emergenciaEnReservas(reservas: ReservaAfectadaParaAviso[]): Promise<void>;
}
