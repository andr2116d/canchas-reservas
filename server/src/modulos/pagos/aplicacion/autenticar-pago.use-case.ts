import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { autenticacionVigenteDesde } from '../dominio/autenticacion-del-banco';
import type { AvisosDePago } from './avisos-de-pago.port';
import {
  type DependenciasDelCobro,
  type ResultadoDelPago,
  cobrarIntento,
} from './cobrar-intento';
import type { AutenticacionDelBanco } from './pasarela-de-pagos.port';
import { avisarResultado } from './pagar-reserva.use-case';

/** Lo que envía quien verificó su tarjeta: el mismo token y lo que respondió su banco. */
export interface PedidoDeAutenticacion {
  token: string;
  dispositivo?: string;
  autenticacion: AutenticacionDelBanco;
}

/**
 * Vuelve a pedir, una sola vez, el cobro con tarjeta que esperaba la verificación del banco.
 * Si el banco vuelve a pedirla, el cobro queda rechazado sin cobrar nada.
 */
export class AutenticarPagoUseCase {
  constructor(
    private readonly d: DependenciasDelCobro & { avisos: AvisosDePago },
  ) {}

  async ejecutar(
    titularId: number,
    codigo: string,
    pedido: PedidoDeAutenticacion,
  ): Promise<ResultadoDelPago> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.d.reloj.ahora();
    const cobro = await this.d.cuentas.tomarAutenticacion({
      titularId,
      codigo,
      ahora,
      vigenteDesde: autenticacionVigenteDesde(ahora),
    });
    const resuelto = await cobrarIntento(this.d, {
      intentoId: cobro.intentoId,
      codigoDeReserva: codigo,
      monto: cobro.monto,
      medio: 'TARJETA',
      token: pedido.token,
      pagador: cobro.pagador,
      dispositivo: pedido.dispositivo ?? null,
      autenticacion: pedido.autenticacion,
    });
    await avisarResultado(this.d.avisos, resuelto, titularId);
    return resuelto;
  }
}
