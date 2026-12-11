import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type {
  Adquirente,
  FacturaPedida,
  MotivoDeLaNota,
  TipoDeComprobante,
  TitularDelCobro,
} from '../dominio/comprobante';
import type { DesgloseDelIgv } from '../dominio/montos-del-comprobante';

export const COMPROBANTES = Symbol('COMPROBANTES');

/** Un cobro aprobado (en línea o en recepción) que aún no tiene su boleta o factura. */
export interface CobroSinComprobante {
  intentoId: number | null;
  pagoId?: number | null;
  reservaId: number;
  cancha: string;
  inicio: Date;
  fin: Date;
  monto: Monto;
  conceptos: ('ADELANTO' | 'SALDO')[];
  descripcionPropia?: string;
  titular: TitularDelCobro | null;
  boletaSinDocumento?: boolean;
  factura: FacturaPedida | null;
}

/** Lo que una nota de crédito modifica: el comprobante de ese cobro. */
export interface ComprobanteModificado {
  id: number;
  tipo: 'BOLETA' | 'FACTURA';
  serie: string;
  numero: number;
  total: Monto;
  adquirente: Adquirente | null;
  descripcion: string;
  datosDelLocalId?: number;
}

/** Una devolución ya hecha (en línea o en recepción) que aún no tiene su nota de crédito. */
export interface DevolucionSinNota {
  devolucionId: number | null;
  devolucionEntregadaId?: number | null;
  devolucionDeRecorteId?: number | null;
  devolucionDeAusenciaId?: number | null;
  sustento?: string;
  reservaId: number;
  monto: Monto;
  modifica: ComprobanteModificado;
}

/** Lo que se guarda de un comprobante nuevo; el número lo da el correlativo de su serie. */
export interface ComprobanteNuevo {
  tipo: TipoDeComprobante;
  serie: string;
  reservaId: number;
  intentoDePagoId: number | null;
  pagoId?: number | null;
  devolucionEnLineaId: number | null;
  devolucionEntregadaId?: number | null;
  devolucionDeRecorteId?: number | null;
  devolucionDeAusenciaId?: number | null;
  referenciaId: number | null;
  motivoDeLaNota: MotivoDeLaNota | null;
  fechaDeEmision: string;
  emitidoEn: Date;
  datosDelLocalId: number;
  adquirente: Adquirente | null;
  descripcion: string;
  desglose: DesgloseDelIgv;
}

export interface ComprobanteFirmado {
  xml: string;
  valorResumen: string;
}

/** Un comprobante firmado que falta enviar a SUNAT, con la versión del emisor que lo firmó. */
export interface ComprobantePorEnviar {
  id: number;
  tipo: TipoDeComprobante;
  serie: string;
  numero: number;
  datosDelLocalId: number;
  xml: string;
}

/** Lo que respondió SUNAT, para guardarlo con el comprobante. */
export interface RespuestaGuardada {
  estado: 'ACEPTADO' | 'RECHAZADO' | 'POR_ENVIAR';
  codigo: string | null;
  mensaje: string;
  cdr: string | null;
}

export interface OrigenDeDevolucionPresencial {
  entregadaId?: number;
  recorteId?: number;
  ausenciaId?: number;
}

export type ResultadoDeReapertura =
  | { tipo: 'NO_ENCONTRADO' }
  | { tipo: 'NO_REINTENTABLE' }
  | { tipo: 'LISTO'; comprobante: ComprobantePorEnviar };

/** Los comprobantes electrónicos: lo que falta emitir, lo que falta enviar y sus respuestas. */
export interface Comprobantes {
  cobrosSinComprobante(limite: number): Promise<CobroSinComprobante[]>;
  pagoPresencialSinComprobante(
    pagoId: number,
  ): Promise<CobroSinComprobante | null>;
  devolucionesSinNota(limite: number): Promise<DevolucionSinNota[]>;
  devolucionPresencialSinNota(
    origen: OrigenDeDevolucionPresencial,
  ): Promise<DevolucionSinNota | null>;
  /**
   * Toma el siguiente número de la serie con su fila bloqueada, firma con él y guarda el
   * comprobante en la misma operación. Si ese cobro o devolución ya tenía uno, no hace nada.
   */
  guardar(
    nuevo: ComprobanteNuevo,
    firmar: (numero: number) => ComprobanteFirmado,
  ): Promise<void>;
  porEnviar(limite: number): Promise<ComprobantePorEnviar[]>;
  /**
   * Lo toma para enviarlo si nadie lo tomó hace menos de un minuto: dos instancias del server no
   * envían el mismo comprobante a la vez. Devuelve si lo tomó.
   */
  tomarParaEnviar(id: number, ahora: Date): Promise<boolean>;
  anotarRespuesta(
    id: number,
    respuesta: RespuestaGuardada,
    ahora: Date,
  ): Promise<void>;
  /**
   * Reabre un comprobante rechazado (o con envíos agotados) para reenviar su XML firmado y
   * registra quién solicitó el reintento en la misma transacción.
   */
  reabrirParaEnvio(
    id: number,
    administradorId: number,
    ahora: Date,
  ): Promise<ResultadoDeReapertura>;
}
