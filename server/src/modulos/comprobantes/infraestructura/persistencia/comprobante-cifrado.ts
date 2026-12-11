import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  ComprobanteFirmado,
  ComprobanteNuevo,
} from '../../aplicacion/comprobantes.port';
import type {
  Adquirente,
  DocumentoDelAdquirente,
  TipoDeComprobante,
} from '../../dominio/comprobante';

/** Cada dato cifrado atado a su columna: un valor copiado a otra columna no se descifra. */
export const CONTEXTO = {
  numero: 'comprobante.adquirente_numero',
  nombre: 'comprobante.adquirente_nombre',
  direccion: 'comprobante.adquirente_direccion',
  xml: 'comprobante.xml',
  cdr: 'comprobante.cdr',
} as const;

/** Cómo guarda PostgreSQL cada tipo, para las consultas con SQL. */
export const TIPO_EN_LA_BASE: Record<TipoDeComprobante, string> = {
  BOLETA: 'boleta',
  FACTURA: 'factura',
  NOTA_DE_CREDITO: 'nota_de_credito',
};

export const COLUMNAS_DEL_ADQUIRENTE = {
  adquirenteTipoDeDocumento: true,
  adquirenteNumeroCifrado: true,
  adquirenteNombreCifrado: true,
  adquirenteDireccionCifrada: true,
} as const;

interface FilaDelAdquirente {
  adquirenteTipoDeDocumento: string | null;
  adquirenteNumeroCifrado: string | null;
  adquirenteNombreCifrado: string | null;
  adquirenteDireccionCifrada: string | null;
}

export function adquirenteDeLaFila(
  cifrador: Cifrador,
  fila: FilaDelAdquirente,
): Adquirente | null {
  if (fila.adquirenteTipoDeDocumento === null) return null;
  if (
    fila.adquirenteNumeroCifrado === null ||
    fila.adquirenteNombreCifrado === null
  )
    throw new Error('El comprobante tiene datos incompletos del adquirente.');
  return {
    tipoDeDocumento: fila.adquirenteTipoDeDocumento as DocumentoDelAdquirente,
    numero: cifrador.descifrar(fila.adquirenteNumeroCifrado, CONTEXTO.numero),
    nombre: cifrador.descifrar(fila.adquirenteNombreCifrado, CONTEXTO.nombre),
    direccion: fila.adquirenteDireccionCifrada
      ? cifrador.descifrar(fila.adquirenteDireccionCifrada, CONTEXTO.direccion)
      : null,
  };
}

/** La fila del comprobante nuevo, con el adquirente, el XML firmado cifrados. */
export function cifrarComprobante(
  cifrador: Cifrador,
  {
    firmado,
    numero,
    ...nuevo
  }: ComprobanteNuevo & { numero: number; firmado: ComprobanteFirmado },
): Prisma.ComprobanteUncheckedCreateInput {
  const { adquirente, desglose } = nuevo;
  return {
    tipo: nuevo.tipo,
    serie: nuevo.serie,
    numero,
    reservaId: nuevo.reservaId,
    intentoDePagoId: nuevo.intentoDePagoId,
    pagoId: nuevo.pagoId ?? null,
    devolucionEnLineaId: nuevo.devolucionEnLineaId,
    devolucionEntregadaId: nuevo.devolucionEntregadaId ?? null,
    devolucionDeRecorteId: nuevo.devolucionDeRecorteId ?? null,
    devolucionDeAusenciaId: nuevo.devolucionDeAusenciaId ?? null,
    referenciaId: nuevo.referenciaId,
    motivoDeLaNota: nuevo.motivoDeLaNota,
    fechaDeEmision: new Date(`${nuevo.fechaDeEmision}T00:00:00Z`),
    emitidoEn: nuevo.emitidoEn,
    datosDelLocalId: nuevo.datosDelLocalId,
    adquirenteTipoDeDocumento: adquirente?.tipoDeDocumento ?? null,
    adquirenteNumeroCifrado: adquirente
      ? cifrador.cifrar(adquirente.numero, CONTEXTO.numero)
      : null,
    adquirenteNombreCifrado: adquirente
      ? cifrador.cifrar(adquirente.nombre, CONTEXTO.nombre)
      : null,
    adquirenteDireccionCifrada: adquirente?.direccion
      ? cifrador.cifrar(adquirente.direccion, CONTEXTO.direccion)
      : null,
    descripcion: nuevo.descripcion,
    valorDeVenta: desglose.valorDeVenta.enSoles(),
    igv: desglose.igv.enSoles(),
    total: desglose.total.enSoles(),
    valorResumen: firmado.valorResumen,
    xmlCifrado: cifrador.cifrar(firmado.xml, CONTEXTO.xml),
  };
}
