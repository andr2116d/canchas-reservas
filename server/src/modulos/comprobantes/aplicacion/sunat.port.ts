import type {
  ComprobanteParaFirmar,
  Emisor,
} from '../dominio/comprobante-para-firmar';
import type { ComprobanteFirmado } from './comprobantes.port';

export const SUNAT = Symbol('SUNAT');
export const EMISOR = Symbol('EMISOR');

/**
 * Lo que respondió SUNAT: la constancia (CDR) aceptada o rechazada, o una excepción, que se
 * vuelve a enviar después.
 */
export type RespuestaDeSunat =
  | {
      tipo: 'ACEPTADO';
      codigo: string;
      descripcion: string;
      observaciones: string[];
      cdr: string;
    }
  | { tipo: 'RECHAZADO'; codigo: string; descripcion: string; cdr: string }
  | { tipo: 'EXCEPCION'; codigo: string | null; descripcion: string };

/** Firma los comprobantes con el certificado del emisor y los envía a SUNAT. */
export interface Sunat {
  /** «PRUEBAS» si va al servicio de pruebas de SUNAT; «PRODUCCION» si va a su servicio real. */
  readonly entorno: 'PRUEBAS' | 'PRODUCCION';
  firmar(comprobante: ComprobanteParaFirmar): ComprobanteFirmado;
  enviar(nombreDelArchivo: string, xml: string): Promise<RespuestaDeSunat>;
}

/** Los datos del local con que se emite y su versión; `null` mientras no se configuren. */
export interface EmisorDeComprobantes {
  vigente(): Promise<(Emisor & { version: number }) | null>;
  /** Los datos de una versión anterior, con los que se firmó un comprobante. */
  deLaVersion(version: number): Promise<Emisor | null>;
}
