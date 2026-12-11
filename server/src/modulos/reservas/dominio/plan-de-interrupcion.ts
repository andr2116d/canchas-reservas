import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  repartirASusMedios,
  type DevolucionPorLaPasarela,
  type PagoDelTurno,
} from './devolucion-a-sus-medios';

/** Cómo recibe el jugador lo no jugado: a los medios con que pagó o todo como crédito. */
export type FormaDeLaInterrupcion = 'A_SUS_MEDIOS' | 'CREDITO';

export interface PlanDeInterrupcion {
  /** Lo que entrega recepción: lo pagado en el local o con QR. */
  devolucionEnDinero: Monto;
  devolucionAlCredito: Monto;
  /** Lo pagado en línea con tarjeta o Yape, que la pasarela devuelve sola. */
  porLaPasarela: DevolucionPorLaPasarela[];
}

const CERO = Monto.desdeCentimos(0);

/**
 * Por dónde vuelve lo no jugado. A sus medios sigue la regla de las cancelaciones: desde el último
 * pago, la tarjeta y el Yape en línea vuelven solos, lo pagado con crédito vuelve al crédito y el
 * resto lo entrega recepción.
 */
export function planDeInterrupcion(
  devolver: Monto,
  pagos: PagoDelTurno[],
  forma: FormaDeLaInterrupcion,
): PlanDeInterrupcion {
  if (forma === 'CREDITO')
    return {
      devolucionEnDinero: CERO,
      devolucionAlCredito: devolver,
      porLaPasarela: [],
    };
  const reparto = repartirASusMedios(pagos, devolver);
  return {
    devolucionEnDinero: reparto.resto,
    devolucionAlCredito: reparto.alCredito,
    porLaPasarela: reparto.porLaPasarela,
  };
}
