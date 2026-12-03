import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { horaDeFin } from '../dominio/reserva-a-la-vista';
import type {
  MotivoDeCancelacion,
  PrevisionDeCancelacion,
} from '../dominio/cancelacion-del-jugador';
import {
  decidirCancelacionEnRecepcion,
  type PedidoDeRecepcion,
  preverCancelacionEnRecepcion,
} from '../dominio/cancelacion-en-recepcion';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { AvisosDeReserva } from './avisos-de-reserva.port';
import {
  aReservaCancelada,
  type ReservaCancelada,
} from './cancelar-mi-reserva.use-case';
import type { RegistroDeCancelaciones } from './registro-de-cancelaciones.port';

/** La previsión con la reserva que se va a cancelar, para que el personal confirme que es la correcta. */
export type PrevisionEnRecepcion = PrevisionDeCancelacion & {
  reserva: {
    codigo: string;
    cliente: string;
    cancha: string;
    fecha: string;
    desde: string;
    hasta: string;
  };
};

/** Lo que pasaría si el personal cancela ahora con ese motivo, sin cambiar nada. */
export class PreverCancelacionEnRecepcionUseCase {
  constructor(
    private readonly registro: Pick<RegistroDeCancelaciones, 'buscar'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    codigo: string,
    motivo: MotivoDeCancelacion,
  ): Promise<PrevisionEnRecepcion> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.registro.buscar(codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    return {
      ...preverCancelacionEnRecepcion(reserva, this.reloj.ahora(), motivo),
      reserva: {
        codigo: reserva.codigo,
        cliente: reserva.cliente,
        cancha: reserva.cancha,
        fecha: fechaEnLima(reserva.inicio),
        desde: horaEnLima(reserva.inicio),
        hasta: horaDeFin(reserva),
      },
    };
  }
}

/**
 * El personal cancela a pedido del cliente o por una falla del local: queda quién la canceló
 * y el titular recibe el aviso. Lo que haya que devolver o acreditar queda pendiente.
 */
export class CancelarEnRecepcionUseCase {
  constructor(
    private readonly registro: Pick<
      RegistroDeCancelaciones,
      'cancelarEnRecepcion'
    >,
    private readonly avisos: Pick<AvisosDeReserva, 'reservaCancelada'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    codigo: string,
    personalId: number,
    pedido: PedidoDeRecepcion,
  ): Promise<ReservaCancelada> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    const { decision, titularId } = await this.registro.cancelarEnRecepcion(
      codigo,
      personalId,
      ahora,
      (reserva) => decidirCancelacionEnRecepcion(reserva, ahora, pedido),
    );
    await this.avisos.reservaCancelada(codigo, titularId);
    return aReservaCancelada(codigo, decision);
  }
}
