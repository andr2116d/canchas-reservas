import type { TopeDeTurnosRepository } from '../dominio/tope-de-turnos.repository';
import { aVista, type VistaDelTope } from './vista-del-tope';

/** El tope de turnos que rige, para editarlo: el último guardado o el de por defecto. */
export class ConsultarTopeDeTurnosUseCase {
  constructor(
    private readonly topes: Pick<TopeDeTurnosRepository, 'vigente'>,
  ) {}

  async ejecutar(): Promise<VistaDelTope> {
    return aVista(await this.topes.vigente());
  }
}
