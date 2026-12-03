import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ResolverCobrosSinRespuestaUseCase } from '../../aplicacion/resolver-cobros-sin-respuesta.use-case';

/** Cada minuto consulta a la pasarela los cobros que quedaron sin respuesta. */
@Injectable()
export class CobrosSinRespuestaTarea {
  private readonly registro = new Logger('CobrosSinRespuesta');

  constructor(private readonly resolver: ResolverCobrosSinRespuestaUseCase) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'cobros-sin-respuesta' })
  async ejecutar(): Promise<void> {
    try {
      await this.resolver.ejecutar();
    } catch (error) {
      this.registro.error(
        'No se pudieron consultar los cobros en curso.',
        error,
      );
    }
  }
}
