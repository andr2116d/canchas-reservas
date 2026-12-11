import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  calcularCompensacionPorTurnos,
  type Compensacion,
  type CompensacionDelTurno,
  type FormaDeDevolucion,
  type RangoDeCancelacion,
  ReglaDeCancelacion,
  type TurnoParaCompensar,
} from '../../cancelacion/api-cancelacion';
import { esperaSuTurno } from './acciones-del-jugador';
import {
  type DevolucionPorLaPasarela,
  type LineaASuMedio,
  lineasASusMedios,
  type PagoDelTurno,
  repartirASusMedios,
  sinRecepcionParaTarjetaOCredito,
} from './devolucion-a-sus-medios';
import { estadoALaVista, NOMBRE_DEL_ESTADO } from './reserva-a-la-vista';
import type { EstadoDeReserva } from './reserva.repository';

/** Lo que hace falta de una reserva para cancelarla: su estado, su turno, su regla y lo pagado. */
export interface ReservaParaCancelar {
  estado: EstadoDeReserva;
  inicio: Date;
  venceEn: Date | null;
  adelanto: Monto;
  /** Lo pagado por el turno, sin el material. */
  pagado: Monto;
  /** Los mismos pagos, uno por uno y en el orden en que se hicieron. */
  pagos: PagoDelTurno[];
  /** La regla de cancelación que guardó la reserva al crearse. */
  rangos: RangoDeCancelacion[];
  /** Sus turnos en orden, cada uno con su parte del adelanto: la regla se aplica hora por hora. */
  turnos: TurnoParaCompensar[];
  /** Sin cuenta: solo devuelve al medio de pago en línea, sin crédito ni todo en recepción. */
  invitada?: boolean;
}

/** Cómo se recibe lo que se devuelve: en recepción, como crédito o a los medios con que se pagó. */
export type FormaDeRecibir = FormaDeDevolucion | 'A_SUS_MEDIOS';

/** Lo que pasaría al cancelar ahora, para mostrarlo antes de confirmar. */
export type PrevisionDeCancelacion = Omit<Compensacion, 'formas'> & {
  formas: FormaDeRecibir[];
  /** Cuánto vuelve a cada medio si se elige así; null si ningún pago vuelve solo. */
  aSusMedios: LineaASuMedio[] | null;
  pagado: string;
  /** Hasta el inicio del primer turno. */
  minutosDeAnticipacion: number;
  /** Lo que devuelve y retiene cada turno, con su anticipación y su rango. */
  turnos: CompensacionDelTurno[];
};

/** Lo que se guarda de cada turno al cancelar. */
export interface TurnoCancelado {
  inicio: Date;
  minutosDeAnticipacion: number;
  desdeHoras: number;
  porcentaje: number;
  anticipo: Monto;
  devuelto: Monto;
  retenido: Monto;
}

/** Por qué se cancela: a pedido del cliente se aplica la regla; por una falla del local, el 100 %. */
export type MotivoDeCancelacion = 'A_PEDIDO_DEL_CLIENTE' | 'FALLA_DEL_LOCAL';

/** Lo que se confirma: cómo recibir la devolución y el total que se mostró. */
export interface ConfirmacionDeCancelacion {
  forma?: FormaDeRecibir;
  /** A los medios: cómo recibir lo que no vuelve solo (QR, pagos en el local, crédito usado). */
  restoEn?: FormaDeDevolucion;
  totalADevolver: string;
}

/** Lo que se guarda al confirmar: el motivo, el rango aplicado y lo pagado repartido. */
export interface DecisionDeCancelacion {
  motivo: MotivoDeCancelacion;
  /** Qué falló en el local; vacío a pedido del cliente. */
  descripcion: string | null;
  minutosDeAnticipacion: number;
  desdeHoras: number;
  porcentaje: number;
  pagado: Monto;
  devolucionEnDinero: Monto;
  devolucionEnCredito: Monto;
  /** Lo pagado con crédito que vuelve solo al saldo del titular. */
  devolucionAlCredito: Monto;
  /** Lo que la pasarela devuelve sola, a cada cargo. */
  devolucionPorLaPasarela: Monto;
  devolucionesPorLaPasarela: DevolucionPorLaPasarela[];
  retenido: Monto;
  turnos: TurnoCancelado[];
}

