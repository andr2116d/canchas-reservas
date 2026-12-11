import { DocumentoIdentidad } from '../../../compartido/dominio/documento-identidad.value-object';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { validarBoletaSinDocumento } from './boleta-sin-documento';

export interface EntradaDeBoletaIdentificada {
  tipo: string;
  numero: string;
}

interface EleccionDeComprobante {
  boletaSinDocumento?: boolean;
  factura?: unknown;
  documentoDeBoleta?: EntradaDeBoletaIdentificada;
}

/** Si no hay cuenta, una boleta identificada necesita el documento para este cobro. */
export function comprobarComprobante(pedido: EleccionDeComprobante, monto: Monto, invitada: boolean) {
  const { factura, documentoDeBoleta } = pedido;
  const sinDocumento = pedido.boletaSinDocumento ?? (invitada && !factura && !documentoDeBoleta);
  if (monto.centimos === 0) return {};
  if (sinDocumento) {
    validarCampos({ boletaSinDocumento: () => {
      if (documentoDeBoleta) throw new ValorInvalidoError('Elige una sola opción para la boleta.');
      validarBoletaSinDocumento(monto, Boolean(factura));
    } });
    return { boletaSinDocumento: true as const };
  }
  if (!documentoDeBoleta && (!invitada || factura)) return {};
  return validarCampos({ documentoDeBoleta: () => {
    if (!invitada || factura) throw new ValorInvalidoError('El comprobante elegido no admite este documento.');
    if (!documentoDeBoleta) throw new ValorInvalidoError('Ingresa el documento para la boleta.');
    return DocumentoIdentidad.crear(documentoDeBoleta.tipo, documentoDeBoleta.numero);
  } });
}
