import type { Monto } from '../../../compartido/dominio/monto.value-object';
import type {
  Adquirente,
  MotivoDeLaNota,
  TipoDeComprobante,
} from '../dominio/comprobante';

export const COMPROBANTES_DEL_TITULAR = Symbol('COMPROBANTES_DEL_TITULAR');

export type EstadoEnSunat = 'POR_ENVIAR' | 'ACEPTADO' | 'RECHAZADO';

/** Un comprobante en la lista de la reserva. */
export interface ComprobanteDeLaReserva {
  id: number;
  tipo: TipoDeComprobante;
  serie: string;
  numero: number;
  total: Monto;
  emitidoEn: Date;
  estado: EstadoEnSunat;
}

/** Todo lo que lleva la representación impresa, con el XML firmado para descargarlo. */
export interface ComprobanteParaImprimir extends ComprobanteDeLaReserva {
  fechaDeEmision: string;
  datosDelLocalId: number;
  adquirente: Adquirente | null;
  descripcion: string;
  valorDeVenta: Monto;
  igv: Monto;
  valorResumen: string;
  xml: string;
  modifica: {
    tipo: TipoDeComprobante;
    serie: string;
    numero: number;
    motivo: MotivoDeLaNota;
  } | null;
}

/** Los comprobantes de una reserva: por titular (web) o por código (recepción/administración). */
export interface ComprobantesDelTitular {
  deLaReserva(
    titularId: number,
    codigo: string,
  ): Promise<ComprobanteDeLaReserva[]>;
  deLaReservaPorCodigo(codigo: string): Promise<ComprobanteDeLaReserva[]>;
  paraImprimir(
    titularId: number,
    codigo: string,
    id: number,
  ): Promise<ComprobanteParaImprimir>;
  paraImprimirPorCodigo(
    codigo: string,
    id: number,
  ): Promise<ComprobanteParaImprimir>;
}
