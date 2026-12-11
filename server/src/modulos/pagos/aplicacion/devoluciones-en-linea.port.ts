import type { Monto } from '../../../compartido/dominio/monto.value-object';

export const DEVOLUCIONES_EN_LINEA = Symbol('DEVOLUCIONES_EN_LINEA');

/** Lo cobrado por un cargo que se devuelve entero al mismo medio con que se pagó. */
export interface DevolucionEnLinea {
  id: number;
  codigoDeReserva: string;
  titularId: number;
  codigoDeCargo: string;
  monto: Monto;
}

export type ResultadoDeLaDevolucion =
  | { devuelta: true; codigoDeDevolucion: string }
  | { devuelta: false; mensaje: string };

export type ResultadoDeReintento =
  | { tipo: 'NO_ENCONTRADA' }
  | { tipo: 'NO_FALLIDA' }
  | {
      tipo: 'EJECUTADA';
      devolucion: DevolucionEnLinea;
      resultado: ResultadoDeLaDevolucion;
      estadoFinal: 'DEVUELTA' | 'PENDIENTE' | 'FALLIDA';
    };

/** Las devoluciones de lo pagado en línea, guardadas antes de pedirlas para no perder ninguna. */
export interface DevolucionesEnLinea {
  /** Deja por devolver cada cobro aprobado de las reservas que vencieron, una sola vez. */
  prepararLasDeVencidas(ahora: Date): Promise<void>;

  /**
   * Toma una devolución pendiente que no se intentó en esta vuelta, la bloquea mientras `hacer`
   * la pide a la pasarela y guarda el resultado. Sin pendientes, nada.
   */
  conLaSiguiente(
    hacer: (devolucion: DevolucionEnLinea) => Promise<ResultadoDeLaDevolucion>,
    ahora: Date,
  ): Promise<
    | { devolucion: DevolucionEnLinea; resultado: ResultadoDeLaDevolucion }
    | undefined
  >;

  /**
   * Reabre una devolución fallida, registra el reintento manual y la intenta contra la pasarela
   * con la fila bloqueada para evitar dos reintentos simultáneos.
   */
  reintentarFallida(
    id: number,
    administradorId: number,
    hacer: (devolucion: DevolucionEnLinea) => Promise<ResultadoDeLaDevolucion>,
    ahora: Date,
  ): Promise<ResultadoDeReintento>;
}
