import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import {
  fechaEnLima,
  horaEnLima,
} from '../../../compartido/dominio/momento-en-lima';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import {
  decidirRecorte,
  type PedidoDeRecorte,
  type PrevisionDeRecorte,
  preverRecorte,
  type ReservaParaRecortar,
} from '../dominio/recorte-de-turnos';
import { estadoALaVista, horaDeFin } from '../dominio/reserva-a-la-vista';
import type { RegistroDeRecortes } from './registro-de-recortes.port';

export interface PrevisionDeRecorteEnRecepcion extends PrevisionDeRecorte {
  maximoQuitable: number;
  reserva: {
    codigo: string;
    estado: 'CONFIRMADA' | 'EN_JUEGO';
    titular: { id: number; identidadValidada: boolean };
    cliente: string;
    cancha: string;
    fecha: string;
    desde: string;
    hasta: string;
  };
}

export interface ResultadoDelRecorte {
  recorteId: number;
  codigo: string;
  finNuevo: string;
  precioNuevo: string;
  retenido: string;
  devolucionEnDinero: string;
  devolucionEnCredito: string;
  devolucionPorLaPasarela: string;
  devolucionAlCredito: string;
  entregadoEnElActo: boolean;
  cobradoEnElActo: string;
}

function maximoQuitableDe(reserva: ReservaParaRecortar, ahora: Date): number {
  let sinEmpezarAlFinal = 0;
  for (let i = reserva.turnos.length - 1; i >= 1; i--) {
    if (reserva.turnos[i].inicio > ahora) sinEmpezarAlFinal++;
    else break;
  }
  return sinEmpezarAlFinal;
}

/** Calcula qué pasaría al quitar los últimos `cantidad` turnos sin modificar nada. */
export class PreverRecorteDeTurnosUseCase {
  constructor(
    private readonly registro: Pick<RegistroDeRecortes, 'buscar'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    codigo: string,
    cantidad = 1,
  ): Promise<PrevisionDeRecorteEnRecepcion> {
    const reserva = esCodigoDeReserva(codigo)
      ? await this.registro.buscar(codigo)
      : undefined;
    if (!reserva) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    const prevision = preverRecorte(reserva, cantidad, ahora);
    const primero = reserva.turnos[0];
    const ultimo = reserva.turnos[reserva.turnos.length - 1];
    const estado = estadoALaVista(reserva, ahora) as 'CONFIRMADA' | 'EN_JUEGO';
    return {
      ...prevision,
      maximoQuitable: maximoQuitableDe(reserva, ahora),
      reserva: {
        codigo: reserva.codigo,
        estado,
        titular: reserva.titular,
        cliente: reserva.cliente,
        cancha: reserva.cancha,
        fecha: fechaEnLima(primero.inicio),
        desde: horaEnLima(primero.inicio),
        hasta: horaDeFin({ inicio: primero.inicio, fin: ultimo.fin }),
      },
    };
  }
}

/** Quita los últimos turnos sin empezar, ajusta la reserva y registra cobros o devoluciones. */
export class RecortarTurnosUseCase {
  constructor(
    private readonly registro: Pick<RegistroDeRecortes, 'recortar'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    codigo: string,
    personalId: number,
    pedido: PedidoDeRecorte,
  ): Promise<ResultadoDelRecorte> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    const { recorteId, decision } = await this.registro.recortar(
      codigo,
      personalId,
      ahora,
      (reserva) => decidirRecorte(reserva, ahora, pedido),
    );
    return {
      recorteId,
      codigo,
      finNuevo: horaDeFin({
        inicio: decision.turnosQuitados[0].inicio,
        fin: decision.finNuevo,
      }),
      precioNuevo: decision.precioNuevo.enSoles(),
      retenido: decision.retenido.enSoles(),
      devolucionEnDinero: decision.devolucionEnDinero.enSoles(),
      devolucionEnCredito: decision.devolucionEnCredito.enSoles(),
      devolucionPorLaPasarela: decision.devolucionPorLaPasarela.enSoles(),
      devolucionAlCredito: decision.devolucionAlCredito.enSoles(),
      entregadoEnElActo: decision.entregaEnElActo !== null,
      cobradoEnElActo: decision.cobro ? decision.cobro.monto.enSoles() : '0.00',
    };
  }
}