/** El resultado cambió entre lo que se mostró y la confirmación: se da el nuevo. */
export class CancelacionCambioError extends ConflictoError {
  constructor(prevision: PrevisionDeCancelacion) {
    super(
      'Lo que se devuelve cambió. Revisa los montos nuevos y confirma otra vez.',
      {},
      { prevision },
    );
  }
}

/**
 * Una reserva pendiente de pago o confirmada se cancela; con un pago por validar se espera su
 * resultado. Por una falla del local no hace falta que el turno no haya empezado.
 */
export function exigirQueSePuedaCancelar(
  reserva: ReservaParaCancelar,
  ahora: Date,
  { antesDelInicio }: { antesDelInicio: boolean } = { antesDelInicio: true },
) {
  const estado = estadoALaVista(reserva, ahora);
  if (estado === 'PENDIENTE_DE_VALIDACION')
    throw new ConflictoError(
      'Hay un pago por validar: espera su resultado antes de cancelar.',
      {},
    );
  const aTiempo = !antesDelInicio || reserva.inicio > ahora;
  if (esperaSuTurno(estado) && aTiempo) return;
  const motivo = esperaSuTurno(estado)
    ? 'La reserva ya empezó'
    : `La reserva está ${NOMBRE_DEL_ESTADO[estado]}`;
  throw new ConflictoError(`${motivo}: ya no se puede cancelar.`, {});
}

/**
 * Aplica la regla de la reserva hora por hora, con la anticipación de este momento hasta el inicio
 * de cada turno. Sin nada pagado no hay devoluciones, créditos ni retenciones.
 */
export function preverCancelacion(
  reserva: ReservaParaCancelar,
  ahora: Date,
): PrevisionDeCancelacion {
  exigirQueSePuedaCancelar(reserva, ahora);
  // El adelanto se retiene hasta donde se pagó; sin pago no hay nada que retener ni devolver.
  const compensacion = calcularCompensacionPorTurnos(
    ReglaDeCancelacion.restaurar(reserva.rangos),
    { turnos: reserva.turnos, pagado: reserva.pagado, ahora },
  );
  return conLosMedios(compensacion, reserva);
}

/** Lo calculado para toda la reserva y cada turno, antes de elegir cómo recibirlo. */
export type CompensacionDeLaReserva = Compensacion & {
  minutosDeAnticipacion: number;
  turnos: CompensacionDelTurno[];
};

/** Suma a lo calculado la devolución a los medios con que se pagó, si algún pago vuelve solo. */
export function conLosMedios(
  compensacion: CompensacionDeLaReserva,
  reserva: Pick<ReservaParaCancelar, 'pagado' | 'pagos' | 'invitada'>,
): PrevisionDeCancelacion {
  const aDevolver = Monto.desdeCentimos(enCentimos(compensacion.totalADevolver));
  const aSusMedios = aDevolver.centimos > 0 ? lineasASusMedios(reserva.pagos, aDevolver) : null;
  const formasDelResto = sinRecepcionParaTarjetaOCredito(compensacion.formas, aSusMedios);
  const formas: FormaDeRecibir[] = !reserva.invitada
    ? aSusMedios ? ['A_SUS_MEDIOS', ...formasDelResto] : compensacion.formas
    : aSusMedios ? ['A_SUS_MEDIOS'] : compensacion.formas.filter((f) => f !== 'CREDITO');
  return { ...compensacion, formas, aSusMedios, pagado: reserva.pagado.enSoles() };
}

/** Los soles que da el cálculo («22.63»), en céntimos. */
const enCentimos = (soles: string) => Math.round(Number(soles) * 100);

/** La forma pedida entre las ofrecidas; con una sola, esa. */
function elegida<F extends string>(
  formas: F[],
  pedida: F | undefined,
  error: Record<string, string>,
): F | null {
  if (formas.length === 0) return null;
  const forma = pedida ?? (formas.length === 1 ? formas[0] : undefined);
  if (!forma || !formas.includes(forma)) throw new ReglaInvalidaError(error);
  return forma;
}

const ELIGE_LA_FORMA = { forma: 'Elige cómo recibir la devolución.' };
const ELIGE_EL_RESTO = {
  restoEn:
    'Elige si lo que no vuelve a su medio va como crédito o en recepción.',
};

