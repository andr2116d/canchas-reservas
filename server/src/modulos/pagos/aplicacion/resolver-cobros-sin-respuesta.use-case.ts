import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import type { AvisosDePago } from './avisos-de-pago.port';
import { guardarRespuesta } from './cobrar-intento';
import type { CuentasDePago } from './cuentas-de-pago.port';
import type {
  CobroSinRespuesta,
  PasarelaDePagos,
} from './pasarela-de-pagos.port';
import { avisarResultado } from './pagar-reserva.use-case';

// Margen para que termine el cobro que se pidió y responda antes de consultarlo.
const MINUTOS_DE_ESPERA = 2;

/**
 * Consulta a la pasarela los cobros que quedaron en curso sin respuesta y guarda lo que pasó.
 * Uno que todavía no se puede saber queda para la próxima vuelta.
 */
export class ResolverCobrosSinRespuestaUseCase {
  constructor(
    private readonly cuentas: CuentasDePago,
    private readonly pasarela: Pick<PasarelaDePagos, 'consultar'>,
    private readonly avisos: AvisosDePago,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(): Promise<void> {
    const limite = new Date(
      this.reloj.ahora().getTime() - MINUTOS_DE_ESPERA * 60_000,
    );
    for (const cobro of await this.cuentas.cobrosSinRespuesta(limite))
      await this.resolver(cobro);
  }

  private async resolver(cobro: CobroSinRespuesta) {
    const respuesta = await this.pasarela
      .consultar({ ...cobro, ahora: this.reloj.ahora() })
      .catch(() => undefined);
    if (!respuesta) return;
    const resuelto = await guardarRespuesta(this.cuentas, cobro.intentoId, {
      ...respuesta,
      ahora: this.reloj.ahora(),
    });
    await avisarResultado(this.avisos, resuelto, resuelto.titularId);
  }
}
