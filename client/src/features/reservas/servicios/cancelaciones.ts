import type { EstadoDeCompensacion, FormaDeDevolucion, PrevisionDeCancelacion } from "@/compartido/reservas/cancelacion";
import type { MetodoDelLocal, ReservaEnMiLista } from "./reservas";

export type MotivoDeCancelacion = "A_PEDIDO_DEL_CLIENTE" | "FALLA_DEL_LOCAL";

/** La previsión que ve el personal, con la reserva que va a cancelar. */
export interface PrevisionEnRecepcion extends PrevisionDeCancelacion {
  reserva: { codigo: string; cliente: string; cancha: string; fecha: string; desde: string; hasta: string };
}

export interface ClienteParaLlamar {
  nombre: string;
  celular: string | null;
}

/** Lo pendiente por devolver o acreditar de una cancelación o de un recorte de turnos. */
export interface CompensacionPendiente {
  /** Presente cuando viene de quitar los últimos turnos de la reserva. */
  recorteId?: number;
  /** Presente cuando viene de lo pagado por encima del adelanto en una ausencia. */
  ausenciaId?: number;
  codigo: string;
  cliente: ClienteParaLlamar;
  cancha: string;
  inicio: string;
  fin: string;
  motivo: MotivoDeCancelacion;
  canceladaEn: string;
  forma: FormaDeDevolucion;
  importe: string;
  entregado: string;
  pendiente: string;
  estado: EstadoDeCompensacion;
  metodoDelPago: MetodoDelLocal | null;
  /** Fecha de Lima en que vence el plazo de 15 días hábiles para devolver. */
  devolverHasta: string;
  /** 0 el día que vence y negativo si ya venció. */
  diasHabilesRestantes: number;
}

/** Una reserva por jugar que una emergencia dejó sin cancha. */
export interface ReservaAfectada {
  codigo: string;
  estado: "PENDIENTE_DE_PAGO" | "CONFIRMADA";
  cliente: ClienteParaLlamar;
  cancha: string;
  inicio: string;
  fin: string;
  bloqueo: { motivo: string; inicio: string; fin: string };
}

/** Un cliente encontrado y sus reservas por jugar. */
export interface ClienteConReservas {
  cliente: { nombre: string; tipoDocumento: string; numeroDocumento: string; tieneCuenta: boolean };
  proximas: ReservaEnMiLista[];
}
