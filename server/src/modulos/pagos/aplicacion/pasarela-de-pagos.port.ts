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

/** Un cobro aprobado lleva su cargo; uno con QR no tiene cargo (es una orden pagada). */
export type RespuestaDeLaPasarela =
  | { aprobado: true; codigoDeCargo: string | null }
  | { aprobado: false; mensaje: string };

/** La orden con QR de la parte que completa el pago; vence con la reserva. */
export interface OrdenParaLaPasarela {
  intentoId: number;
  codigoDeReserva: string;
  monto: Monto;
  venceEn: Date;
  pagador: Pagador;
  /** Solo la demostración lo lee, para simular si el QR se paga o vence. */
  token: string;
}

export interface OrdenCreada {
  codigoDeOrden: string;
  /** La dirección de la imagen del QR en la pasarela. */
  qr: string;
}

export type EstadoDeLaOrden = 'PENDIENTE' | 'PAGADA' | 'VENCIDA';

/** La imagen del QR tal cual la da la pasarela, para servirla desde el server. */
export interface ImagenDelQr {
  tipo: 'image/png' | 'image/svg+xml';
  contenido: Buffer;
}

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

/** Lo que el navegador necesita para crear los tokens directo en la pasarela: nada secreto. */
export interface CredencialesDelNavegador {
  llavePublica: string;
  formulario: 'PROPIO' | 'CHECKOUT_CUSTOM';
  /** Si existe, el navegador cifra con ella lo que envía a la pasarela. */
  rsa: { id: string; llavePublica: string } | null;
}

/** Cobra en línea. Los datos de la tarjeta nunca llegan aquí: solo el token de la pasarela. */
export interface PasarelaDePagos {
  /** «DEMOSTRACION» mientras no haya llaves de la pasarela: no cobra dinero. */
  readonly modo: 'DEMOSTRACION' | 'CULQI';

  /** Lo público para crear tokens en el navegador; la demostración no lo necesita. */
  readonly credenciales: CredencialesDelNavegador | null;

  /** El largo máximo del correo que acepta la pasarela; `null` si no tiene tope. */
  readonly largoMaximoDelCorreo: number | null;

  /** Lanza un error si no se supo la respuesta: el cobro queda en curso para consultarlo. */
  cobrar(cobro: CobroParaLaPasarela): Promise<RespuestaDelCobro>;

  /** Lo que pasó con un cobro sin respuesta; lanza un error si aún no se puede saber. */
  consultar(cobro: CobroPorConsultar): Promise<RespuestaDeLaPasarela>;

  /** Crea la orden con QR. Lanza un error si no se pudo: no se cobra nada. */
  crearOrden(orden: OrdenParaLaPasarela): Promise<OrdenCreada>;

  /** En qué está una orden; lanza un error si no se pudo saber. */
  consultarOrden(codigoDeOrden: string): Promise<EstadoDeLaOrden>;

  /** Trae la imagen del QR de una orden; solo desde la dirección de la pasarela. */
  imagenDelQr(qr: string): Promise<ImagenDelQr>;

  /** Devuelve un monto de un cargo al mismo medio. Lanza un error si no se pudo. */
  devolver(devolucion: {
    codigoDeCargo: string;
    monto: Monto;
  }): Promise<{ codigoDeDevolucion: string }>;
}
