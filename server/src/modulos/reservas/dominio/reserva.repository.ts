import type { EstadoQueOcupa } from '../../../compartido/dominio/reserva-que-ocupa';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type { TipoDeCancha } from '../../../compartido/dominio/tipo-de-cancha';
import type { RangoDeCancelacion } from '../../cancelacion/api-cancelacion';
import type { Cobro, MetodoDeUnPago } from '../../../compartido/dominio/cobro';
import type { VentanaDeLlegada } from '../../adelanto/api-adelanto';

export const RESERVA_REPOSITORY = Symbol('RESERVA_REPOSITORY');

export type EstadoDeReserva =
  EstadoQueOcupa | 'EXPIRADA' | 'CANCELADA' | 'AUSENTE' | 'FINALIZADA';

/** Un turno de la reserva por guardar, con su precio y su parte del adelanto. */
export interface TurnoNuevo {
  inicio: Date;
  fin: Date;
  precio: Monto;
  adelanto: Monto;
}

/** Una reserva por guardar, con los montos y la regla de su momento. */
export interface ReservaNueva {
  codigo: string;
  canchaId: number;
  /** La cancha tal como se vio al elegir el turno: al guardar debe seguir así. */
  canchaElegida: { tipo: TipoDeCancha; tieneIluminacion: boolean };
  titularId: number;
  creadaPorId: number;
  inicio: Date;
  fin: Date;
  precio: Monto;
  porcentajeDeAdelanto: number;
  adelanto: Monto;
  reglaDeCancelacionId: number;
  canal: 'WEB' | 'RECEPCION';
  creadaEn: Date;
  venceEn: Date | null;
  cobro?: Cobro;
  adicionalIds: number[];
  /** Sus turnos seguidos: cubren la reserva entera y suman su precio y su adelanto. */
  turnos: TurnoNuevo[];
}

/** Un pago registrado para la reserva. */
export interface PagoDeLaReserva {
  concepto: 'ADELANTO' | 'SALDO' | 'MATERIAL';
  monto: Monto;
  /** En efectivo, lo que se redondeó a favor del cliente; sin él, nada. */
  redondeo?: Monto;
  metodo: MetodoDeUnPago;
  registradoEn: Date;
}

/** El material perdido o roto al devolverlo, y si se aceptó o se cobró el cargo. */
export interface CargoPorMaterialGuardado {
  total: Monto;
  estado: 'SIN_CARGO' | 'PENDIENTE' | 'COBRADO';
  decision: 'ACEPTADO' | 'RECHAZADO' | null;
  materiales: {
    nombre: string;
    unidadesConCargo: number;
    precioPorUnidad: Monto;
    subtotal: Monto;
  }[];
}

/** Cuándo se canceló y cómo se repartió lo pagado. */
export interface CancelacionGuardada {
  canceladaEn: Date;
  devolucionEnDinero: Monto;
  devolucionEnCredito: Monto;
  /** Lo que la pasarela devuelve sola a la tarjeta o al Yape con que se pagó. */
  devolucionPorLaPasarela: Monto;
  /** Lo pagado con crédito que volvió solo al crédito. */
  devolucionAlCredito: Monto;
  retenido: Monto;
  /** Lo ya entregado en dinero. */
  entregado: Monto;
  creditoHabilitado: boolean;
}

/** El último cambio de cancha de la reserva: de dónde vino, cuándo y por qué. */
export interface ReubicacionGuardada {
  canchaAnterior: string;
  reubicadaEn: Date;
  motivo: string;
}

/** Un turno del bloque que conforma la reserva, con su precio, su parte del adelanto y si fue liberado. */
export interface TurnoDeLaReservaGuardada {
  inicio: Date;
  fin: Date;
  precio: Monto;
  adelanto: Monto;
  liberado?: boolean;
}

/** Una reserva guardada, con lo que su titular necesita ver. */
export interface ReservaGuardada {
  codigo: string;
  estado: EstadoDeReserva;
  cancha: { nombre: string; tipo: TipoDeCancha; tieneIluminacion: boolean };
  inicio: Date;
  fin: Date;
  precio: Monto;
  porcentajeDeAdelanto: number;
  adelanto: Monto;
  venceEn: Date | null;
  canal?: ReservaNueva['canal'];
  creadaEn: Date;
  /** Los rangos de la regla de cancelación que regía al crearla. */
  rangos: RangoDeCancelacion[];
  soloConsulta?: boolean;
  adicionales: { nombre: string; precio: Monto }[];
  pagos: PagoDeLaReserva[];
  cargoPorMaterial: CargoPorMaterialGuardado | null;
  cancelacion: CancelacionGuardada | null;
  /** Solo la última: el detalle de cada cambio queda en el historial. */
  reubicacion: ReubicacionGuardada | null;
  /** La ventana de check-in que regía al crearla; sin ella rige la inicial. */
  ventanaDeLlegada?: VentanaDeLlegada | null;
  /** Cada turno seguido del bloque, en orden. */
  turnos?: TurnoDeLaReservaGuardada[];
  /** Lo devuelto o retenido en recortes previos que ya no aplica al saldo actual. */
  descuentoDeRecortes?: Monto;
}

/** Una reserva que pasó a expirada por vencer sin pago: a su titular se le avisa. */
export interface ReservaExpirada {
  codigo: string;
  titularId: number;
}

/** Cuánto puede esperar pago a la vez una cuenta: reservas y, desde la web, turnos en total. */
export interface LimitesDePendientes {
  reservas: number;
  turnos?: number;
}

export type DatosDeReservaInvitada = Omit<ReservaNueva, 'titularId' | 'creadaPorId'>;

export interface AccesoParaSeparar {
  clave: string;
  nombres: string;
  apellidos: string;
  fechaNacimiento: string;
  celular: string;
  versionLegalAceptada: string;
}

export interface InvitadaSeparada {
  codigo: string;
  venceEn: Date;
  expiradas: ReservaExpirada[];
  creada: boolean;
}

/** Puerto de las reservas. */
export interface ReservaRepository {
  /**
   * Guarda la reserva con sus turnos en una operación: expira las vencidas que estorban y
   * respeta los límites de pendientes de pago. Devuelve las que expiró. Lanza
   * TurnoNoDisponibleError, LimiteDePendientesError, TurnosPendientesError o CodigoRepetidoError.
   */
  crear(
    reserva: ReservaNueva,
    limites: LimitesDePendientes,
  ): Promise<ReservaExpirada[]>;

  crearInvitada(
    reserva: DatosDeReservaInvitada,
    acceso: AccesoParaSeparar,
    limites: LimitesDePendientes,
  ): Promise<InvitadaSeparada>;

  /** Pasa a expiradas las pendientes de pago que vencieron hasta `ahora` y las devuelve. */
  expirarVencidas(ahora: Date): Promise<ReservaExpirada[]>;

  /** Solo si la reserva es de esa persona. */
  delTitular(
    titularId: number,
    codigo: string,
    incluirVinculadas?: boolean,
  ): Promise<ReservaGuardada | undefined>;
}
