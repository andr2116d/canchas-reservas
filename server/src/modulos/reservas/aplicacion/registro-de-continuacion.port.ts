import type { Cobro } from '../../../compartido/dominio/cobro';
import type { TurnoContiguo } from '../../disponibilidad/api-disponibilidad';
import type { ReservaExpirada } from '../dominio/reserva.repository';

export const REGISTRO_DE_CONTINUACION = Symbol('REGISTRO_DE_CONTINUACION');

export interface ReservaParaContinuar {
  codigo: string;
  estado: string;
  inicio: Date;
  fin: Date;
  canchaId: number;
  titularTieneDocumento: boolean;
  tolerancia: number;
  horarioId: number | null;
  tarifaId: number | null;
}

export interface DecisionDeContinuacion {
  turno: TurnoContiguo;
  cobro: Cobro;
  ahora: Date;
}

export interface RegistroDeContinuacion {
  buscar(codigo: string): Promise<ReservaParaContinuar | undefined>;
  continuar(
    codigo: string,
    personalId: number,
    decidir: (reserva: ReservaParaContinuar) => DecisionDeContinuacion,
  ): Promise<DecisionDeContinuacion & { expiradas: ReservaExpirada[] }>;
}
