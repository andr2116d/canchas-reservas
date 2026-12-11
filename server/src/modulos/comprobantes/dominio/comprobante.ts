import type { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';

export type TipoDeComprobante = 'BOLETA' | 'FACTURA' | 'NOTA_DE_CREDITO';

/** Catálogo 01 de SUNAT: tipo de documento. */
export const CODIGO_DEL_TIPO: Record<TipoDeComprobante, string> = {
  FACTURA: '01',
  BOLETA: '03',
  NOTA_DE_CREDITO: '07',
};

/** Catálogo 06 de SUNAT: 1 DNI, 4 carné de extranjería, 6 RUC. */
export type DocumentoDelAdquirente = '1' | '4' | '6';

export interface Adquirente {
  tipoDeDocumento: DocumentoDelAdquirente;
  numero: string;
  nombre: string;
  direccion: string | null;
}

/** Lo que se pidió al pagar para emitir una factura a una empresa. */
export interface FacturaPedida {
  ruc: string;
  razonSocial: string;
  direccion: string | null;
}

export interface TitularDelCobro {
  tipoDeDocumento: 'DNI' | 'CARNE_EXTRANJERIA';
  numero: string;
  nombres: string;
  apellidos: string;
}

/** Motivo de la nota de crédito, catálogo 09: 01 anulación de la operación, 09 disminución en el valor. */
export type MotivoDeLaNota = '01' | '09';

/** La serie de cada tipo: las notas llevan la letra de lo que modifican (B o F). */
export function serieDe(
  tipo: TipoDeComprobante,
  modifica: Exclude<TipoDeComprobante, 'NOTA_DE_CREDITO'> = 'BOLETA',
): string {
  if (tipo === 'BOLETA') return 'B001';
  if (tipo === 'FACTURA') return 'F001';
  return modifica === 'FACTURA' ? 'FC01' : 'BC01';
}

/** Convierte la elección del cobro en la boleta o factura que corresponde. */
export function adquirenteDelCobro(
  titular: TitularDelCobro | null,
  factura: FacturaPedida | null,
  boletaSinDocumento = false,
): { tipo: 'BOLETA' | 'FACTURA'; adquirente: Adquirente | null } {
  if (factura)
    return {
      tipo: 'FACTURA',
      adquirente: {
        tipoDeDocumento: '6',
        numero: factura.ruc,
        nombre: factura.razonSocial.toUpperCase(),
        direccion: factura.direccion,
      },
    };
  if (boletaSinDocumento) return { tipo: 'BOLETA', adquirente: null };
  if (!titular)
    throw new Error('El cobro no tiene documento para emitir la boleta.');
  return {
    tipo: 'BOLETA',
    adquirente: {
      tipoDeDocumento: titular.tipoDeDocumento === 'DNI' ? '1' : '4',
      numero: titular.numero,
      nombre: `${titular.nombres} ${titular.apellidos}`.toUpperCase(),
      direccion: null,
    },
  };
}

/** Si se devuelve todo lo del comprobante se anula la operación; si no, disminuye su valor. */
export function motivoDeLaNota(devuelto: Monto, total: Monto): MotivoDeLaNota {
  return devuelto.centimos >= total.centimos ? '01' : '09';
}

/** El nombre del XML y de su ZIP: RUC-tipo-serie-número (Manual del programador de SUNAT). */
export function nombreDelArchivo(
  ruc: string,
  tipo: TipoDeComprobante,
  serie: string,
  numero: number,
): string {
  return `${ruc}-${CODIGO_DEL_TIPO[tipo]}-${serie}-${numero}`;
}

export interface DatosDelQr {
  emisorRuc: string;
  tipo: TipoDeComprobante;
  serie: string;
  numero: number;
  igv: Monto;
  total: Monto;
  fechaDeEmision: string;
  adquirente: Pick<Adquirente, 'tipoDeDocumento' | 'numero'> | null;
  valorResumen: string;
}

/** El contenido del QR de la representación impresa, en el orden de SUNAT (RS 113-2018, anexo C). */
export function contenidoDelQr(datos: DatosDelQr): string {
  return [
    datos.emisorRuc,
    CODIGO_DEL_TIPO[datos.tipo],
    datos.serie,
    String(datos.numero),
    datos.igv.enSoles(),
    datos.total.enSoles(),
    datos.fechaDeEmision,
    datos.adquirente?.tipoDeDocumento ?? '',
    datos.adquirente?.numero ?? '',
    datos.valorResumen,
    '',
  ].join('|');
}

const CONCEPTO: Record<'ADELANTO' | 'SALDO', string> = {
  ADELANTO: 'adelanto',
  SALDO: 'saldo',
};

/** Qué se cobra: el turno con su cancha, fecha y horas en Lima y si es el adelanto, el saldo o ambos. */
export function descripcionDelTurno(turno: {
  cancha: string;
  inicio: Date;
  fin: Date;
  conceptos: ('ADELANTO' | 'SALDO')[];
}): string {
  const [anio, mes, dia] = fechaEnLima(turno.inicio).split('-');
  const partes = turno.conceptos
    .map((concepto) => CONCEPTO[concepto])
    .join(' y ');
  return `Alquiler de ${turno.cancha} el ${dia}/${mes}/${anio} de ${horaEnLima(turno.inicio)} a ${horaEnLima(turno.fin)} (${partes})`;
}

const MAXIMO_DE_DESCRIPCION = 250;

/** Descripción para el comprobante de un cobro de material deportivo, dentro del límite SUNAT. */
export function descripcionDelMaterial(
  materiales: string[],
  codigo: string,
): string {
  const sufijo = ` (reserva ${codigo})`;
  if (!materiales.length) return `Reposición de material deportivo${sufijo}`;
  const prefijo = 'Reposición de material deportivo: ';
  const completo = `${prefijo}${materiales.join(', ')}${sufijo}`;
  if (completo.length <= MAXIMO_DE_DESCRIPCION) return completo;
  const cupo = MAXIMO_DE_DESCRIPCION - prefijo.length - sufijo.length - 1;
  return `${prefijo}${materiales.join(', ').slice(0, Math.max(0, cupo))}…${sufijo}`;
}
