export const ESTADOS_DE_RESERVA = ["PENDIENTE_DE_PAGO", "PENDIENTE_DE_VALIDACION", "CONFIRMADA", "EN_JUEGO", "EXPIRADA", "CANCELADA", "AUSENTE", "FINALIZADA"] as const;
export type EstadoDeReserva = (typeof ESTADOS_DE_RESERVA)[number];

/** El color de la etiqueta de cada estado, el mismo en la agenda y en las reservas del jugador. */
export const COLOR_DEL_ESTADO: Record<EstadoDeReserva, string> = {
  PENDIENTE_DE_PAGO: "bg-[#fbf1dc] text-[#7a4d00]",
  PENDIENTE_DE_VALIDACION: "bg-[#e6eefb] text-[#1d4fa3]",
  CONFIRMADA: "bg-[#e3f2e8] text-[#1f7a4d]",
  EN_JUEGO: "bg-cancha text-capitan",
  EXPIRADA: "bg-tiza text-grava",
  CANCELADA: "bg-error-fondo text-error",
  AUSENTE: "bg-error-fondo text-error",
  FINALIZADA: "bg-tiza text-grava",
};
