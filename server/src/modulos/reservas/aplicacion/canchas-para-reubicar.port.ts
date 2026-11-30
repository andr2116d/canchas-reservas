import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';

export const CANCHAS_PARA_REUBICAR = Symbol('CANCHAS_PARA_REUBICAR');

/** El turno de la reserva que se quiere pasar a otra cancha: su tipo, su día y sus horas. */
export interface TurnoParaReubicar {
  tipo: TipoDeCancha;
  fecha: string;
  desde: string;
  hasta: string;
}

/** Por qué una cancha operativa del tipo no sirve en ese horario. */
export type MotivoDeNoDisponible = 'OCUPADA' | 'EN_MANTENIMIENTO' | 'SIN_LUZ';

export interface CanchaParaElTurno {
  id: number;
  nombre: string;
  tieneIluminacion: boolean;
  /** Vacío si está libre durante todo el turno, aunque ya haya empezado. */
  noDisponible: MotivoDeNoDisponible | null;
}

export interface CanchasDelTurno {
  /** El turno llega a la noche: una cancha sin luz no sirve. */
  necesitaLuz: boolean;
  /** Las canchas operativas del tipo, con la actual incluida, cada una libre o con su motivo. */
  canchas: CanchaParaElTurno[];
}

/**
 * Lo que las reservas leen de la disponibilidad para reubicar: las mismas reglas que ve el
 * jugador (operativa, sin bloqueo que toque el turno, con luz de noche y sin otra reserva).
 */
export interface CanchasParaReubicar {
  delTurno(turno: TurnoParaReubicar): Promise<CanchasDelTurno>;
}
