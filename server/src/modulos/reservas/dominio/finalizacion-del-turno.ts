import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import type { Monto } from '../../../compartido/dominio/monto.value-object';
import { estadoALaVista, NOMBRE_DEL_ESTADO } from './reserva-a-la-vista';
import type { EstadoDeReserva } from './reserva.repository';

/** Lo que hace falta de una reserva para cerrar su turno. */
export interface ReservaParaFinalizar {
  codigo: string;
  estado: EstadoDeReserva;
  venceEn: Date | null;
  checkInEn: Date | null;
  fin: Date;
  /** Lo que falta cobrar del turno. */
  saldo: Monto;
  materialSinDevolver: boolean;
  /** Un cargo por material que el cliente aceptó y aún no se cobró; uno rechazado no impide cerrar. */
  cargoAceptadoPorCobrar: Monto | null;
}

/** La hora real de término y cuándo se confirmó; el fin programado no cambia. */
export interface Cierre {
  finReal: Date;
  finalizadaEn: Date;
}

export interface RevisionDelCierre {
  codigo: string;
  checkInEn: Date | null;
  fin: Date;
  ahora: Date;
  /** Pasado el fin programado y con check-in, se puede indicar a qué hora terminaron. */
  puedeEditarHora: boolean;
  /** Lo que impide cerrar, por concepto y con su importe. */
  faltantes: Record<string, string>;
}

const FUERA_DEL_RANGO =
  'La hora real debe estar entre el check-in y el momento actual.';
const SIN_HORA_MANUAL =
  'La hora real solo se puede indicar después del fin programado y con un check-in registrado.';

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
  return {
    codigo,
    checkInEn,
    fin,
    ahora,
    puedeEditarHora: ahora > fin && checkInEn !== null,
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

/** Cierra el turno si no falta nada; el sistema nunca pone una hora real por su cuenta. */
export function decidirCierre(
  reserva: ReservaParaFinalizar,
  ahora: Date,
  horaManual?: string,
): Cierre {
  const revision = revisarCierre(reserva, ahora);
  const faltantes = Object.values(revision.faltantes);
  if (faltantes.length > 0)
    throw new ConflictoError(faltantes.join(' '), revision.faltantes);
  return { finReal: horaReal(revision, horaManual), finalizadaEn: ahora };
}
