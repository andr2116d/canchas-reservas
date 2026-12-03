import { Monto } from './monto.value-object';

/** Cómo se compensa una cancelación: devolución en dinero o crédito para otra reserva. */
export type FormaDeCompensacion = 'DINERO' | 'CREDITO';

/** En qué va: pendiente, entregada en parte o entregada (dinero), o crédito habilitado. */
export type EstadoDeCompensacion =
  'PENDIENTE' | 'PARCIAL' | 'ENTREGADA' | 'HABILITADO';

/** Lo que falta entregar en dinero. */
export const porEntregar = ({
  importe,
  entregado,
}: {
  importe: Monto;
  entregado: Monto;
}) => Monto.desdeCentimos(Math.max(importe.centimos - entregado.centimos, 0));

/** El estado según lo entregado en dinero o si el crédito ya se habilitó. */
export function estadoDeCompensacion(compensacion: {
  forma: FormaDeCompensacion;
  importe: Monto;
  entregado: Monto;
  creditoHabilitado: boolean;
}): EstadoDeCompensacion {
  if (compensacion.forma === 'CREDITO')
    return compensacion.creditoHabilitado ? 'HABILITADO' : 'PENDIENTE';
  if (compensacion.entregado.centimos === 0) return 'PENDIENTE';
  return porEntregar(compensacion).centimos === 0 ? 'ENTREGADA' : 'PARCIAL';
}
