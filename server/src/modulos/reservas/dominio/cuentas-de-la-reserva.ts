import { Monto } from '../../../compartido/dominio/monto.value-object';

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
