import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  calcularCompensacion,
  type Compensacion,
  type FormaDeDevolucion,
  type RangoDeCancelacion,
  ReglaDeCancelacion,
} from '../../cancelacion/api-cancelacion';
import { esperaSuTurno } from './acciones-del-jugador';
import {
  type DevolucionPorLaPasarela,
  type LineaASuMedio,
  lineasASusMedios,
  type PagoDelTurno,
  repartirASusMedios,
} from './devolucion-a-sus-medios';
import { estadoALaVista, NOMBRE_DEL_ESTADO } from './reserva-a-la-vista';
import type { EstadoDeReserva } from './reserva.repository';

const MS_POR_MINUTO = 60_000;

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
}

/** Cómo se recibe lo que se devuelve: en recepción, como crédito o a los medios con que se pagó. */
export type FormaDeRecibir = FormaDeDevolucion | 'A_SUS_MEDIOS';

/** Lo que pasaría al cancelar ahora, para mostrarlo antes de confirmar. */
export type PrevisionDeCancelacion = Omit<Compensacion, 'formas'> & {
  formas: FormaDeRecibir[];
  /** Cuánto vuelve a cada medio si se elige así; null si ningún pago vuelve solo. */
  aSusMedios: LineaASuMedio[] | null;
  pagado: string;
  minutosDeAnticipacion: number;
};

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
  /** Lo que la pasarela devuelve sola, a cada cargo. */
  devolucionPorLaPasarela: Monto;
  devolucionesPorLaPasarela: DevolucionPorLaPasarela[];
  retenido: Monto;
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
 * Aplica la regla de la reserva con la anticipación de este momento. Sin nada pagado no hay
 * devoluciones, créditos ni retenciones.
 */
export function preverCancelacion(
  reserva: ReservaParaCancelar,
  ahora: Date,
): PrevisionDeCancelacion {
  exigirQueSePuedaCancelar(reserva, ahora);
  const minutosDeAnticipacion = Math.floor(
    (reserva.inicio.getTime() - ahora.getTime()) / MS_POR_MINUTO,
  );
  const regla = ReglaDeCancelacion.restaurar(reserva.rangos);
  // El adelanto se retiene hasta donde se pagó; sin pago no hay nada que retener ni devolver.
  const anticipo = Monto.desdeCentimos(
    Math.min(reserva.adelanto.centimos, reserva.pagado.centimos),
  );
  const compensacion = calcularCompensacion(regla, {
    anticipo,
    pagado: reserva.pagado,
    minutosDeAnticipacion,
  });
  return conLosMedios(compensacion, reserva, minutosDeAnticipacion);
}

/** Suma a lo calculado la devolución a los medios con que se pagó, si algún pago vuelve solo. */
export function conLosMedios(
  compensacion: Compensacion,
  reserva: Pick<ReservaParaCancelar, 'pagado' | 'pagos'>,
  minutosDeAnticipacion: number,
): PrevisionDeCancelacion {
  const aDevolver = Monto.desdeCentimos(
    enCentimos(compensacion.totalADevolver),
  );
  const aSusMedios =
    aDevolver.centimos > 0 ? lineasASusMedios(reserva.pagos, aDevolver) : null;
  return {
    ...compensacion,
    formas: aSusMedios
      ? ['A_SUS_MEDIOS', ...compensacion.formas]
      : compensacion.formas,
    aSusMedios,
    pagado: reserva.pagado.enSoles(),
    minutosDeAnticipacion,
  };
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
  | 'devolucionPorLaPasarela'
  | 'devolucionesPorLaPasarela'
>;

function repartir(
  prevision: PrevisionDeCancelacion,
  pagos: PagoDelTurno[],
  pedido: ConfirmacionDeCancelacion,
): Reparto {
  const aDevolver = Monto.desdeCentimos(enCentimos(prevision.totalADevolver));
  const forma = elegida(prevision.formas, pedido.forma, ELIGE_LA_FORMA);
  const formasDelResto = prevision.formas.filter(
    (una): una is FormaDeDevolucion => una !== 'A_SUS_MEDIOS',
  );
  if (forma !== 'A_SUS_MEDIOS') {
    const segun = (esta: FormaDeDevolucion) =>
      forma === esta ? aDevolver : Monto.desdeCentimos(0);
    return {
      devolucionEnDinero: segun('DINERO'),
      devolucionEnCredito: segun('CREDITO'),
      devolucionPorLaPasarela: Monto.desdeCentimos(0),
      devolucionesPorLaPasarela: [],
    };
  }
  const { porLaPasarela, resto } = repartirASusMedios(pagos, aDevolver);
  const restoEn =
    resto.centimos > 0
      ? elegida(formasDelResto, pedido.restoEn, ELIGE_EL_RESTO)
      : null;
  const segun = (esta: FormaDeDevolucion) =>
    restoEn === esta ? resto : Monto.desdeCentimos(0);
  return {
    devolucionEnDinero: segun('DINERO'),
    devolucionEnCredito: segun('CREDITO'),
    devolucionPorLaPasarela: Monto.desdeCentimos(
      aDevolver.centimos - resto.centimos,
    ),
    devolucionesPorLaPasarela: porLaPasarela,
  };
}

/** Exige el mismo resultado que se mostró y reparte lo pagado según la forma elegida. */
export function repartirSegunLaPrevision(
  prevision: PrevisionDeCancelacion,
  reserva: Pick<ReservaParaCancelar, 'pagado' | 'pagos'>,
  pedido: ConfirmacionDeCancelacion,
): Omit<DecisionDeCancelacion, 'motivo' | 'descripcion'> {
  if (prevision.totalADevolver !== pedido.totalADevolver)
    throw new CancelacionCambioError(prevision);
  return {
    minutosDeAnticipacion: prevision.minutosDeAnticipacion,
    desdeHoras: prevision.desdeHoras,
    porcentaje: prevision.porcentaje,
    pagado: reserva.pagado,
    ...repartir(prevision, reserva.pagos, pedido),
    retenido: Monto.desdeCentimos(enCentimos(prevision.retenido)),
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
