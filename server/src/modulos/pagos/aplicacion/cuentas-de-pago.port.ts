import type {
  AperturaDelCobro,
  ResultadoDelCobro,
  SituacionDelPago,
} from '../dominio/apertura-del-cobro';
import type { ObjetivoDelPago } from '../dominio/plan-de-pago';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type {
  CobroSinRespuesta,
  Pagador,
  RespuestaDeLaPasarela,
} from './pasarela-de-pagos.port';

export const CUENTAS_DE_PAGO = Symbol('CUENTAS_DE_PAGO');

/** Un rango de la regla de cancelación que guardó la reserva. */
export interface RangoDeLaRegla {
  desdeHoras: number;
  porcentaje: number;
  ofreceCredito: boolean;
}

/** Lo que se muestra antes de pagar: la reserva, lo pagado, el crédito y su regla. */
export interface ReservaParaPagar extends SituacionDelPago {
  codigo: string;
  /** La versión de los términos que aceptó la cuenta; vacía si es anterior al cambio. */
  versionDeLaCuenta: string | null;
  /** El correo de la cuenta, que piden los tokens de la pasarela. */
  correo: string;
  regla: RangoDeLaRegla[];
}

/** Lo que dejó guardado la apertura: el cobro por pedir, si hace falta, y a quién avisar. */
export interface AperturaGuardada {
  apertura: AperturaDelCobro;
  titularId: number;
  intentoId: number | null;
  pagador: Pagador;
}

/** Un cobro con tarjeta que espera la verificación del banco, listo para volver a pedirlo. */
export interface CobroPorAutenticar {
  intentoId: number;
  titularId: number;
  monto: Monto;
  pagador: Pagador;
}

/** Un pedido del titular sobre su reserva, con su hora. */
export interface PedidoSobreLaReserva {
  titularId: number;
  codigo: string;
  ahora: Date;
}

type DecidirResultado = (
  situacion: SituacionDelPago,
  cobro: { objetivo: ObjetivoDelPago; monto: Monto },
) => ResultadoDelCobro;

export interface CobroResuelto {
  codigo: string;
  titularId: number;
  estado: ResultadoDelCobro['estado'];
  aprobado: boolean;
  mensaje: string | null;
}

/** Los pagos en línea de las reservas, cada operación con la reserva bloqueada. */
export interface CuentasDePago {
  /** La reserva del titular para pagarla; ajena o inexistente, `undefined`. */
  paraPagar(
    titularId: number,
    codigo: string,
  ): Promise<ReservaParaPagar | undefined>;

  /**
   * Lee la reserva del titular, aplica `decidir` y guarda en la misma operación la aceptación,
   * el crédito usado y el cobro en curso (o la reserva confirmada). Ajena o inexistente: 404.
   */
  abrir(
    pedido: { titularId: number; codigo: string; ahora: Date; version: string },
    decidir: (
      situacion: SituacionDelPago,
      correoDeLaCuenta: string,
    ) => AperturaDelCobro,
  ): Promise<AperturaGuardada>;

  /** Guarda la respuesta de un cobro en curso; si ya se resolvió, devuelve lo guardado. */
  resolver(
    intentoId: number,
    respuesta: RespuestaDeLaPasarela & { ahora: Date },
    decidir: DecidirResultado,
  ): Promise<CobroResuelto>;

  /** Deja el cobro en curso esperando que quien paga verifique la tarjeta con su banco. */
  esperarAutenticacion(intentoId: number, ahora: Date): Promise<void>;

  /**
   * Toma una sola vez el cobro de la reserva que espera la verificación, si empezó después de
   * `vigenteDesde`. Sin uno así responde 409; ajena o inexistente, 404.
   */
  tomarAutenticacion(
    pedido: PedidoSobreLaReserva & { vigenteDesde: Date },
  ): Promise<CobroPorAutenticar>;

  /** Da por rechazado el cobro que espera la verificación y aún no se volvió a pedir. Sin él: 409. */
  dejarAutenticacion(
    pedido: PedidoSobreLaReserva,
    mensaje: string,
    decidir: DecidirResultado,
  ): Promise<CobroResuelto>;

  /** Los cobros que siguen en curso desde antes de `antesDe`, con la hora en que empezaron. */
  cobrosSinRespuesta(antesDe: Date): Promise<CobroSinRespuesta[]>;
}
