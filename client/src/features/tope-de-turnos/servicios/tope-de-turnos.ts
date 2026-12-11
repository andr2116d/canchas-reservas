/** El tope que rige, la versión sobre la que se edita y quién lo guardó (vacíos si es el de por defecto). */
export interface TopeConsultado {
  turnos: number;
  version: number | null;
  guardadaEn: string | null;
  guardadaPor: string | null;
}
