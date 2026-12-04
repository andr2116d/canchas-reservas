import { Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { EmitirComprobantesUseCase } from '../../aplicacion/emitir-comprobantes.use-case';

// Cada pocos segundos: quien acaba de pagar descarga su boleta casi al confirmar.
const CADA = 10_000;

/** Emite y envía a SUNAT lo pendiente; una vuelta no empieza mientras la anterior sigue. */
@Injectable()
export class EmisionDeComprobantesTarea {
  private readonly registro = new Logger('EmisionDeComprobantes');
  private enCurso = false;

  constructor(private readonly emitir: EmitirComprobantesUseCase) {}

  @Interval('emision-de-comprobantes', CADA)
  async ejecutar(): Promise<void> {
    if (this.enCurso) return;
    this.enCurso = true;
    try {
      await this.emitir.ejecutar();
    } catch (error) {
      this.registro.error('No se pudieron emitir los comprobantes.', error);
    } finally {
      this.enCurso = false;
    }
  }
}
