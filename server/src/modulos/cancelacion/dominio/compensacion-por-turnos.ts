import { Monto } from '../../../compartido/dominio/monto.value-object';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { Compensacion, FormaDeDevolucion } from './compensacion';
import type {
  RangoDeCancelacion,
  ReglaDeCancelacion,
} from './regla-de-cancelacion';

const MS_POR_MINUTO = 60_000;

/** Un turno de la reserva con su parte del adelanto. */
export interface TurnoParaCompensar {
  inicio: Date;
  adelanto: Monto;
}

/** Lo que devuelve y retiene cada turno, con el rango que le tocó por su anticipación. */
export interface CompensacionDelTurno {
  inicio: Date;
  minutosDeAnticipacion: number;
  desdeHoras: number;
  porcentaje: number;
  /** Lo pagado de la parte del adelanto de este turno. */
  anticipo: string;
  devolucion: string;
  retenido: string;
}

/** La compensación de toda la reserva; el rango y la anticipación de arriba son los del primer turno. */
export interface CompensacionPorTurnos extends Compensacion {
  minutosDeAnticipacion: number;
  turnos: CompensacionDelTurno[];
}

export interface DatosPorTurnos {
  /** En orden, sin repetir su inicio. */
  turnos: TurnoParaCompensar[];
  pagado: Monto;
  /** Cuando se confirma la cancelación. */
  ahora: Date;
}

/**
 * Cada turno sigue la regla según cuánto falta para su inicio: el porcentaje de su rango se aplica a
 * lo pagado de su parte del adelanto, a 10 céntimos hacia arriba. Lo pagado de más se devuelve.
 */
export function calcularCompensacionPorTurnos(
  regla: ReglaDeCancelacion,
  { turnos, pagado, ahora }: DatosPorTurnos,
): CompensacionPorTurnos {
  exigirTurnosEnOrden(turnos, ahora);
  const anticipos = repartirLoPagado(turnos, pagado);
  const porTurno = turnos.map((turno, i) =>
    compensarTurno(regla, turno, anticipos[i], ahora),
  );
  const anticipo = sumar(anticipos);
  const devolucion = sumar(porTurno.map(({ centimos }) => centimos));
  const excedente = pagado.centimos - anticipo;
  const soles = (centimos: number) => Monto.desdeCentimos(centimos).enSoles();
  const [primero] = porTurno;
  return {
    desdeHoras: primero.detalle.desdeHoras,
    porcentaje: primero.detalle.porcentaje,
    formas: formasDeDevolver(porTurno, devolucion + excedente),
    devolucionDelAnticipo: soles(devolucion),
    retenido: soles(anticipo - devolucion),
    excedente: soles(excedente),
    totalADevolver: soles(devolucion + excedente),
    minutosDeAnticipacion: primero.detalle.minutosDeAnticipacion,
    turnos: porTurno.map(({ detalle }) => detalle),
  };
}

function exigirTurnosEnOrden(turnos: TurnoParaCompensar[], ahora: Date) {
  if (turnos.length === 0)
    throw new ValorInvalidoError('La reserva no tiene turnos que cancelar.');
  turnos.slice(1).forEach((turno, i) => {
    if (turno.inicio <= turnos[i].inicio)
      throw new ValorInvalidoError('Los turnos deben ir en orden.');
  });
  if (turnos[0].inicio < ahora)
    throw new ValorInvalidoError(
      'La reserva ya empezó: ya no se puede cancelar.',
    );
}

/**
 * Lo pagado del adelanto, en céntimos, repartido en proporción a la parte de cada turno. Lo que
 * sobra del redondeo va a la última hora y, si no cabe, a las anteriores.
 */
export function repartirLoPagado(
  turnos: TurnoParaCompensar[],
  pagado: Monto,
): number[] {
  const partes = turnos.map(({ adelanto }) => adelanto.centimos);
  const adelanto = sumar(partes);
  const cubierto = Math.min(adelanto, pagado.centimos);
  if (cubierto === adelanto) return partes;
  const anticipos = partes.map((parte) =>
    Math.floor((parte * cubierto) / adelanto),
  );
  let sobra = cubierto - sumar(anticipos);
  for (let i = anticipos.length - 1; i >= 0 && sobra > 0; i--) {
    const cabe = Math.min(sobra, partes[i] - anticipos[i]);
    anticipos[i] += cabe;
    sobra -= cabe;
  }
  return anticipos;
}

function compensarTurno(
  regla: ReglaDeCancelacion,
  turno: TurnoParaCompensar,
  anticipo: number,
  ahora: Date,
) {
  const minutosDeAnticipacion = Math.floor(
    (turno.inicio.getTime() - ahora.getTime()) / MS_POR_MINUTO,
  );
  const rango = regla.rangoPara(minutosDeAnticipacion);
  // A 10 céntimos hacia arriba, a favor del cliente, sin pasar de lo pagado de este turno.
  const exacta = Math.ceil((anticipo * rango.porcentaje) / 100);
  const centimos = Math.min(
    anticipo,
    Monto.desdeCentimos(exacta).haciaArriba().centimos,
  );
  const soles = (valor: number) => Monto.desdeCentimos(valor).enSoles();
  return {
    centimos,
    rango,
    detalle: {
      inicio: turno.inicio,
      minutosDeAnticipacion,
      desdeHoras: rango.desdeHoras,
      porcentaje: rango.porcentaje,
      anticipo: soles(anticipo),
      devolucion: soles(centimos),
      retenido: soles(anticipo - centimos),
    } satisfies CompensacionDelTurno,
  };
}

/**
 * Con algo por devolver, el dinero siempre está disponible; el crédito, solo si todas las horas que
 * devuelven parte de su adelanto caen en rangos que lo ofrecen.
 */
function formasDeDevolver(
  porTurno: { centimos: number; rango: RangoDeCancelacion }[],
  centimosADevolver: number,
): FormaDeDevolucion[] {
  if (centimosADevolver === 0) return [];
  const queDevuelven = porTurno.filter(({ centimos }) => centimos > 0);
  const conCredito =
    queDevuelven.length > 0 &&
    queDevuelven.every(
      ({ rango }) => rango.porcentaje > 0 && rango.ofreceCredito,
    );
  return conCredito ? ['DINERO', 'CREDITO'] : ['DINERO'];
}

const sumar = (valores: number[]) =>
  valores.reduce((total, valor) => total + valor, 0);
