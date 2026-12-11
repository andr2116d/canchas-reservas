import {
  type Cobro,
  type CobroSolicitado,
  validarCobro,
} from '../../../compartido/dominio/cobro';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import {
  type FormaDeCompensacion,
  porEntregar,
} from '../../../compartido/dominio/estado-de-compensacion';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

/** Lo que hace falta de una compensación para atenderla. */
export interface CompensacionPorAtender {
  forma: FormaDeCompensacion;
  importe: Monto;
  /** Lo ya entregado en dinero. */
  entregado: Monto;
  creditoHabilitado: boolean;
}

/**
 * Una devolución en dinero se entrega en partes, con su método y, si es Yape o Plin, su número
 * de operación. No pasa lo pendiente (en efectivo, sí su redondeo) ni se registra si ya se entregó todo.
 */
export function decidirDevolucion(
  compensacion: CompensacionPorAtender,
  solicitada: CobroSolicitado,
): Cobro {
  if (compensacion.forma === 'CREDITO')
    throw new ConflictoError(
      'Esta compensación es un crédito: se habilita, no se devuelve en dinero.',
      {},
    );
  const pendiente = porEntregar(compensacion);
  if (pendiente.centimos === 0)
    throw new ConflictoError('La devolución ya se entregó completa.', {});
  return validarCobro(
    solicitada,
    (monto) => {
      if (monto.centimos === 0 || monto.centimos > pendiente.centimos)
        throw new ValorInvalidoError(
          `El importe debe ser de S/ 0.01 a S/ ${pendiente.enSoles()}.`,
        );
    },
    undefined,
    { monto: pendiente, sentido: 'DEVOLUCION' },
  );
}

/** El crédito se habilita una sola vez, y solo si la compensación es un crédito. */
export function exigirCreditoPorHabilitar(
  compensacion: CompensacionPorAtender,
): void {
  if (compensacion.forma === 'DINERO')
    throw new ConflictoError(
      'Esta compensación es en dinero: se registra como devolución.',
      {},
    );
  if (compensacion.creditoHabilitado)
    throw new ConflictoError('El crédito ya está habilitado.', {});
}
