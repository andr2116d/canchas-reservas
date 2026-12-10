import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';

const MONEDA = 10;

/**
 * El adelanto de una reserva repartido entre sus turnos en proporción a su precio, a 10 céntimos
 * hacia abajo. Lo que sobra lo absorbe el último turno y, si no le cabe, los anteriores: ninguno
 * recibe más que su precio. Así cada turno sabe qué parte del adelanto puede retenerse.
 */
export function repartirAdelanto(adelanto: Monto, precios: Monto[]): Monto[] {
  if (precios.length === 0)
    throw new ValorInvalidoError('Una reserva tiene al menos un turno.');
  const total = precios.reduce((suma, precio) => suma + precio.centimos, 0);
  if (adelanto.centimos > total)
    throw new ValorInvalidoError(
      'El adelanto no puede superar el precio de los turnos.',
    );
  const partes = precios.map(
    (precio) =>
      Math.floor((adelanto.centimos * precio.centimos) / total / MONEDA) *
      MONEDA,
  );
  let resto =
    adelanto.centimos - partes.reduce((suma, parte) => suma + parte, 0);
  for (let i = partes.length - 1; i >= 0 && resto > 0; i--) {
    const pone = Math.min(precios[i].centimos - partes[i], resto);
    partes[i] += pone;
    resto -= pone;
  }
  return partes.map((centimos) => Monto.desdeCentimos(centimos));
}