/** Lo que va en recepción y en crédito, y lo que devuelve sola la pasarela. */
type Reparto = Pick<
  DecisionDeCancelacion,
  | 'devolucionEnDinero'
  | 'devolucionEnCredito'
  | 'devolucionAlCredito'
  | 'devolucionPorLaPasarela'
  | 'devolucionesPorLaPasarela'
>;

function repartir(
  prevision: PrevisionDeCancelacion,
  reserva: Pick<ReservaParaCancelar, 'pagos' | 'invitada'>,
  pedido: ConfirmacionDeCancelacion,
): Reparto {
  const aDevolver = Monto.desdeCentimos(enCentimos(prevision.totalADevolver));
  const forma = elegida(prevision.formas, pedido.forma, ELIGE_LA_FORMA);
  // Lo que no vuelve solo (QR, pagos en el local) nunca es de una tarjeta ni del crédito.
  const formasDelResto: FormaDeDevolucion[] =
    !reserva.invitada && prevision.formas.includes('CREDITO')
      ? ['DINERO', 'CREDITO']
      : ['DINERO'];
  if (forma !== 'A_SUS_MEDIOS') {
    const segun = (esta: FormaDeDevolucion) =>
      forma === esta ? aDevolver : Monto.desdeCentimos(0);
    return {
      devolucionEnDinero: segun('DINERO'),
      devolucionEnCredito: segun('CREDITO'),
      devolucionAlCredito: Monto.desdeCentimos(0),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
      devolucionesPorLaPasarela: [],
    };
  }
  const { porLaPasarela, alCredito, resto } = repartirASusMedios(
    reserva.pagos,
    aDevolver,
  );
  const restoEn =
    resto.centimos > 0
      ? elegida(formasDelResto, pedido.restoEn, ELIGE_EL_RESTO)
      : null;
  const segun = (esta: FormaDeDevolucion) =>
    restoEn === esta ? resto : Monto.desdeCentimos(0);
  return {
    devolucionEnDinero: segun('DINERO'),
    devolucionEnCredito: segun('CREDITO'),
    devolucionAlCredito: alCredito,
    devolucionPorLaPasarela: Monto.desdeCentimos(
      aDevolver.centimos - resto.centimos - alCredito.centimos,
    ),
    devolucionesPorLaPasarela: porLaPasarela,
  };
}

/** Exige el mismo resultado que se mostró y reparte lo pagado según la forma elegida. */
export function repartirSegunLaPrevision(
  prevision: PrevisionDeCancelacion,
  reserva: Pick<ReservaParaCancelar, 'pagado' | 'pagos' | 'invitada'>,
  pedido: ConfirmacionDeCancelacion,
): Omit<DecisionDeCancelacion, 'motivo' | 'descripcion'> {
  if (prevision.totalADevolver !== pedido.totalADevolver)
    throw new CancelacionCambioError(prevision);
  return {
    minutosDeAnticipacion: prevision.minutosDeAnticipacion,
    desdeHoras: prevision.desdeHoras,
    porcentaje: prevision.porcentaje,
    pagado: reserva.pagado,
    ...repartir(prevision, reserva, pedido),
    retenido: Monto.desdeCentimos(enCentimos(prevision.retenido)),
    turnos: prevision.turnos.map(aTurnoCancelado),
  };
}

function aTurnoCancelado(turno: CompensacionDelTurno): TurnoCancelado {
  const monto = (soles: string) => Monto.desdeCentimos(enCentimos(soles));
  return {
    inicio: turno.inicio,
    minutosDeAnticipacion: turno.minutosDeAnticipacion,
    desdeHoras: turno.desdeHoras,
    porcentaje: turno.porcentaje,
    anticipo: monto(turno.anticipo),
    devuelto: monto(turno.devolucion),
    retenido: monto(turno.retenido),
  };
}

/** El titular cancela a pedido propio: la regla de su reserva, con el resultado que se le mostró. */
export function decidirCancelacion(
  reserva: ReservaParaCancelar,
  ahora: Date,
  pedido: ConfirmacionDeCancelacion,
): DecisionDeCancelacion {
  return {
    motivo: 'A_PEDIDO_DEL_CLIENTE',
    descripcion: null,
    ...repartirSegunLaPrevision(
      preverCancelacion(reserva, ahora),
      reserva,
      pedido,
    ),
  };
}
