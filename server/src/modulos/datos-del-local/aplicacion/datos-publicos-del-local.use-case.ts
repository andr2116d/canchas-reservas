import type { DatosDelLocalRepository } from '../dominio/datos-del-local.repository';
import { aDatosPublicos, type DatosPublicos } from './vista-del-local';

/** Lo que otros módulos muestran del local: los datos vigentes o los de una versión anterior. */
export class DatosPublicosDelLocalUseCase {
  constructor(
    private readonly repositorio: Pick<
      DatosDelLocalRepository,
      'vigente' | 'version'
    >,
  ) {}

  async vigentes(): Promise<DatosPublicos | null> {
    const version = await this.repositorio.vigente();
    return version ? aDatosPublicos(version) : null;
  }

  async deLaVersion(id: number): Promise<DatosPublicos | null> {
    const version = await this.repositorio.version(id);
    return version ? aDatosPublicos(version) : null;
  }
}
