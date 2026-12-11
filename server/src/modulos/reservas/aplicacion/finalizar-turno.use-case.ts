import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import {
  decidirCierre,
  type OpcionesDeCierre,
  type RevisionDelCierre,
  revisarCierre,
} from '../dominio/finalizacion-del-turno';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import type { RegistroDeFinalizacion } from './registro-de-finalizacion.port';

/** Recepción revisa lo que falta y cierra el turno en juego con su hora real de término. */
export class FinalizarTurnoUseCase {
  constructor(
    private readonly registro: RegistroDeFinalizacion,
    private readonly reloj: Reloj,
  ) {}

  async consultar(codigo: string): Promise<RevisionDelCierre> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.registro.buscar(codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    return revisarCierre(reserva, this.reloj.ahora());
  }

  registrar(
    codigo: string,
    autor: number,
    opciones?: string | OpcionesDeCierre,
  ) {
    if (!esCodigoDeReserva(codigo))
      return Promise.reject(new ReservaNoEncontradaError());
    return this.registro.registrar(codigo, autor, (reserva) =>
      decidirCierre(reserva, this.reloj.ahora(), opciones),
    );
  }
}
