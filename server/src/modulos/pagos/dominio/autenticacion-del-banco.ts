// El token de la pasarela vence a los 5 minutos: después ya no se puede volver a pedir el cobro.
export const MINUTOS_PARA_AUTENTICAR = 6;

/** Desde cuándo un cobro que espera la verificación del banco todavía se puede reenviar. */
export function autenticacionVigenteDesde(ahora: Date): Date {
  return new Date(ahora.getTime() - MINUTOS_PARA_AUTENTICAR * 60_000);
}
