import { DocumentoIdentidad } from './documento-identidad.value-object';
import { Monto } from './monto.value-object';
import { Ruc } from './ruc.value-object';
import { leerTextoDelLocal } from './texto-del-local';
import { validarCampos } from './validar-campos';
import { ValorInvalidoError } from './valor-invalido.error';

export const MAXIMO_DE_BOLETA_SIN_DOCUMENTO = Monto.desdeCentimos(70_000);

export interface EntradaDeFactura {
  ruc: string;
  razonSocial: string;
  direccion?: string;
}

export interface FacturaPedida {
  ruc: string;
  razonSocial: string;
  direccion: string | null;
}

export interface EntradaDeDocumentoDeBoleta {
  tipo: string;
  numero: string;
}

export interface EleccionDeComprobanteSolicitada {
  boletaSinDocumento?: boolean;
  documentoDeBoleta?: EntradaDeDocumentoDeBoleta;
  factura?: EntradaDeFactura;
}

export interface ComprobanteDeCobroValidado {
  boletaSinDocumento: boolean;
  documentoDeBoleta: DocumentoIdentidad | null;
  factura: FacturaPedida | null;
}

/** La identificación se exige por boleta, según el importe efectivo de este cobro. */
export function validarBoletaSinDocumento(monto: Monto, hayFactura: boolean) {
  if (hayFactura) {
    throw new ValorInvalidoError('Para cada cobro, elige boleta o factura.');
  }
  if (monto.centimos > MAXIMO_DE_BOLETA_SIN_DOCUMENTO.centimos) {
    throw new ValorInvalidoError(
      `La boleta sin documento solo se emite hasta S/ ${MAXIMO_DE_BOLETA_SIN_DOCUMENTO.enSoles()} por cobro.`,
    );
  }
}

/** Cada dato de la factura con su regla, para reunirlos con los demás errores del pago. */
export function reglasDeLaFactura(entrada: EntradaDeFactura) {
  return {
    facturaRuc: () => Ruc.crear(entrada.ruc).numero,
    facturaRazonSocial: () =>
      leerTextoDelLocal(entrada.razonSocial, {
        nombre: 'la razón social',
        minimo: 3,
        maximo: 150,
        signos: '.,&-()/',
      }),
    facturaDireccion: () =>
      entrada.direccion?.trim()
        ? leerTextoDelLocal(entrada.direccion, {
            nombre: 'la dirección fiscal',
            minimo: 5,
            maximo: 150,
            signos: '.,#°º-/',
          })
        : null,
  };
}

function validarFacturaPresencial(
  entrada: EleccionDeComprobanteSolicitada,
): ComprobanteDeCobroValidado {
  const validada = validarCampos({
    boletaSinDocumento: () => {
      if (entrada.boletaSinDocumento) {
        throw new ValorInvalidoError('Para cada cobro, elige boleta o factura.');
      }
    },
    documentoDeBoleta: () => {
      if (entrada.documentoDeBoleta) {
        throw new ValorInvalidoError(
          'El comprobante elegido no admite este documento.',
        );
      }
    },
    ...reglasDeLaFactura(entrada.factura!),
  });
  return {
    boletaSinDocumento: false,
    documentoDeBoleta: null,
    factura: {
      ruc: validada.facturaRuc,
      razonSocial: validada.facturaRazonSocial,
      direccion: validada.facturaDireccion,
    },
  };
}

/**
 * Valida la elección de comprobante en un cobro presencial según el monto realmente cobrado y
 * si el titular ya tiene documento registrado (SUNAT RCP art. 8 inc. 3.10).
 */
export function validarComprobantePresencial(
  entrada: EleccionDeComprobanteSolicitada,
  montoCobrado: Monto,
  titularTieneDocumento: boolean,
): ComprobanteDeCobroValidado {
  if (entrada.factura) return validarFacturaPresencial(entrada);
  const { documentoDeBoleta } = entrada;
  const sinDocumento =
    entrada.boletaSinDocumento ??
    (!titularTieneDocumento && !documentoDeBoleta);
  if (sinDocumento) {
    validarCampos({
      boletaSinDocumento: () => {
        if (documentoDeBoleta) {
          throw new ValorInvalidoError('Elige una sola opción para la boleta.');
        }
        validarBoletaSinDocumento(montoCobrado, false);
      },
    });
    return { boletaSinDocumento: true, documentoDeBoleta: null, factura: null };
  }
  if (documentoDeBoleta) {
    const { documento } = validarCampos({
      documento: () =>
        DocumentoIdentidad.crear(
          documentoDeBoleta.tipo,
          documentoDeBoleta.numero,
        ),
    });
    return { boletaSinDocumento: false, documentoDeBoleta: documento, factura: null };
  }
  if (!titularTieneDocumento) {
    validarCampos({
      documentoDeBoleta: () => {
        throw new ValorInvalidoError(
          'Ingresa el documento del cliente para emitir una boleta a su nombre.',
        );
      },
    });
  }
  return { boletaSinDocumento: false, documentoDeBoleta: null, factura: null };
}
