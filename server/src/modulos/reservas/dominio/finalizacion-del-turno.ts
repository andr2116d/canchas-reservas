import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import { estadoALaVista, NOMBRE_DEL_ESTADO } from './reserva-a-la-vista';
import type { EstadoDeReserva } from './reserva.repository';

/** Un turno de la reserva, con su inicio y fin programados. */
export interface RangoDeTurno {
  inicio: Date;
  fin: Date;
}

/** Lo que hace falta de una reserva para cerrar su turno. */
export interface ReservaParaFinalizar {
  codigo: string;
  estado: EstadoDeReserva;
  venceEn: Date | null;
  checkInEn: Date | null;
  fin: Date;
  /** Turnos seguidos de la reserva en orden cronológico; si se omite se asume sin horas liberables. */
  turnos?: RangoDeTurno[];
  /** Lo que falta cobrar del turno. */
  saldo: Monto;
  materialSinDevolver: boolean;
  /** Un cargo por material que el cliente aceptó y aún no se cobró; uno rechazado no impide cerrar. */
  cargoAceptadoPorCobrar: Monto | null;
}

/** La hora real de término, cuándo se confirmó y qué turnos sin empezar se liberaron; el fin programado no cambia. */
export interface Cierre {
  finReal: Date;
  finalizadaEn: Date;
  turnosLiberados: RangoDeTurno[];
}

export interface TurnoDelCierre extends RangoDeTurno {
  sinEmpezar: boolean;
}

export interface RevisionDelCierre {
  codigo: string;
  checkInEn: Date | null;
  fin: Date;
  ahora: Date;
  /** Pasado el fin programado y con check-in, se puede indicar a qué hora terminaron. */
  puedeEditarHora: boolean;
  /** Turnos de la reserva indicando cuáles aún no empezaron. */
  turnos: TurnoDelCierre[];
  /** Turnos sin empezar que se liberarían si recepción marca «Se fueron antes». */
  turnosPorLiberar: RangoDeTurno[];
  /** Lo que impide cerrar, por concepto y con su importe. */
  faltantes: Record<string, string>;
}

/** Opciones al confirmar el cierre: otra hora real o liberar turnos que aún no empezaron. */
export interface OpcionesDeCierre {
  finVisto?: string;
  horaManual?: string;
  liberarTurnos?: boolean;
  /** Inicio del primer turno que recepción vio por liberar, para evitar cambios mientras confirmaba. */
  liberarDesde?: string;
}

const FUERA_DEL_RANGO =
  'La hora real debe estar entre el check-in y el momento actual.';
const SIN_HORA_MANUAL =
  'La hora real solo se puede indicar después del fin programado y con un check-in registrado.';
const SIN_HORA_CON_LIBERACION =
  'No se puede indicar otra hora real al liberar turnos sin empezar.';
const LIBERAR_DESDE_SIN_LIBERAR =
  'Solo se indica desde qué hora liberar cuando se marcan turnos por liberar.';
const LIBERAR_DESDE_INVALIDO =
  'La hora de inicio de liberación no es válida.';
const SIN_TURNOS_POR_LIBERAR =
  'Todos los turnos de la reserva ya empezaron: no quedan horas por liberar.';
const TURNOS_CAMBIARON =
  'Mientras confirmabas cambió la lista de horas por liberar. Revisa los turnos y vuelve a confirmar.';

function exigirQueEsteEnJuego(reserva: ReservaParaFinalizar, ahora: Date) {
  const estado = estadoALaVista(reserva, ahora);
  if (estado === 'FINALIZADA')
    throw new ConflictoError('La reserva ya se finalizó.', {});
  if (estado !== 'EN_JUEGO')
    throw new ConflictoError(
      `La reserva está ${NOMBRE_DEL_ESTADO[estado]}. Solo se puede finalizar una reserva en juego.`,
      {},
    );
}

function faltantesDe({
  saldo,
  materialSinDevolver,
  cargoAceptadoPorCobrar,
}: ReservaParaFinalizar): Record<string, string> {
  return {
    ...(saldo.centimos > 0 && {
      saldo: `Falta cobrar S/ ${saldo.enSoles()} por el turno.`,
    }),
    ...(materialSinDevolver && {
      devolucion: 'Falta registrar la devolución del material entregado.',
    }),
    ...(cargoAceptadoPorCobrar && {
      cargo: `Falta cobrar S/ ${cargoAceptadoPorCobrar.enSoles()} por material perdido o roto.`,
    }),
  };
}

