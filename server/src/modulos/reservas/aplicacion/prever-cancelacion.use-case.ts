import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  type PrevisionDeCancelacion,
  preverCancelacion,
} from '../dominio/cancelacion-del-jugador';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { RegistroDeCancelaciones } from './registro-de-cancelaciones.port';

/** Lo que pasaría si el titular cancela ahora, sin cambiar nada. */
export class PreverCancelacionUseCase {
  constructor(
    private readonly registro: Pick<RegistroDeCancelaciones, 'delTitular'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    titularId: number,
    codigo: string,
  ): Promise<PrevisionDeCancelacion> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.registro.delTitular(titularId, codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    return preverCancelacion(reserva, this.reloj.ahora());
  }
}
