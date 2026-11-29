import { Monto } from '../../../compartido/dominio/monto.value-object';
import type { EstadoDeReserva } from './reserva.repository';

/** Los pagos del turno: el adelanto y el saldo. El material perdido o roto se cobra aparte. */
export const CONCEPTOS_DEL_TURNO = ['ADELANTO', 'SALDO'] as const;

/** Lo pagado por el turno, sin el material. */
export function pagadoPorElTurno(
  pagos: { concepto: string; monto: Monto }[],
): Monto {
  return Monto.desdeCentimos(
    pagos
      .filter(({ concepto }) =>
        (CONCEPTOS_DEL_TURNO as readonly string[]).includes(concepto),
      )
      .reduce((suma, { monto }) => suma + monto.centimos, 0),
  );
}

const SIN_SALDO_POR_COBRAR: readonly EstadoDeReserva[] = [
  'CANCELADA',
  'EXPIRADA',
  'AUSENTE',
];

/** Una reserva cancelada, vencida o ausente ya no tiene saldo que cobrar. */
export const seCobraElSaldo = (estado: EstadoDeReserva) =>
  !SIN_SALDO_POR_COBRAR.includes(estado);

/** Lo que falta pagar del turno; lo pagado de más no deja saldo negativo. */
export function saldoDeLaReserva(precio: Monto, pagado: Monto): Monto {
  return Monto.desdeCentimos(Math.max(precio.centimos - pagado.centimos, 0));
}

/**
 * Al no presentarse se retiene el adelanto que guardó la reserva y se devuelve lo pagado
 * por encima, como en la regla de cancelación.
 */
export function cuentasDeLaAusencia({
  adelanto,
  pagado,
}: {
  adelanto: Monto;
  pagado: Monto;
}): { retenido: Monto; porDevolver: Monto } {
  const retenido = Math.min(adelanto.centimos, pagado.centimos);
  return {
    retenido: Monto.desdeCentimos(retenido),
    porDevolver: Monto.desdeCentimos(pagado.centimos - retenido),
  };
}
