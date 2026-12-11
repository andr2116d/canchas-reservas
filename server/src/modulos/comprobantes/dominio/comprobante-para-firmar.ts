import type {
  Adquirente,
  MotivoDeLaNota,
  TipoDeComprobante,
} from './comprobante';
import type { DesgloseDelIgv } from './montos-del-comprobante';

/** Quien emite: los datos del local que define administración. */
export interface Emisor {
  ruc: string;
  razonSocial: string;
  direccion: string;
}

/** Lo que una nota de crédito modifica y por qué. */
export interface NotaDelComprobante {
  modifica: { tipo: 'BOLETA' | 'FACTURA'; serie: string; numero: number };
  motivo: MotivoDeLaNota;
  sustento: string;
}

/** Lo que va en el XML de una boleta, factura o nota de crédito antes de firmarlo. */
export interface ComprobanteParaFirmar {
  tipo: TipoDeComprobante;
  serie: string;
  numero: number;
  fechaDeEmision: string;
  horaDeEmision: string;
  emisor: Emisor;
  adquirente: Adquirente | null;
  descripcion: string;
  desglose: DesgloseDelIgv;
  nota: NotaDelComprobante | null;
}
