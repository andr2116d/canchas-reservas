import {
  diasHabilesRestantes,
  fechaTrasDiasHabiles,
} from '../../../compartido/dominio/dias-habiles';

/** Lo que promete la política de cancelaciones: devolver en 15 días hábiles como máximo. */
export const DIAS_HABILES_PARA_DEVOLVER = 15;

/** Hasta qué fecha de Lima hay que devolver y cuántos días hábiles quedan desde `hoy`. */
export function plazoDeDevolucion(canceladaEn: Date, hoy: string) {
  const devolverHasta = fechaTrasDiasHabiles(
    canceladaEn,
    DIAS_HABILES_PARA_DEVOLVER,
  );
  return {
    devolverHasta,
    diasHabilesRestantes: diasHabilesRestantes(hoy, devolverHasta),
  };
}
