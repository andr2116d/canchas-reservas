import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type { MedioEnLinea } from '../dominio/plan-de-pago';

export const PASARELA_DE_PAGOS = Symbol('PASARELA_DE_PAGOS');

/** Quien paga, como lo pide la pasarela para su evaluación de riesgo. Solo vive en memoria. */
export interface Pagador {
  correo: string;
  nombres: string;
  apellidos: string;
  celular: string;
}

/** Lo que da el banco al verificar la tarjeta (3DS), para volver a pedir el cobro con ello. */
export interface AutenticacionDelBanco {
  eci: string;
  xid: string;
  cavv: string;
  protocolVersion: string;
  directoryServerTransactionId: string;
}

/** Un cobro para la pasarela; `intentoId` viaja en su metadata para cuadrar después. */
export interface CobroParaLaPasarela {
  intentoId: number;
  codigoDeReserva: string;
  monto: Monto;
  medio: MedioEnLinea;
  token: string;
  pagador: Pagador;
  /** La huella del dispositivo que pide la pasarela para verificar la tarjeta, si la hay. */
  dispositivo: string | null;
  autenticacion?: AutenticacionDelBanco;
}

export type RespuestaDeLaPasarela =
  | { aprobado: true; codigoDeCargo: string }
  | { aprobado: false; mensaje: string };

/** Un cobro puede quedar esperando que quien paga verifique su tarjeta con el banco. */
export type RespuestaDelCobro =
  RespuestaDeLaPasarela | { aprobado: false; pideAutenticacion: true };

/** Un cobro en curso sin respuesta: el intento, su reserva y monto, desde cuándo y la hora. */
export interface CobroPorConsultar extends CobroSinRespuesta {
  ahora: Date;
}

export interface CobroSinRespuesta {
  intentoId: number;
  codigoDeReserva: string;
  monto: Monto;
  desde: Date;
}

/** Cobra en línea. Los datos de la tarjeta nunca llegan aquí: solo el token de la pasarela. */
export interface PasarelaDePagos {
  /** «DEMOSTRACION» mientras no haya llaves de la pasarela: no cobra dinero. */
  readonly modo: 'DEMOSTRACION' | 'CULQI';

  /** Lanza un error si no se supo la respuesta: el cobro queda en curso para consultarlo. */
  cobrar(cobro: CobroParaLaPasarela): Promise<RespuestaDelCobro>;

  /** Lo que pasó con un cobro sin respuesta; lanza un error si aún no se puede saber. */
  consultar(cobro: CobroPorConsultar): Promise<RespuestaDeLaPasarela>;

  /** Devuelve un monto de un cargo al mismo medio. Lanza un error si no se pudo. */
  devolver(devolucion: {
    codigoDeCargo: string;
    monto: Monto;
  }): Promise<{ codigoDeDevolucion: string }>;
}
