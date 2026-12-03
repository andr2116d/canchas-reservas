import type { DatosDelLocal } from '../../../src/modulos/datos-del-local/dominio/datos-del-local';
import type {
  DatosDelLocalRepository,
  VersionDelLocal,
} from '../../../src/modulos/datos-del-local/dominio/datos-del-local.repository';

/** Versiones de los datos del local en memoria para probar los casos de uso sin base de datos. */
export class EnMemoriaDatosDelLocalRepository implements DatosDelLocalRepository {
  readonly versiones: VersionDelLocal[] = [];

  vigente(): Promise<VersionDelLocal | undefined> {
    return Promise.resolve(this.versiones.at(-1));
  }

  version(id: number): Promise<VersionDelLocal | undefined> {
    return Promise.resolve(this.versiones.find((v) => v.id === id));
  }

  async guardarSiCambia(
    datos: DatosDelLocal,
    guardadoPorId: number,
    guardadoEn: Date,
  ): Promise<{ cambio: boolean; version: VersionDelLocal }> {
    const actual = await this.vigente();
    if (actual && datos.camposQueCambian(actual.datos).length === 0) {
      return { cambio: false, version: actual };
    }
    const version = {
      id: this.versiones.length + 1,
      datos,
      guardadoEn,
      guardadoPor: `Administración ${guardadoPorId}`,
    };
    this.versiones.push(version);
    return { cambio: true, version };
  }
}
