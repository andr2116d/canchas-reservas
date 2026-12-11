import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AvisarPlazosDeHojasUseCase } from '../../aplicacion/avisar-plazos-de-hojas.use-case';

/**
 * Cada hora revisa las hojas sin responder y avisa a administración de las que están por vencer
 * o vencieron. La base deja un solo aviso por hoja, tipo y cuenta, aunque haya varias instancias.
 */
@Injectable()
export class PlazosDeHojasTarea {
  private readonly registro = new Logger('PlazosDeHojas');

  constructor(private readonly avisar: AvisarPlazosDeHojasUseCase) {}

  @Cron(CronExpression.EVERY_HOUR, { name: 'plazos-de-hojas' })
  async ejecutar(): Promise<void> {
    try {
      await this.avisar.ejecutar();
    } catch (error) {
      this.registro.error(
        'No se pudieron revisar los plazos de las hojas.',
        error,
      );
    }
  }
}
