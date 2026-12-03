import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DevolverPagosDeVencidasUseCase } from '../../aplicacion/devolver-pagos-de-vencidas.use-case';

/** Cada minuto devuelve lo cobrado en línea de las reservas que vencieron. */
@Injectable()
export class DevolucionesDeVencidasTarea {
  private readonly registro = new Logger('DevolucionesDeVencidas');

  constructor(private readonly devolver: DevolverPagosDeVencidasUseCase) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'devoluciones-de-vencidas' })
  async ejecutar(): Promise<void> {
    try {
      await this.devolver.ejecutar();
    } catch (error) {
      this.registro.error('No se pudieron hacer las devoluciones.', error);
    }
  }
}
