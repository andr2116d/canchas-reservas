import { Injectable, Logger } from '@nestjs/common';
import { AvisarUseCase } from '../../../avisos/api-avisos';
import type { AvisosDeReserva } from '../../aplicacion/avisos-de-reserva.port';

/** Deja los avisos en la campana; una falla se registra sin deshacer la reserva. */
@Injectable()
export class CampanaAvisosDeReservaAdapter implements AvisosDeReserva {
  private readonly registro = new Logger('AvisosDeReserva');

  constructor(private readonly avisar: AvisarUseCase) {}

  async nuevaReserva(codigo: string): Promise<void> {
    try {
      await Promise.all([
        this.avisar.alRol('RECEPCIONISTA', 'NUEVA_RESERVA', codigo),
        this.avisar.alRol('ADMINISTRADOR', 'NUEVA_RESERVA', codigo),
      ]);
    } catch (error) {
      this.registro.error(`No se pudo avisar la reserva ${codigo}.`, error);
    }
  }

  async reservaCancelada(codigo: string, titularId: number): Promise<void> {
    try {
      await this.avisar.a(titularId, 'RESERVA_CANCELADA', codigo);
    } catch (error) {
      this.registro.error(`No se pudo avisar que se canceló ${codigo}.`, error);
    }
  }

  async cancelacionConDevolucion(codigo: string): Promise<void> {
    try {
      await Promise.all([
        this.avisar.alRol(
          'RECEPCIONISTA',
          'CANCELACION_CON_DEVOLUCION',
          codigo,
        ),
        this.avisar.alRol(
          'ADMINISTRADOR',
          'CANCELACION_CON_DEVOLUCION',
          codigo,
        ),
      ]);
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

  async reservaAusente(codigo: string, titularId: number): Promise<void> {
    try {
      await this.avisar.a(titularId, 'RESERVA_AUSENTE', codigo);
    } catch (error) {
      this.registro.error(`No se pudo avisar la ausencia de ${codigo}.`, error);
    }
  }

  async reservaReubicada(codigo: string, titularId: number): Promise<void> {
    try {
      await this.avisar.a(titularId, 'RESERVA_REUBICADA', codigo);
    } catch (error) {
      this.registro.error(
        `No se pudo avisar el cambio de cancha de ${codigo}.`,
        error,
      );
    }
  }
}
