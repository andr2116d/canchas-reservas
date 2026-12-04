import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { autenticacionVigenteDesde } from '../dominio/autenticacion-del-banco';
import { correoIndicadoParaElPago } from '../dominio/correo-del-pago';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import type { AvisosDePago } from './avisos-de-pago.port';
import {
  type DependenciasDelCobro,
  type ResultadoDelPago,
  cobrarIntento,
} from './cobrar-intento';
import type {
  AutenticacionDelBanco,
  PasarelaDePagos,
} from './pasarela-de-pagos.port';
import { avisarResultado } from './pagar-reserva.use-case';

/** Lo que envía quien verificó su tarjeta: el mismo token y lo que respondió su banco. */
export interface PedidoDeAutenticacion {
  token: string;
  dispositivo?: string;
  autenticacion: AutenticacionDelBanco;
  /** El mismo correo indicado para el primer intento, si se indicó otro. */
  correo?: string;
}

/**
 * Vuelve a pedir, una sola vez, el cobro con tarjeta que esperaba la verificación del banco.
 * Si el banco vuelve a pedirla, el cobro queda rechazado sin cobrar nada.
 */
export class AutenticarPagoUseCase {
  constructor(
    private readonly d: DependenciasDelCobro & {
      avisos: AvisosDePago;
      pasarela: Pick<PasarelaDePagos, 'cobrar' | 'largoMaximoDelCorreo'>;
    },
  ) {}

  async ejecutar(
    titularId: number,
    codigo: string,
    pedido: PedidoDeAutenticacion,
  ): Promise<ResultadoDelPago> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    // Se valida antes de tomar el cobro: un correo mal escrito no lo deja tomado.
    const { correo } = validarCampos({
      correo: () =>
        pedido.correo?.trim()
          ? correoIndicadoParaElPago(
              pedido.correo,
              this.d.pasarela.largoMaximoDelCorreo,
            )
          : null,
    });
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
      pagador: { ...cobro.pagador, correo: correo ?? cobro.pagador.correo },
      dispositivo: pedido.dispositivo ?? null,
      autenticacion: pedido.autenticacion,
    });
    await avisarResultado(this.d.avisos, resuelto, titularId);
    return resuelto;
  }
}
