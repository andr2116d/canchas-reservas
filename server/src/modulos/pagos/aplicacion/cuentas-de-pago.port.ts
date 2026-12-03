import type {
  AperturaDelCobro,
  ResultadoDelCobro,
  SituacionDelPago,
} from '../dominio/apertura-del-cobro';
import type { ObjetivoDelPago } from '../dominio/plan-de-pago';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type { Pagador, RespuestaDeLaPasarela } from './pasarela-de-pagos.port';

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
  regla: RangoDeLaRegla[];
}

/** Lo que dejó guardado la apertura: el cobro por pedir, si hace falta, y a quién avisar. */
export interface AperturaGuardada {
  apertura: AperturaDelCobro;
  titularId: number;
  intentoId: number | null;
  pagador: Pagador;
}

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
    decidir: (situacion: SituacionDelPago) => AperturaDelCobro,
  ): Promise<AperturaGuardada>;

  /** Guarda la respuesta de un cobro en curso; si ya se resolvió, devuelve lo guardado. */
  resolver(
    intentoId: number,
    respuesta: RespuestaDeLaPasarela & { ahora: Date },
    decidir: (
      situacion: SituacionDelPago,
      cobro: { objetivo: ObjetivoDelPago; monto: Monto },
    ) => ResultadoDelCobro,
  ): Promise<CobroResuelto>;

  /** Los cobros que siguen en curso desde antes de `antesDe`. */
  cobrosSinRespuesta(antesDe: Date): Promise<number[]>;
}
