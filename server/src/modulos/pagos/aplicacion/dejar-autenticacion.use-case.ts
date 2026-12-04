import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import { ReservaNoEncontradaError } from '../../../compartido/dominio/reserva-no-encontrada.error';
import { decidirResultado } from '../dominio/apertura-del-cobro';
import type { AvisosDePago } from './avisos-de-pago.port';
import type { ResultadoDelPago } from './cobrar-intento';
import type { CuentasDePago } from './cuentas-de-pago.port';
import { avisarResultado } from './pagar-reserva.use-case';

export const VERIFICACION_DEJADA =
  'Se dejó la verificación de la tarjeta. No se cobró nada.';

/**
 * Quien paga deja la verificación de su tarjeta (cerró la ventana del banco o falló): el cobro
 * queda rechazado sin cobrar nada y puede volver a pagar, mientras no se haya reenviado.
 */
export class DejarAutenticacionUseCase {
  constructor(
    private readonly cuentas: CuentasDePago,
    private readonly avisos: AvisosDePago,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(titularId: number, codigo: string): Promise<ResultadoDelPago> {
    if (!esCodigoDeReserva(codigo)) throw new ReservaNoEncontradaError();
    const ahora = this.reloj.ahora();
    const { titularId: _titular, ...resuelto } =
      await this.cuentas.dejarAutenticacion(
        { titularId, codigo, ahora },
        VERIFICACION_DEJADA,
        (situacion, cobro) =>
          decidirResultado(situacion, cobro, { aprobado: false, ahora }),
      );
    await avisarResultado(this.avisos, resuelto, titularId);
    return { ...resuelto, pideAutenticacion: false };
  }
}
