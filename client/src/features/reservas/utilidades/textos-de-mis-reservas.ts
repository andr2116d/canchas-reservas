import type { EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";

/** Cómo ve el jugador cada estado de su reserva. */
export const NOMBRE_PARA_EL_JUGADOR: Record<EstadoDeReserva, string> = {
  PENDIENTE_DE_PAGO: "Pendiente de pago",
  PENDIENTE_DE_VALIDACION: "Pendiente de validación",
  CONFIRMADA: "Confirmada",
  EN_JUEGO: "En juego",
  EXPIRADA: "Expirada",
  CANCELADA: "Cancelada",
  AUSENTE: "Ausente",
  FINALIZADA: "Finalizada",
};

const ESPERAN_EL_TURNO: readonly EstadoDeReserva[] = ["PENDIENTE_DE_PAGO", "PENDIENTE_DE_VALIDACION", "CONFIRMADA", "EN_JUEGO"];

/** En el historial, una reserva que aún espera su turno es una que el local no cerró. */
export const quedaPorCerrar = (estado: EstadoDeReserva) => ESPERAN_EL_TURNO.includes(estado);

const PARTES = new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const sinPunto = (texto: string) => texto.replace(".", "");

/** Una fecha `AAAA-MM-DD` del local para el calendario de la tarjeta: «dom», «29», «nov». */
export function partesDelDia(fecha: string): { semana: string; dia: string; mes: string } {
  const partes = PARTES.formatToParts(new Date(`${fecha}T00:00:00Z`));
  const parte = (tipo: Intl.DateTimeFormatPartTypes) => sinPunto(partes.find((p) => p.type === tipo)?.value ?? "");
  return { semana: parte("weekday"), dia: parte("day"), mes: parte("month") };
}

// El mismo tope que la API: una página más allá no tendría reservas.
const MAXIMA_PAGINA = 100_000;

/** La página del historial que llega en la dirección; si no sirve, la primera. */
export function leerPaginaDelHistorial(texto: string | string[] | undefined): number {
  const numero = typeof texto === "string" && /^\d{1,6}$/.test(texto) ? Number(texto) : 1;
  return numero >= 1 && numero <= MAXIMA_PAGINA ? numero : 1;
}
