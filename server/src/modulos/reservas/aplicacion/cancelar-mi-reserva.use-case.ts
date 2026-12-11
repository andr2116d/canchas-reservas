import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  type ConfirmacionDeCancelacion,
  type DecisionDeCancelacion,
  decidirCancelacion,
} from '../dominio/cancelacion-del-jugador';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { AvisosDeReserva } from './avisos-de-reserva.port';
import type { RegistroDeCancelaciones } from './registro-de-cancelaciones.port';

/** Lo que confirma el titular: cómo recibir la devolución y el total que se le mostró. */
export type PedidoDeCancelacion = ConfirmacionDeCancelacion;

export interface ReservaCancelada {
  codigo: string;
  estado: 'CANCELADA';
  devolucionEnDinero: string;
  devolucionEnCredito: string;
  /** Lo que vuelve solo a la tarjeta o al Yape con que se pagó. */
  devolucionPorLaPasarela: string;
  /** Lo pagado con crédito, que vuelve solo al crédito. */
  devolucionAlCredito: string;
  retenido: string;
}

/**
 * El titular cancela su reserva: el turno queda libre y, si hay algo que devolver o
 * acreditar, queda pendiente para recepción y se avisa a recepción y a administración.
 */
export class CancelarMiReservaUseCase {
  constructor(
    private readonly registro: Pick<RegistroDeCancelaciones, 'cancelar'>,
    private readonly avisos: Pick<AvisosDeReserva, 'cancelacionConDevolucion'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    titularId: number,
    codigo: string,
    pedido: PedidoDeCancelacion,
  ): Promise<ReservaCancelada> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    const decision = await this.registro.cancelar(
      titularId,
      codigo,
      ahora,
      (reserva) => decidirCancelacion(reserva, ahora, pedido),
    );
    const { devolucionEnDinero, devolucionEnCredito } = decision;
    if (devolucionEnDinero.centimos + devolucionEnCredito.centimos > 0)
      await this.avisos.cancelacionConDevolucion(codigo);
    return aReservaCancelada(codigo, decision);
  }
}

/** Lo que responde una cancelación: cómo se repartió lo pagado. */
export function aReservaCancelada(
  codigo: string,
  decision: DecisionDeCancelacion,
): ReservaCancelada {
  const { devolucionEnDinero, devolucionEnCredito, retenido } = decision;
  return {
    codigo,
    estado: 'CANCELADA',
    devolucionEnDinero: devolucionEnDinero.enSoles(),
    devolucionEnCredito: devolucionEnCredito.enSoles(),
    devolucionPorLaPasarela: decision.devolucionPorLaPasarela.enSoles(),
    devolucionAlCredito: decision.devolucionAlCredito.enSoles(),
    retenido: retenido.enSoles(),
  };
}
