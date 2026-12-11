import { Injectable, Logger } from '@nestjs/common';
import { AvisarUseCase } from '../../../avisos/api-avisos';
import { ContarHechosUseCase } from '../../../mensajes-al-jugador/api-mensajes-al-jugador';
import type {
  AvisosDeBloqueo,
  ReservaAfectadaParaAviso,
} from '../../aplicacion/avisos-de-bloqueo.port';

/**
 * Anota en la campana del jugador cada reserva afectada por una emergencia y
 * dispara el envío inmediato de correo y WhatsApp para no esperar al ciclo de 30 s.
 */
@Injectable()
export class CampanaAvisosDeBloqueoAdapter implements AvisosDeBloqueo {
  private readonly registro = new Logger('AvisosDeBloqueo');

  constructor(
    private readonly avisar: AvisarUseCase,
    private readonly contarHechos: ContarHechosUseCase,
  ) {}

  async emergenciaEnReservas(
    reservas: ReservaAfectadaParaAviso[],
  ): Promise<void> {
    let avisados = 0;
    for (const { codigo, titularId } of reservas) {
      try {
        await this.avisar.a(
          titularId,
          'RESERVA_AFECTADA_POR_EMERGENCIA',
          codigo,
        );
        avisados += 1;
      } catch (error) {
        this.registro.error(
          `No se pudo avisar la emergencia de ${codigo}.`,
          error,
        );
      }
    }
    if (avisados === 0) return;
    try {
      await this.contarHechos.ejecutar();
    } catch (error) {
      this.registro.warn(
        `No se pudo despachar al instante el aviso de emergencia: ${String(error)}`,
      );
    }
  }
}