/** Lo que se revisa antes de cerrar: solo una reserva en juego, con lo que falte por cerrar. */
export function revisarCierre(
  reserva: ReservaParaFinalizar,
  ahora: Date,
): RevisionDelCierre {
  exigirQueEsteEnJuego(reserva, ahora);
  const { codigo, checkInEn, fin } = reserva;
  const turnos: TurnoDelCierre[] = (reserva.turnos ?? [])
    .slice()
    .sort((a, b) => a.inicio.getTime() - b.inicio.getTime())
    .map(({ inicio, fin: finDelTurno }) => ({
      inicio,
      fin: finDelTurno,
      sinEmpezar: inicio > ahora,
    }));
  const turnosPorLiberar = turnos
    .filter((turno) => turno.sinEmpezar)
    .map(({ inicio, fin: finDelTurno }) => ({ inicio, fin: finDelTurno }));
  return {
    codigo,
    checkInEn,
    fin,
    ahora,
    puedeEditarHora: ahora > fin && checkInEn !== null,
    turnos,
    turnosPorLiberar,
    faltantes: faltantesDe(reserva),
  };
}

/** La hora real: la de la confirmación o, pasado el fin, la que se indique entre el check-in y ahora. */
function horaReal(revision: RevisionDelCierre, horaManual?: string): Date {
  if (horaManual === undefined) return revision.ahora;
  if (!revision.puedeEditarHora)
    throw new ReglaInvalidaError({ finReal: SIN_HORA_MANUAL });
  const finReal = new Date(horaManual);
  const valida =
    Number.isFinite(finReal.getTime()) &&
    finReal <= revision.ahora &&
    (revision.checkInEn === null || finReal >= revision.checkInEn);
  if (!valida) throw new ReglaInvalidaError({ finReal: FUERA_DEL_RANGO });
  return finReal;
}

function turnosALiberar(
  revision: RevisionDelCierre,
  { horaManual, liberarTurnos, liberarDesde }: OpcionesDeCierre,
): RangoDeTurno[] {
  if (!liberarTurnos) {
    if (liberarDesde !== undefined)
      throw new ReglaInvalidaError({ liberarDesde: LIBERAR_DESDE_SIN_LIBERAR });
    return [];
  }
  if (horaManual !== undefined)
    throw new ReglaInvalidaError({ finReal: SIN_HORA_CON_LIBERACION });
  if (revision.turnosPorLiberar.length === 0)
    throw new ConflictoError(SIN_TURNOS_POR_LIBERAR, {});
  if (liberarDesde !== undefined) {
    const desde = new Date(liberarDesde);
    if (!Number.isFinite(desde.getTime()))
      throw new ReglaInvalidaError({ liberarDesde: LIBERAR_DESDE_INVALIDO });
    if (desde.getTime() !== revision.turnosPorLiberar[0].inicio.getTime())
      throw new ConflictoError(TURNOS_CAMBIARON, {});
  }
  return revision.turnosPorLiberar;
}

/** Cierra el turno si no falta nada; el sistema nunca pone una hora real por su cuenta. */
export function decidirCierre(
  reserva: ReservaParaFinalizar,
  ahora: Date,
  opciones: string | OpcionesDeCierre = {},
): Cierre {
  const normalizadas: OpcionesDeCierre =
    typeof opciones === 'string' ? { horaManual: opciones } : opciones;
  const revision = revisarCierre(reserva, ahora);
  if (normalizadas.finVisto !== undefined && new Date(normalizadas.finVisto).getTime() !== revision.fin.getTime())
    throw new ConflictoError('La hora de fin cambió. Revisa la reserva antes de finalizar.', {});
  const faltantes = Object.values(revision.faltantes);
  if (faltantes.length > 0)
    throw new ConflictoError(faltantes.join(' '), revision.faltantes);
  const turnosLiberados = turnosALiberar(revision, normalizadas);
  return {
    finReal: horaReal(revision, normalizadas.horaManual),
    finalizadaEn: ahora,
    turnosLiberados,
  };
}
