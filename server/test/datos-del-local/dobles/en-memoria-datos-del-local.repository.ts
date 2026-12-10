import type {
  DatosDelLocalRepository,
  DecidirDatos,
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

  async guardarSegun(decidir: DecidirDatos, autor: { id: number; en: Date }) {
    const actual = await this.vigente();
    const datos = decidir(actual);
    if (!datos) return { cambio: false, vigente: actual };
    const version = {
      id: this.versiones.length + 1,
      datos,
      guardadoEn: autor.en,
      guardadoPor: `Administración ${autor.id}`,
    };
    this.versiones.push(version);
    return { cambio: true, vigente: version };
  }
}
