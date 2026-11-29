import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { esCodigoDeReserva } from '../dominio/codigo-de-reserva';
import {
  estadoALaVista,
  NOMBRE_DEL_ESTADO,
} from '../dominio/reserva-a-la-vista';
import type { EstadoDeReserva } from '../dominio/reserva.repository';
import { ReservaNoEncontradaError } from '../dominio/reserva-no-encontrada.error';
import type { CargoDeMaterial } from './cobrar-material';

export const REGISTRO_DE_FINALIZACION = Symbol('REGISTRO_DE_FINALIZACION');

export interface ReservaParaFinalizar {
  codigo: string;
  estado: EstadoDeReserva;
  venceEn: Date | null;
  checkInEn: Date | null;
  fin: Date;
  saldo: Monto;
  materialSinDevolver: boolean;
  cargo: CargoDeMaterial | null;
}

export interface Cierre {
  finReal: Date;
  finalizadaEn: Date;
}

export interface RegistroDeFinalizacion {
  buscar(codigo: string): Promise<ReservaParaFinalizar | undefined>;
  registrar(
    codigo: string,
    autor: number,
    preparar: (reserva: ReservaParaFinalizar) => Cierre,
  ): Promise<Cierre>;
}

function revisar(reserva: ReservaParaFinalizar, ahora: Date) {
  const estado = estadoALaVista(reserva, ahora);
  if (estado === 'FINALIZADA')
    throw new ConflictoError('La reserva ya se finalizó.', {});
  if (estado !== 'EN_JUEGO') {
    throw new ConflictoError(
      `La reserva está ${NOMBRE_DEL_ESTADO[estado]}. Solo se puede finalizar una reserva en juego.`,
      {},
    );
  }
  const { saldo, materialSinDevolver, cargo, checkInEn, fin, codigo } = reserva;
  const faltantes = {
    ...(saldo.centimos > 0 && {
      saldo: `Falta cobrar S/ ${saldo.enSoles()} por el turno.`,
    }),
    ...(materialSinDevolver && {
      devolucion: 'Falta registrar la devolución del material entregado.',
    }),
    ...(cargo?.estadoDelCargo === 'PENDIENTE' &&
      cargo.decisionDelCargo === 'ACEPTADO' && {
        cargo: `Falta cobrar S/ ${cargo.total} por material perdido o roto.`,
      }),
  };
  return {
    codigo,
    checkInEn,
    fin,
    ahora,
    puedeEditarHora: ahora > fin && checkInEn !== null,
    faltantes,
  };
}

@Injectable()
export class FinalizarTurnoUseCase {
  constructor(
    @Inject(REGISTRO_DE_FINALIZACION)
    private readonly registro: RegistroDeFinalizacion,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  async consultar(codigo: string) {
    const reserva =
      esCodigoDeReserva(codigo) && (await this.registro.buscar(codigo));
    if (!reserva) throw new ReservaNoEncontradaError();
    return revisar(reserva, this.reloj.ahora());
  }

  registrar(codigo: string, autor: number, horaManual?: string) {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    return this.registro.registrar(codigo, autor, (reserva) => {
      const ahora = this.reloj.ahora();
      const { faltantes, puedeEditarHora, checkInEn } = revisar(reserva, ahora);
      if (Object.keys(faltantes).length) {
        throw new ConflictoError(Object.values(faltantes).join(' '), faltantes);
      }
      const finReal = horaManual === undefined ? ahora : new Date(horaManual);
      if (
        (horaManual !== undefined &&
          (!puedeEditarHora ||
            !Number.isFinite(+finReal) ||
            finReal > ahora)) ||
        (checkInEn && finReal < checkInEn)
      ) {
        throw new ReglaInvalidaError({
          finReal: puedeEditarHora
            ? 'La hora real debe estar entre el check-in y el momento actual.'
            : 'La hora real solo se puede indicar después del fin programado y con un check-in registrado.',
        });
      }
      return { finReal, finalizadaEn: ahora };
    });
  }
}
