import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import type { Cobro } from '../../../../compartido/dominio/cobro';
import {
  type ComprobanteDeCobroValidado,
  validarComprobantePresencial,
} from '../../../../compartido/dominio/comprobante-de-cobro';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { DOCUMENTO_DE_LA_BOLETA } from '../../../../compartido/infraestructura/cifrado/documento-de-la-boleta';
import type { Prisma } from '../../../../generated/prisma/client';
import { asociarEvidenciaAlPago } from '../../../evidencias-de-pago/api-evidencias';

const FACTURA_EN_PAGO = {
  ruc: 'pago.factura_ruc',
  razonSocial: 'pago.factura_razon_social',
  direccion: 'pago.factura_direccion',
} as const;

export interface DatosDePagoPresencial {
  reservaId: number;
  titularTieneDocumento: boolean;
  concepto: 'ADELANTO' | 'SALDO' | 'MATERIAL';
  cobro: Cobro;
  registradoPorId: number;
  registradoEn: Date;
}

function cifrarComprobanteDePago(
  cifrador: Cifrador,
  comprobante: ComprobanteDeCobroValidado,
) {
  return {
    boletaSinDocumento: comprobante.boletaSinDocumento,
    documentoDeBoletaCifrado: comprobante.documentoDeBoleta
      ? cifrador.cifrar(
          `${comprobante.documentoDeBoleta.tipo}:${comprobante.documentoDeBoleta.numero}`,
          DOCUMENTO_DE_LA_BOLETA,
        )
      : null,
    facturaRucCifrado: comprobante.factura
      ? cifrador.cifrar(comprobante.factura.ruc, FACTURA_EN_PAGO.ruc)
      : null,
    facturaRazonSocialCifrada: comprobante.factura
      ? cifrador.cifrar(
          comprobante.factura.razonSocial,
          FACTURA_EN_PAGO.razonSocial,
        )
      : null,
    facturaDireccionCifrada: comprobante.factura?.direccion
      ? cifrador.cifrar(
          comprobante.factura.direccion,
          FACTURA_EN_PAGO.direccion,
        )
      : null,
  };
}

/**
 * Valida la elección de comprobante contra el monto realmente percibido, cifra los datos de
 * boleta/factura con contexto v2, crea el pago presencial y asocia de forma inmutable la captura
 * de S3 cuando el pago fue con Yape o Plin.
 */
export async function registrarPagoPresencialEn(
  tx: Prisma.TransactionClient,
  cifrador: Cifrador,
  datos: DatosDePagoPresencial,
): Promise<{ pagoId: number }> {
  const { cobro } = datos;
  const montoCobrado = Monto.desdeCentimos(
    cobro.monto.centimos - cobro.redondeo.centimos,
  );
  const comprobante = validarComprobantePresencial(
    cobro.comprobante ?? {},
    montoCobrado,
    datos.titularTieneDocumento,
  );
  const esBilletera = cobro.metodo === 'YAPE' || cobro.metodo === 'PLIN';
  const pago = await tx.pago.create({
    data: {
      reservaId: datos.reservaId,
      concepto: datos.concepto,
      monto: cobro.monto.enSoles(),
      redondeo: cobro.redondeo.enSoles(),
      metodo: cobro.metodo,
      numeroOperacion: cobro.numeroOperacion,
      registradoPorId: datos.registradoPorId,
      registradoEn: datos.registradoEn,
      emitirComprobante: true,
      ...cifrarComprobanteDePago(cifrador, comprobante),
      estadoDeVerificacion: esBilletera ? 'PENDIENTE' : null,
    },
    select: { id: true },
  });
  if (esBilletera && cobro.evidenciaId) {
    await asociarEvidenciaAlPago(tx, {
      evidenciaId: cobro.evidenciaId,
      pagoId: pago.id,
      personalId: datos.registradoPorId,
      ahora: datos.registradoEn,
    });
  }
  return { pagoId: pago.id };
}
