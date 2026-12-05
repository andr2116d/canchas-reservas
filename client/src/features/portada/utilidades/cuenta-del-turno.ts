import type { TarifaDelClub } from "@/compartido/club/servicios/club";
import { dividirEntre } from "@/compartido/club/utilidades/precio-por-persona";

export type FranjaDelPrecio = "DIA" | "NOCHE";

/** Lo que cuesta un turno completo y lo que pone cada uno; el adelanto es el que calculó el server. */
export interface CuentaDelTurno {
  precio: string;
  porPersona: string;
  adelanto: string | null;
  adelantoPorPersona: string | null;
}

const MINIMO_DE_JUGADORES = 2;
const MAXIMO_DE_JUGADORES = 30;

/** Cuántos pueden dividir el turno en la calculadora: de 2 a 30. */
export const jugadoresPermitidos = (jugadores: number) => Math.min(MAXIMO_DE_JUGADORES, Math.max(MINIMO_DE_JUGADORES, jugadores));

/** El turno de una franja dividido entre los que juegan, con el adelanto para separarlo. */
export function cuentaDelTurno(tarifa: TarifaDelClub, franja: FranjaDelPrecio, jugadores: number): CuentaDelTurno {
  const precio = franja === "DIA" ? tarifa.precioDia : tarifa.precioNoche;
  const adelanto = franja === "DIA" ? tarifa.adelantoDia : tarifa.adelantoNoche;
  return {
    precio,
    porPersona: dividirEntre(precio, jugadores),
    adelanto,
    adelantoPorPersona: adelanto && dividirEntre(adelanto, jugadores),
  };
}
