import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type { OrdenCreada } from './pasarela-de-pagos.port';

export const ORDENES_CON_QR = Symbol('ORDENES_CON_QR');

/** Un pago con QR en curso: de qué reserva y titular, su orden (si ya se creó), cuánto y hasta cuándo. */
export interface QrEnCurso {
  intentoId: number;
  codigoDeReserva: string;
  titularId: number;
  codigoDeOrden: string | null;
  qr: string | null;
  monto: Monto;
  creadoEn: Date;
  venceEn: Date | null;
}

/** Los pagos con QR que esperan que quien paga escanee el código. */
export interface OrdenesConQr {
  /** Anota en el cobro en curso la orden que creó la pasarela. */
  guardar(intentoId: number, orden: OrdenCreada): Promise<void>;

  /** El QR en curso de una reserva del titular; ajena o inexistente: 404. */
  deLaReserva(
    titularId: number,
    codigo: string,
  ): Promise<QrEnCurso | undefined>;

  /** El QR en curso de una orden de la pasarela, si lo hay. */
  deLaOrden(codigoDeOrden: string): Promise<QrEnCurso | undefined>;

  /** Todos los QR en curso, para revisarlos en cada vuelta. */
  enCurso(): Promise<QrEnCurso[]>;
}
