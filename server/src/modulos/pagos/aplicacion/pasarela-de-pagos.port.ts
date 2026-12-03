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

/** Un cobro para la pasarela; `intentoId` viaja en su metadata para cuadrar después. */
export interface CobroParaLaPasarela {
  intentoId: number;
  codigoDeReserva: string;
  monto: Monto;
  medio: MedioEnLinea;
  token: string;
  pagador: Pagador;
}

export type RespuestaDeLaPasarela =
  | { aprobado: true; codigoDeCargo: string }
  | { aprobado: false; mensaje: string };

/** Cobra en línea. Los datos de la tarjeta nunca llegan aquí: solo el token de la pasarela. */
export interface PasarelaDePagos {
  /** «DEMOSTRACION» mientras no haya llaves de la pasarela: no cobra dinero. */
  readonly modo: 'DEMOSTRACION' | 'CULQI';

  /** Lanza un error si no se supo la respuesta: el cobro queda en curso para consultarlo. */
  cobrar(cobro: CobroParaLaPasarela): Promise<RespuestaDeLaPasarela>;

  /** Lo que pasó con un cobro que quedó sin respuesta, buscado por su intento. */
  consultar(intentoId: number): Promise<RespuestaDeLaPasarela>;

  /** Devuelve un monto de un cargo al mismo medio. Lanza un error si no se pudo. */
  devolver(devolucion: {
    codigoDeCargo: string;
    monto: Monto;
  }): Promise<{ codigoDeDevolucion: string }>;
}
