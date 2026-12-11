import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";

import type { EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";

export { ESTADOS_DE_RESERVA, type EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";

/** Cómo llama el personal a cada estado: distingue lo que falta pagar de lo que falta validar. */
export const NOMBRE_DEL_ESTADO: Record<EstadoDeReserva, string> = {
  PENDIENTE_DE_PAGO: "Por pagar",
  PENDIENTE_DE_VALIDACION: "Por validar",
  CONFIRMADA: "Confirmada",
  EN_JUEGO: "En juego",
  EXPIRADA: "Expirada",
  CANCELADA: "Cancelada",
  AUSENTE: "Ausente",
  FINALIZADA: "Finalizada",
};

export type AccionDeLaAgenda = "CHECK_IN" | "MARCAR_AUSENTE" | "CORREGIR_AUSENCIA" | "FINALIZAR" | "CANCELAR" | "QUITAR_TURNOS" | "CONTINUAR_TURNO" | "REUBICAR" | "GESTIONAR_MATERIAL";

export interface CanchaDeLaAgenda {
  id: number;
  nombre: string;
  tipo: TipoDeCancha;
}

export interface TurnoDeLaAgenda {
  codigo: string;
  estado: EstadoDeReserva;
  desde: string;
  hasta: string;
  cancha: CanchaDeLaAgenda;
  cliente: { nombre: string; celular: string | null };
  precio: string;
  adelanto: string;
  pagado: string;
  saldo: string;
  pagada: boolean;
  venceEn: string | null;
  /** Confirmada y ya pasó la tolerancia de llegada: se puede marcar ausente. */
  sinLlegar: boolean;
  /** Hizo check-in antes de su hora: hasta el inicio se muestra que llegó, no que juega. */
  llegoEn: string | null;
  minutosPendienteDeCierre: number | null;
  cargoRechazado: string | null;
  acciones: AccionDeLaAgenda[];
}

export interface AgendaDelDia {
  fecha: string;
  hoy: string;
  ultimaFecha: string;
  ahora: string;
  proximoCambio: string | null;
  canchas: CanchaDeLaAgenda[];
  conteos: Record<EstadoDeReserva, number>;
  turnos: TurnoDeLaAgenda[];
}
