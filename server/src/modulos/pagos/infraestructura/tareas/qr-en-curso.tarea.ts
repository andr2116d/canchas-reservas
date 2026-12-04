import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { VerificarQrUseCase } from '../../aplicacion/verificar-qr.use-case';

/** Cada minuto pregunta a la pasarela por los QR en curso, por si su aviso no llegó. */
@Injectable()
export class QrEnCursoTarea {
  private readonly registro = new Logger('QrEnCurso');

  constructor(private readonly verificar: VerificarQrUseCase) {}

  @Cron(CronExpression.EVERY_MINUTE, { name: 'qr-en-curso' })
  async ejecutar(): Promise<void> {
    try {
      await this.verificar.enCurso();
    } catch (error) {
      this.registro.error('No se pudieron revisar los QR en curso.', error);
    }
  }
}
