import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

export const MAXIMO_DE_BOLETA_SIN_DOCUMENTO = Monto.desdeCentimos(70_000);

/** La identificación se exige por boleta, según el importe efectivo de este cobro. */
export function validarBoletaSinDocumento(monto: Monto, hayFactura: boolean) {
  if (hayFactura)
    throw new ValorInvalidoError('Para cada cobro, elige boleta o factura.');
  if (monto.centimos > MAXIMO_DE_BOLETA_SIN_DOCUMENTO.centimos)
    throw new ValorInvalidoError(
      `La boleta sin documento solo se emite hasta S/ ${MAXIMO_DE_BOLETA_SIN_DOCUMENTO.enSoles()} por cobro.`,
    );
}
