/**
 * Copias de hojas que recibe un mismo correo en 24 horas. Más allá, la hoja se registra y se
 * puede imprimir, pero no se reenvía: así el libro, que es público, no sirve para inundar un buzón.
 */
export const COPIAS_POR_CORREO = 3;
const HORAS_DE_LAS_COPIAS = 24;

/** Hojas en una hora con las que se avisa a administración de un pico, por si es un abuso. */
export const HOJAS_DE_UN_PICO = 20;
const HORAS_DEL_PICO = 1;

const UNA_HORA = 60 * 60 * 1000;

/** Desde cuándo se cuentan las hojas para el tope de copias y para el pico. */
export function ventanasDelLibro(ahora: Date) {
  return {
    copiasDesde: new Date(ahora.getTime() - HORAS_DE_LAS_COPIAS * UNA_HORA),
    picoDesde: new Date(ahora.getTime() - HORAS_DEL_PICO * UNA_HORA),
  };
}
