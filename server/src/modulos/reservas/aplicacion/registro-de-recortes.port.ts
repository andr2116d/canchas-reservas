import type {
  DecisionDeRecorte,
  ReservaParaRecortar,
} from '../dominio/recorte-de-turnos';

export const REGISTRO_DE_RECORTES = Symbol('REGISTRO_DE_RECORTES');

/** Resultado de guardar un recorte en una transacción atómica. */
export interface RecorteGuardado {
  recorteId: number;
  titularId: number;
  decision: DecisionDeRecorte;
}

/** Lee y recorta una reserva con la fila bloqueada: dos recortes o cancelaciones a la vez no chocan. */
export interface RegistroDeRecortes {
  buscar(codigo: string): Promise<ReservaParaRecortar | undefined>;
  recortar(
    codigo: string,
    personalId: number,
    recortadaEn: Date,
    decidir: (reserva: ReservaParaRecortar) => DecisionDeRecorte,
  ): Promise<RecorteGuardado>;
}
