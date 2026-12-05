import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";

/** Jugadores en cancha de cada tipo: cinco o siete por equipo. */
export const JUGADORES: Record<TipoDeCancha, number> = { FUTBOL_5: 10, FUTBOL_7: 14 };

/** Un monto dividido entre varias personas, redondeado hacia arriba al céntimo para que alcance. */
export function dividirEntre(monto: string, personas: number): string {
  const centimos = Math.round(Number(monto) * 100);
  const porPersona = Math.ceil(centimos / personas);
  return `${Math.floor(porPersona / 100)}.${String(porPersona % 100).padStart(2, "0")}`;
}

/** Cuánto pone cada jugador si el turno se divide entre todos los que entran en la cancha. */
export const precioPorPersona = (precio: string, tipo: TipoDeCancha): string => dividirEntre(precio, JUGADORES[tipo]);
