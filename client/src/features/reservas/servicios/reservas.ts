import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";

/** Hasta qué momento (incluido) rige un rango de la regla de cancelación para este turno. */
export interface PlazoDeCancelacion {
  hasta: string;
  porcentaje: number;
  ofreceCredito: boolean;
}

/** Material del local que se puede pedir que tengan listo, con su precio por unidad perdida o rota. */
export interface AdicionalOfrecido {
  id: number;
  nombre: string;
  descripcion: string | null;
  precio: string;
}

export interface CanchaDeLaReserva {
  nombre: string;
  tipo: TipoDeCancha;
  tieneIluminacion: boolean;
}

/** Lo que se ve antes de separar el turno, con las reglas vigentes. */
export interface ResumenDeReserva {
  cancha: CanchaDeLaReserva & { id: number };
  fecha: string;
  desde: string;
  hasta: string;
  inicio: string;
  precio: string;
  adelanto: string;
  porcentajeDeAdelanto: number;
  minutosDeRetencion: number;
  plazos: PlazoDeCancelacion[];
  adicionales: AdicionalOfrecido[];
}

export type { EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";

/** Una reserva propia, con la hora del server para medir cuánto falta. */
export interface MiReserva {
  codigo: string;
  estado: EstadoDeReserva;
  cancha: CanchaDeLaReserva;
  fecha: string;
  desde: string;
  hasta: string;
  inicio: string;
  precio: string;
  adelanto: string;
  porcentajeDeAdelanto: number;
  venceEn: string | null;
  ahora: string;
  proximoCambio: string | null;
  plazos: PlazoDeCancelacion[];
  adicionales: { nombre: string; precio: string }[];
  pagos: PagoDeMiReserva[];
  pagado: string;
  /** Vacío si ya no se cobra: la reserva se canceló, venció o no se presentó. */
  saldo: string | null;
  cargoPorMaterial: CargoPorMaterial | null;
  /** Solo si no se presentó: lo retenido y lo que le corresponde devolver. */
  ausencia: { retenido: string; porDevolver: string } | null;
  acciones: AccionDelJugador[];
  /** Si se canceló: cuándo, lo retenido y lo que se devuelve, que atiende recepción. */
  cancelacion: {
    canceladaEn: string;
    retenido: string;
    compensacion: { forma: FormaDeDevolucion; importe: string; estado: "PENDIENTE" } | null;
  } | null;
}

export type FormaDeDevolucion = "DINERO" | "CREDITO";

/** Lo que pasaría al cancelar ahora, con la regla que guardó la reserva. */
export interface PrevisionDeCancelacion {
  pagado: string;
  desdeHoras: number;
  porcentaje: number;
  /** Cómo puede recibir lo que se devuelve; vacío si no hay nada que devolver. */
  formas: FormaDeDevolucion[];
  devolucionDelAnticipo: string;
  excedente: string;
  retenido: string;
  totalADevolver: string;
}

/** Lo que el server permite hacer con la reserva; la pantalla muestra solo lo que ya existe. */
export type AccionDelJugador = "PAGAR_ADELANTO" | "CANCELAR";

export type MetodoDePago = "EFECTIVO" | "YAPE" | "PLIN";

export interface PagoDeMiReserva {
  concepto: "ADELANTO" | "SALDO" | "MATERIAL";
  monto: string;
  metodo: MetodoDePago;
  fecha: string;
}

/** El material perdido o roto al devolverlo: cuánto, por qué y si ya se pagó. */
export interface CargoPorMaterial {
  total: string;
  estado: "POR_PAGAR" | "NO_ACEPTADO" | "PAGADO";
  materiales: { nombre: string; unidades: number; precioPorUnidad: string; subtotal: string }[];
}

/** Una reserva en «Mis reservas». */
export interface ReservaEnMiLista {
  codigo: string;
  estado: EstadoDeReserva;
  cancha: CanchaDeLaReserva;
  fecha: string;
  desde: string;
  hasta: string;
  precio: string;
  saldo: string;
}

/** Próximas e historial, con la hora del server y cuándo cambia sola la lista. */
export interface MisReservas {
  proximas: ReservaEnMiLista[];
  historial: { reservas: ReservaEnMiLista[]; total: number; pagina: number; porPagina: number };
  ahora: string;
  proximoCambio: string | null;
}

/** El turno elegido, los montos que se mostraron y el material pedido. */
export interface PedidoDeReserva {
  canchaId: number;
  fecha: string;
  desde: string;
  precio: string;
  adelanto: string;
  adicionales: number[];
}
