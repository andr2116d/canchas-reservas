import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { EstadoDeCompensacion, FormaDeDevolucion } from "@/compartido/reservas/cancelacion";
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

/** Cada turno seguido de la reserva con su precio y su parte del adelanto. */
export interface TurnoDelResumen {
  desde: string;
  hasta: string;
  precio: string;
  adelanto: string;
}

/** Otra cancha del mismo tipo libre durante todo el rango pedido. */
export interface OtraCanchaLibre {
  id: number;
  nombre: string;
}

/** Lo que se ve antes de separar el turno, con las reglas vigentes. */
export interface ResumenDeReserva {
  cancha: CanchaDeLaReserva & { id: number };
  fecha: string;
  desde: string;
  hasta: string;
  inicio: string;
  turnos?: TurnoDelResumen[];
  precio: string;
  adelanto: string;
  porcentajeDeAdelanto: number;
  minutosDeRetencion: number;
  plazos: PlazoDeCancelacion[];
  adicionales: AdicionalOfrecido[];
}

export type { EstadoDeReserva } from "@/compartido/reservas/estado-de-reserva";

export type TurnoDeMiReserva = TurnoDelResumen & { liberado?: true };

/** Una reserva propia, con la hora del server para medir cuánto falta. */
export interface MiReserva {
  soloConsulta?: boolean;
  codigo: string;
  estado: EstadoDeReserva;
  cancha: CanchaDeLaReserva;
  fecha: string;
  desde: string;
  hasta: string;
  inicio: string;
  turnos?: TurnoDeMiReserva[];
  precio: string;
  adelanto: string;
  porcentajeDeAdelanto: number;
  venceEn: string | null;
  /** Desde y hasta cuándo se hace el check-in, con la ventana que guardó la reserva. */
  llegada: { desde: string; hasta: string };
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
  /** Si recepción la pasó a otra cancha por una falla del local: de cuál, desde cuándo y por qué. */
  reubicacion: { canchaAnterior: string; reubicadaEn: string; motivo: string } | null;
  /** Si se canceló: cuándo, lo retenido y lo que se devuelve, que atiende recepción. */
  cancelacion: {
    canceladaEn: string;
    retenido: string;
    /** Lo que la pasarela devuelve sola a la tarjeta o al Yape con que se pagó. */
    devueltoASusMedios: string;
    /** Lo pagado con crédito, que volvió solo al crédito. */
    devueltoAlCredito: string;
    compensacion: { forma: FormaDeDevolucion; importe: string; entregado: string; pendiente: string; estado: EstadoDeCompensacion } | null;
  } | null;
}

export type { FormaDeDevolucion, PrevisionDeCancelacion } from "@/compartido/reservas/cancelacion";

/** Lo que el server permite hacer con la reserva; la pantalla muestra solo lo que ya existe. */
export type AccionDelJugador = "PAGAR_ADELANTO" | "CANCELAR";

/** Cómo se cobra en el local; en línea se paga con tarjeta o Yape, y también con crédito. */
export type MetodoDelLocal = "EFECTIVO" | "YAPE" | "PLIN";
export type MetodoDePago = MetodoDelLocal | "TARJETA" | "CREDITO" | "BILLETERA";

export interface PagoDeMiReserva {
  concepto: "ADELANTO" | "SALDO" | "MATERIAL";
  monto: string;
  /** Solo en efectivo con céntimos sueltos: lo que se redondeó a favor del jugador. */
  redondeo?: string;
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
  turnos?: number;
  precio: string;
  adelanto: string;
  adicionales: number[];
}
