import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";

/** Cuánto dura un turno en un tipo de cancha con tarifa. */
export interface TurnoDelTipo {
  tipo: TipoDeCancha;
  horas: number;
}

/** Cuántas horas son esos turnos seguidos en cada tipo, o nada si ningún tipo tiene tarifa. */
export function horasDelTope(turnos: number, tipos: TurnoDelTipo[]): string | undefined {
  if (tipos.length === 0) return undefined;
  return tipos.map(({ tipo, horas }) => `${turnos * horas} h en ${NOMBRE_DEL_TIPO[tipo].toLowerCase()}`).join(" · ");
}
