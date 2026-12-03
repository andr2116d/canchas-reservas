import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { decidirResultado } from '../dominio/apertura-del-cobro';
import type { AvisosDePago } from './avisos-de-pago.port';
import type { CuentasDePago } from './cuentas-de-pago.port';
import type { PasarelaDePagos } from './pasarela-de-pagos.port';
import { avisarResultado } from './pagar-reserva.use-case';

// Margen para que termine el cobro que se pidió y responda antes de consultarlo.
const MINUTOS_DE_ESPERA = 2;

/**
 * Consulta a la pasarela los cobros que quedaron en curso sin respuesta y guarda lo que pasó.
 * Uno que sigue sin respuesta queda para la próxima vuelta.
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
    for (const intentoId of await this.cuentas.cobrosSinRespuesta(limite))
      await this.resolver(intentoId);
  }

  private async resolver(intentoId: number): Promise<void> {
    const respuesta = await this.pasarela
      .consultar(intentoId)
      .catch(() => undefined);
    if (!respuesta) return;
    const ahora = this.reloj.ahora();
    const resuelto = await this.cuentas.resolver(
      intentoId,
      { ...respuesta, ahora },
      (situacion, cobro) =>
        decidirResultado(situacion, cobro, {
          aprobado: respuesta.aprobado,
          ahora,
        }),
    );
    await avisarResultado(this.avisos, resuelto, resuelto.titularId);
  }
}
