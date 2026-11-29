import type {
  Cierre,
  ReservaParaFinalizar,
} from '../dominio/finalizacion-del-turno';

export const REGISTRO_DE_FINALIZACION = Symbol('REGISTRO_DE_FINALIZACION');

/** Lee la reserva y la cierra con la reserva bloqueada: dos cierres a la vez dejan uno solo. */
export interface RegistroDeFinalizacion {
  buscar(codigo: string): Promise<ReservaParaFinalizar | undefined>;
  registrar(
    codigo: string,
    autor: number,
    decidir: (reserva: ReservaParaFinalizar) => Cierre,
  ): Promise<Cierre>;
}
