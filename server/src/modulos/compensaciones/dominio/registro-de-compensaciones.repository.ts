import type { Cobro, MetodoDePago } from '../../../compartido/dominio/cobro';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type { CompensacionPorAtender } from './atencion-de-compensacion';

export const REGISTRO_DE_COMPENSACIONES = Symbol('REGISTRO_DE_COMPENSACIONES');

export type MotivoDeCancelacion = 'A_PEDIDO_DEL_CLIENTE' | 'FALLA_DEL_LOCAL';

/** Una compensación por atender, con lo que recepción necesita para entregarla. */
export interface CompensacionEnLista extends CompensacionPorAtender {
  /** Presente cuando la devolución pendiente viene de quitar turnos y no de cancelar entera la reserva. */
  recorteId?: number;
  /** Presente cuando la devolución pendiente viene de lo pagado por encima del adelanto en una ausencia. */
  ausenciaId?: number;
  codigo: string;
  cliente: { nombre: string; celular: string | null };
  cancha: string;
  inicio: Date;
  fin: Date;
  motivo: MotivoDeCancelacion;
  canceladaEn: Date;
  /** Con qué se pagó la última vez, para devolver por el mismo medio cuando es posible. */
  metodoDelPago: MetodoDePago | null;
}

/** Lo atendido: a quién avisar y cómo quedó. */
export interface CompensacionAtendida {
  titularId: number;
  importe: Monto;
  entregado: Monto;
}

/** Las compensaciones de las cancelaciones; cada registro, una solicitud a la vez por reserva. */
export interface RegistroDeCompensaciones {
  /** Las que falta entregar del todo o cuyo crédito falta habilitar, de la más antigua. */
  pendientes(): Promise<CompensacionEnLista[]>;

  /** Con la cancelación bloqueada, decide y guarda una entrega de dinero. */
  registrarDevolucion(
    codigo: string,
    quien: { personalId: number; en: Date },
    decidir: (compensacion: CompensacionPorAtender) => Cobro,
  ): Promise<CompensacionAtendida>;

  /** Con el recorte bloqueado, decide y guarda una entrega de dinero pendiente. */
  registrarDevolucionDeRecorte?(
    recorteId: number,
    quien: { personalId: number; en: Date },
    decidir: (compensacion: CompensacionPorAtender) => Cobro,
  ): Promise<CompensacionAtendida & { codigo: string }>;

  /** Con la ausencia bloqueada, decide y guarda una entrega de dinero pendiente. */
  registrarDevolucionDeAusencia?(
    ausenciaId: number,
    quien: { personalId: number; en: Date },
    decidir: (compensacion: CompensacionPorAtender) => Cobro,
  ): Promise<CompensacionAtendida & { codigo: string }>;

  /** Con la cancelación bloqueada, exige que se pueda y habilita el crédito al titular. */
  habilitarCredito(
    codigo: string,
    quien: { personalId: number; en: Date },
    exigir: (compensacion: CompensacionPorAtender) => void,
  ): Promise<CompensacionAtendida>;

  /** El crédito habilitado del titular que aún no se usó. */
  creditoDisponible(titularId: number): Promise<Monto>;
}
