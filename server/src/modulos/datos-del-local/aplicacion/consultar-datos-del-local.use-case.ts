import type { DatosDelLocalRepository } from '../dominio/datos-del-local.repository';
import { aVista, type VistaDelLocal } from './vista-del-local';

/** Los datos del local que rigen, para editarlos desde administración. */
export class ConsultarDatosDelLocalUseCase {
  constructor(
    private readonly repositorio: Pick<DatosDelLocalRepository, 'vigente'>,
  ) {}

  async ejecutar(): Promise<{ vigente: VistaDelLocal | null }> {
    const version = await this.repositorio.vigente();
    return { vigente: version ? aVista(version) : null };
  }
}
