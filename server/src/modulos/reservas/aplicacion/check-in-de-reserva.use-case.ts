import { Inject, Injectable } from '@nestjs/common';
import { RELOJ, type Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  limitesDeLlegada,
  type VentanaDeLlegada,
} from '../../adelanto/api-adelanto';
import {
  type Cobro,
  type CobroSolicitado,
  validarCobroPresencial,
} from '../../../compartido/dominio/cobro';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import {
  estadoALaVista,
  NOMBRE_DEL_ESTADO,
} from '../dominio/reserva-a-la-vista';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { EstadoDeReserva } from '../dominio/reserva.repository';

export const REGISTRO_DE_CHECK_IN = Symbol('REGISTRO_DE_CHECK_IN');

/** Quién reservó y si recepción ya comparó su cuenta con su documento físico. */
export interface TitularDelCheckIn {
  id: number;
  identidadValidada: boolean;
  tieneDocumento?: boolean;
}

export interface ReservaParaCheckIn {
  codigo: string;
  titular: TitularDelCheckIn;
  estado: EstadoDeReserva;
  inicio: Date;
  fin: Date;
  /** Inicio del último turno de la reserva; con un solo turno coincide con `inicio`. */
  inicioDelUltimoTurno?: Date;
  venceEn: Date | null;
  precio: Monto;
  pagado: Monto;
  checkInEn: Date | null;
  ventana: VentanaDeLlegada | null;
  /** Administración corrigió una ausencia marcada por error. */
  ausenciaCorregida: boolean;
}

export type DetalleDelCheckIn =
  | {
      tipo: 'listo';
      codigo: string;
      titular: TitularDelCheckIn;
      precio: string;
      pagado: string;
      saldo: string;
    }
  | {
      tipo: 'ya-realizado';
      codigo: string;
      titular: TitularDelCheckIn;
      checkInEn: Date;
    };

export type ResultadoDelCheckIn =
  | { tipo: 'realizado'; codigo: string; checkInEn: Date }
  | Extract<DetalleDelCheckIn, { tipo: 'ya-realizado' }>;

type Cobrar = (
  reserva: ReservaParaCheckIn,
) => Cobro | Extract<DetalleDelCheckIn, { tipo: 'ya-realizado' }> | undefined;

export interface RegistroDeCheckIn {
  buscar(codigo: string): Promise<ReservaParaCheckIn | undefined>;
  registrar(
    codigo: string,
    recepcionistaId: number,
    checkInEn: Date,
    decidirCobro: Cobrar,
  ): Promise<ResultadoDelCheckIn>;
}

/**
 * Si administración corrigió una ausencia, recepción puede hacer el check-in aunque haya
 * pasado la tolerancia, mientras el turno no termine.
 */
function llegadaTardiaPermitida(reserva: ReservaParaCheckIn, ahora: Date) {
  return reserva.ausenciaCorregida && ahora < reserva.fin;
}

function preparar(reserva: ReservaParaCheckIn, ahora: Date): DetalleDelCheckIn {
  const estado = estadoALaVista(reserva, ahora);
  if (estado === 'EN_JUEGO' && reserva.checkInEn) {
    return {
      tipo: 'ya-realizado',
      codigo: reserva.codigo,
      titular: reserva.titular,
      checkInEn: reserva.checkInEn,
    };
  }
  if (estado !== 'CONFIRMADA')
    throw new ConflictoError(
      `La reserva está ${NOMBRE_DEL_ESTADO[estado]}. Solo se puede hacer check-in de una reserva confirmada.`,
      {},
    );
  if (fechaEnLima(reserva.inicio) !== fechaEnLima(ahora)) {
    throw new ConflictoError(
      'Solo se puede hacer check-in de reservas de hoy, en la hora de Lima.',
      {},
    );
  }
  const { desde, hasta } = limitesDeLlegada(
    reserva.inicio,
    reserva.ventana ?? undefined,
    reserva.inicioDelUltimoTurno,
  );
  if (ahora < desde)
    throw new ConflictoError(
      `El check-in se puede hacer desde las ${horaEnLima(desde)}.`,
      {},
    );
  if (ahora > hasta && !llegadaTardiaPermitida(reserva, ahora))
    throw new ConflictoError(
      `La ventana de check-in fue de ${horaEnLima(desde)} a ${horaEnLima(hasta)} y ya terminó.`,
      {},
    );
  return {
    tipo: 'listo',
    codigo: reserva.codigo,
    titular: reserva.titular,
    precio: reserva.precio.enSoles(),
    pagado: reserva.pagado.enSoles(),
    saldo: Monto.desdeCentimos(
      Math.max(0, reserva.precio.centimos - reserva.pagado.centimos),
    ).enSoles(),
  };
}

@Injectable()
export class CheckInDeReservaUseCase {
  constructor(
    @Inject(REGISTRO_DE_CHECK_IN) private readonly registro: RegistroDeCheckIn,
    @Inject(RELOJ) private readonly reloj: Reloj,
  ) {}

  async consultar(codigo: string): Promise<DetalleDelCheckIn> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.registro.buscar(codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    return preparar(reserva, this.reloj.ahora());
  }

  ejecutar(
    codigo: string,
    recepcionistaId: number,
    datos: CobroSolicitado,
  ): Promise<ResultadoDelCheckIn> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    return this.registro.registrar(
      codigo,
      recepcionistaId,
      ahora,
      (reserva) => {
        const detalle = preparar(reserva, ahora);
        if (detalle.tipo === 'ya-realizado') return detalle;
        if (detalle.saldo === '0.00') return undefined;
        const saldo = Monto.crear(detalle.saldo);
        return validarCobroPresencial(
          datos,
          (monto) => {
            if (monto.centimos < saldo.centimos) {
              const falta = Monto.desdeCentimos(
                saldo.centimos - monto.centimos,
              ).enSoles();
              throw new ValorInvalidoError(`Falta cobrar S/ ${falta}.`);
            }
            if (monto.centimos > saldo.centimos) {
              throw new ValorInvalidoError(
                `Corrige el monto. El saldo es S/ ${saldo.enSoles()}.`,
              );
            }
          },
          undefined,
          { monto: saldo, sentido: 'COBRO' },
        );
      },
    );
  }
}
