import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { ReglaDeCancelacion } from './regla-de-cancelacion';

export type FormaDeDevolucion = 'DINERO' | 'CREDITO';

export interface DatosDeLaCancelacion {
  anticipo: Monto;
  pagado: Monto;
  /** Desde que se confirma la cancelación hasta el inicio de la reserva. */
  minutosDeAnticipacion: number;
}

export interface Compensacion {
  desdeHoras: number;
  porcentaje: number;
  /** Cómo puede recibir el jugador lo que se le devuelve; vacío si se retiene el anticipo. */
  formas: FormaDeDevolucion[];
  devolucionDelAnticipo: string;
  retenido: string;
  /** Lo pagado por encima del anticipo: se devuelve siempre. */
  excedente: string;
  totalADevolver: string;
}

/**
 * Con algo por devolver, el dinero siempre está disponible; el crédito, solo si el rango
 * lo ofrece y devuelve parte del anticipo (lo pagado de más no se convierte en crédito).
 */
function formasDeDevolver(
  { porcentaje, ofreceCredito }: { porcentaje: number; ofreceCredito: boolean },
  centimosADevolver: number,
): FormaDeDevolucion[] {
  if (centimosADevolver === 0) return [];
  return porcentaje > 0 && ofreceCredito ? ['DINERO', 'CREDITO'] : ['DINERO'];
}

/**
 * Lo que recibe el jugador al cancelar: el porcentaje del rango se aplica al
 * anticipo (a 10 céntimos hacia arriba) y lo pagado por encima del anticipo se devuelve.
 */
export function calcularCompensacion(
  regla: ReglaDeCancelacion,
  datos: DatosDeLaCancelacion,
): Compensacion {
  if (datos.minutosDeAnticipacion < 0) {
    throw new ValorInvalidoError(
      'La reserva ya empezó: ya no se puede cancelar.',
    );
  }
  const anticipo = datos.anticipo.centimos;
  if (datos.pagado.centimos < anticipo) {
    throw new ValorInvalidoError(
      'Lo pagado no puede ser menor que el anticipo.',
    );
  }
  const rango = regla.rangoPara(datos.minutosDeAnticipacion);
  // A 10 céntimos hacia arriba, a favor del cliente, sin pasar del anticipo que se pagó.
  const exacta = Math.ceil((anticipo * rango.porcentaje) / 100);
  const devolucion = Math.min(
    anticipo,
    Monto.desdeCentimos(exacta).haciaArriba().centimos,
  );
  const excedente = datos.pagado.centimos - anticipo;
  const formas = formasDeDevolver(rango, devolucion + excedente);
  const soles = (centimos: number) => Monto.desdeCentimos(centimos).enSoles();
  return {
    desdeHoras: rango.desdeHoras,
    porcentaje: rango.porcentaje,
    formas,
    devolucionDelAnticipo: soles(devolucion),
    retenido: soles(anticipo - devolucion),
    excedente: soles(excedente),
    totalADevolver: soles(devolucion + excedente),
  };
}
