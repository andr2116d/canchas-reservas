import { Injectable, Logger } from '@nestjs/common';
import { AvisarUseCase } from '../../../avisos/api-avisos';
import type { AvisosDeCompensacion } from '../../aplicacion/avisos-de-compensacion.port';

/** Deja en la campana del titular lo que se registró de su compensación; una falla no la deshace. */
@Injectable()
export class CampanaAvisosDeCompensacionAdapter implements AvisosDeCompensacion {
  private readonly registro = new Logger('AvisosDeCompensacion');

  constructor(private readonly avisar: AvisarUseCase) {}

  async devolucionRegistrada(codigo: string, titularId: number): Promise<void> {
    try {
      await this.avisar.a(titularId, 'DEVOLUCION_REGISTRADA', codigo);
    } catch (error) {
      this.registro.error(
        `No se pudo avisar la devolución de ${codigo}.`,
        error,
      );
    }
  }

  async creditoHabilitado(codigo: string, titularId: number): Promise<void> {
    try {
      await this.avisar.a(titularId, 'CREDITO_HABILITADO', codigo);
    } catch (error) {
      this.registro.error(`No se pudo avisar el crédito de ${codigo}.`, error);
    }
  }
}
