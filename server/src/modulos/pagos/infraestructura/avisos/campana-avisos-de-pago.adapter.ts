import { Injectable, Logger } from '@nestjs/common';
import { AvisarUseCase } from '../../../avisos/api-avisos';
import type { AvisosDePago } from '../../aplicacion/avisos-de-pago.port';

/** Deja los avisos en la campana; una falla se registra sin deshacer el pago. */
@Injectable()
export class CampanaAvisosDePagoAdapter implements AvisosDePago {
  private readonly registro = new Logger('AvisosDePago');

  constructor(private readonly avisar: AvisarUseCase) {}

  async reservaPagada(codigo: string, titularId: number): Promise<void> {
    try {
      await Promise.all([
        this.avisar.a(titularId, 'RESERVA_PAGADA', codigo),
        this.avisar.alRol('RECEPCIONISTA', 'RESERVA_PAGADA', codigo),
        this.avisar.alRol('ADMINISTRADOR', 'RESERVA_PAGADA', codigo),
      ]);
    } catch (error) {
      this.registro.error(`No se pudo avisar el pago de ${codigo}.`, error);
    }
  }

  async pagoDevuelto(codigo: string, titularId: number): Promise<void> {
    try {
      await this.avisar.a(titularId, 'DEVOLUCION_REGISTRADA', codigo);
    } catch (error) {
      this.registro.error(
        `No se pudo avisar la devolución de ${codigo}.`,
        error,
      );
    }
  }

  async reservaVencida(codigo: string, titularId: number): Promise<void> {
    try {
      await this.avisar.a(titularId, 'RESERVA_VENCIDA', codigo);
    } catch (error) {
      this.registro.error(`No se pudo avisar que venció ${codigo}.`, error);
    }
  }
}
